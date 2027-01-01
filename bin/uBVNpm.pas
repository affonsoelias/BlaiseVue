unit uBVNpm;

{
  BlaiseVue Bidirectional npm Engine (Pascal CLI & Build Pipeline Unit)
  ---------------------------------------------------------------------
  - npm -> Pascal/DelSafe: installs npm packages, restores libraries + tools
    via `bv install`, forwards browser JS/CSS vendor bundles & <importmap>,
    discovers hybrid BlaiseVue packages in node_modules/, and generates typed
    Object Pascal wrappers (`generated/npm/uNpm_<Pkg>.pas`).
  - Pascal/DelSafe -> npm: transpiles .dels + .pas into RTL-isolated
    dist/index.mjs (ESM), dist/index.cjs (CJS), and dist/index.d.ts via `bv npm build`.
}

{$mode objfpc}{$H+}

interface

uses
  SysUtils, Classes, StrUtils, Process, fpjson, jsonparser, uBVUpgrade;

type
  TBVLibInstallProc = procedure(const TargetArg: string; IsGlobal: Boolean);
  TBVRunTestsProc = procedure(const FilterArg: string; const NoCache: Boolean);

procedure NpmCollectHybridSearchPaths(const ProjectRoot, LangKey: string; OutPaths: TStringList);
procedure NpmCollectHybridBVAndCssFiles(const ProjectRoot: string; BVFiles, CSSFiles: TStringList);
procedure NpmProcessBuildHtmlAndVendor(const ProjectRoot, DistPath, CacheTag: string;
  const IsProd: Boolean; var IndexHTML: string);

procedure CmdNpm(const ProjectDir, SDKDir, Pas2JSExe, RTLPath, Pas2JSLibPath, DelSafecExe,
  SubCmd, Arg1, Arg2, Arg3: string; const SkipTests, EjectFlag: Boolean;
  RunTestsProc: TBVRunTestsProc);

procedure CmdInstallAll(const ProjectDir, SDKDir, Pas2JSExe, RTLPath, Pas2JSLibPath, DelSafecExe: string;
  LibInstallProc: TBVLibInstallProc);

procedure PrintNpmHelp;

implementation

function ReadTextFile(const AFile: string): string;
var
  SL: TStringList;
begin
  Result := '';
  if not FileExists(AFile) then Exit;
  SL := TStringList.Create;
  try
    SL.LoadFromFile(AFile);
    Result := SL.Text;
  finally
    SL.Free;
  end;
end;

function LoadJsonFile(const AFile: string; out Obj: TJSONObject): Boolean;
var
  Raw: string;
  Data: TJSONData;
begin
  Result := False;
  Obj := nil;
  if not FileExists(AFile) then Exit;
  Raw := ReadTextFile(AFile);
  if Trim(Raw) = '' then Exit;
  try
    Data := GetJSON(Raw);
    if (Data <> nil) and (Data.JSONType = jtObject) then
    begin
      Obj := TJSONObject(Data);
      Result := True;
    end
    else if Data <> nil then
      Data.Free;
  except
    Obj := nil;
  end;
end;

procedure AddUniqueExistingDir(const DirPath: string; OutList: TStringList);
var
  Norm, Cand: string;
  I: Integer;
begin
  Cand := Trim(DirPath);
  if Cand = '' then Exit;
  Cand := StringReplace(Cand, '/', DirectorySeparator, [rfReplaceAll]);
  Cand := StringReplace(Cand, '\', DirectorySeparator, [rfReplaceAll]);
  Norm := ExcludeTrailingPathDelimiter(ExpandFileName(Cand));
  if not DirectoryExists(Norm) then Exit;
  for I := 0 to OutList.Count - 1 do
    if LowerCase(OutList[I]) = LowerCase(Norm) then Exit;
  OutList.Add(Norm);
end;

procedure AddUniqueExistingFile(const FilePath: string; OutList: TStringList);
var
  Norm: string;
  I: Integer;
begin
  if Trim(FilePath) = '' then Exit;
  Norm := ExpandFileName(FilePath);
  if not FileExists(Norm) then Exit;
  for I := 0 to OutList.Count - 1 do
    if LowerCase(OutList[I]) = LowerCase(Norm) then Exit;
  OutList.Add(Norm);
end;

procedure ScanDirRecursiveByExt(const DirPath, ExtLow: string; OutList: TStringList);
var
  SR: TSearchRec;
  Base: string;
begin
  if not DirectoryExists(DirPath) then Exit;
  Base := IncludeTrailingPathDelimiter(DirPath);
  if FindFirst(Base + '*', faAnyFile, SR) = 0 then
  begin
    try
      repeat
        if (SR.Name <> '.') and (SR.Name <> '..') then
        begin
          if (SR.Attr and faDirectory) <> 0 then
            ScanDirRecursiveByExt(Base + SR.Name, ExtLow, OutList)
          else if LowerCase(ExtractFileExt(SR.Name)) = ExtLow then
            AddUniqueExistingFile(Base + SR.Name, OutList);
        end;
      until FindNext(SR) <> 0;
    finally
      FindClose(SR);
    end;
  end;
end;

function IsSafeNpmArg(const S: string): Boolean;
var
  I: Integer;
  C: Char;
begin
  Result := False;
  if Trim(S) = '' then Exit;
  for I := 1 to Length(S) do
  begin
    C := S[I];
    if (Ord(C) < 32) or (C in ['&', '|', ';', '<', '>', '$', '`', '"', '''']) then
      Exit;
  end;
  Result := True;
end;

function IsSafeManifestToken(const S: string): Boolean;
var
  I: Integer;
  C: Char;
begin
  Result := False;
  if S = '' then Exit;
  if Pos('..', S) > 0 then Exit;
  for I := 1 to Length(S) do
  begin
    C := S[I];
    if (Ord(C) < 32) or (C in ['<', '>', '"', '''', '`', '\']) then
      Exit;
  end;
  Result := True;
end;

function RunShellCommand(const WorkDir, CmdStr: string): Integer;
var
  OldDir: string;
begin
  OldDir := GetCurrentDir;
  try
    if (WorkDir <> '') and DirectoryExists(WorkDir) then
      SetCurrentDir(WorkDir);
    {$IFDEF WINDOWS}
    Result := ExecuteProcess('cmd', '/c ' + CmdStr);
    {$ELSE}
    Result := ExecuteProcess('/bin/sh', ['-c', CmdStr]);
    {$ENDIF}
  finally
    SetCurrentDir(OldDir);
  end;
end;

function RunProcessDirectCapture(const ExePath, WorkDir: string;
  const Args: array of string; out StdOutStr: string): Integer;
var
  P: TProcess;
  Mem: TMemoryStream;
  Buf: array[0..4095] of Byte;
  BytesRead: LongInt;
  I: Integer;
begin
  StdOutStr := '';
  Result := -1;
  P := TProcess.Create(nil);
  Mem := TMemoryStream.Create;
  try
    P.Executable := ExePath;
    if (WorkDir <> '') and DirectoryExists(WorkDir) then
      P.CurrentDirectory := WorkDir;
    for I := 0 to High(Args) do
      P.Parameters.Add(Args[I]);
    P.Options := [poUsePipes, poStderrToOutPut];
    try
      P.Execute;
    except
      Exit(-1);
    end;
    while P.Running do
    begin
      BytesRead := P.Output.Read(Buf, SizeOf(Buf));
      if BytesRead > 0 then
        Mem.Write(Buf, BytesRead)
      else
        Sleep(10);
    end;
    repeat
      BytesRead := P.Output.Read(Buf, SizeOf(Buf));
      if BytesRead > 0 then
        Mem.Write(Buf, BytesRead);
    until BytesRead <= 0;
    if Mem.Size > 0 then
    begin
      SetLength(StdOutStr, Mem.Size);
      Mem.Position := 0;
      Mem.Read(StdOutStr[1], Mem.Size);
    end;
    Result := P.ExitStatus;
  finally
    Mem.Free;
    P.Free;
  end;
end;

function RunProcessDirectStream(const ExePath, WorkDir: string;
  const Args: array of string): Integer;
var
  OldDir: string;
begin
  OldDir := GetCurrentDir;
  try
    if (WorkDir <> '') and DirectoryExists(WorkDir) then
      SetCurrentDir(WorkDir);
    Result := ExecuteProcess(ExePath, Args);
  finally
    SetCurrentDir(OldDir);
  end;
end;

function FindNodeExecutable: string;
{$IFDEF WINDOWS}
var
  OutStr: string;
{$ENDIF}
begin
  Result := 'node';
  {$IFDEF WINDOWS}
  if RunProcessDirectCapture('where.exe', '', ['node.exe'], OutStr) = 0 then
  begin
    OutStr := Trim(OutStr);
    if Pos(#10, OutStr) > 0 then
      OutStr := Trim(Copy(OutStr, 1, Pos(#10, OutStr) - 1));
    if FileExists(OutStr) then Result := OutStr;
  end;
  {$ENDIF}
end;

function GetNpmHelperScriptPath(const SDKDir: string): string;
begin
  Result := IncludeTrailingPathDelimiter(SDKDir) + 'bin' + DirectorySeparator + 'bv-npm.js';
end;

function RunNpmSyncHelper(const ProjectDir, SDKDir, TargetPkg: string;
  const EjectFlag: Boolean; out JsonOut: string): Integer;
var
  NodeExe, ScriptPath: string;
  Args: array of string;
  Idx: Integer;
begin
  ScriptPath := GetNpmHelperScriptPath(SDKDir);
  if not FileExists(ScriptPath) then
  begin
    JsonOut := '';
    WriteLn('ERROR: Missing helper script: ', ScriptPath);
    Exit(1);
  end;
  NodeExe := FindNodeExecutable;
  Idx := 0;
  SetLength(Args, 4);
  Args[0] := ScriptPath;
  Args[1] := IfThen(EjectFlag, 'dts', 'sync');
  Args[2] := '--project';
  Args[3] := ProjectDir;
  Idx := 4;
  if TargetPkg <> '' then
  begin
    SetLength(Args, Idx + 2);
    Args[Idx] := '--pkg';
    Args[Idx + 1] := TargetPkg;
    Inc(Idx, 2);
  end;
  if EjectFlag then
  begin
    SetLength(Args, Idx + 1);
    Args[Idx] := '--eject';
  end;
  Result := RunProcessDirectCapture(NodeExe, ProjectDir, Args, JsonOut);
end;

procedure CollectFallbackHybridFromNodeModules(const ProjectRoot, LangKey: string;
  OutPaths, BVFiles, CSSFiles: TStringList);
  procedure InspectPackageDir(const PkgDir: string);
  var
    PkgObj, BvObj, PathsObj: TJSONObject;
    Arr: TJSONArray;
    I: Integer;
    SrcDir, StyleRel, StyleAbs: string;
  begin
    if not LoadJsonFile(IncludeTrailingPathDelimiter(PkgDir) + 'package.json', PkgObj) then
      Exit;
    try
      if not PkgObj.Find('blaisevue', BvObj) then Exit;
      if OutPaths <> nil then
      begin
        if BvObj.Find('paths', PathsObj) and PathsObj.Find(LangKey, Arr) then
        begin
          for I := 0 to Arr.Count - 1 do
            AddUniqueExistingDir(IncludeTrailingPathDelimiter(PkgDir) + Arr.Strings[I], OutPaths);
        end
        else if LowerCase(LangKey) = 'pascal' then
          AddUniqueExistingDir(IncludeTrailingPathDelimiter(PkgDir) + 'src', OutPaths);
      end;
      if BVFiles <> nil then
      begin
        SrcDir := IncludeTrailingPathDelimiter(PkgDir) + 'src';
        if DirectoryExists(SrcDir) then
          ScanDirRecursiveByExt(SrcDir, '.bv', BVFiles);
      end;
      if CSSFiles <> nil then
      begin
        StyleRel := PkgObj.Get('style', '');
        if StyleRel <> '' then
        begin
          StyleAbs := ExpandFileName(IncludeTrailingPathDelimiter(PkgDir) +
            StringReplace(StyleRel, '/', DirectorySeparator, [rfReplaceAll]));
          AddUniqueExistingFile(StyleAbs, CSSFiles);
        end;
      end;
    finally
      PkgObj.Free;
    end;
  end;
var
  NmRoot, ScopeDir: string;
  SR, SR2: TSearchRec;
begin
  NmRoot := IncludeTrailingPathDelimiter(ProjectRoot) + 'node_modules' + DirectorySeparator;
  if not DirectoryExists(NmRoot) then Exit;
  if FindFirst(NmRoot + '*', faDirectory, SR) = 0 then
  begin
    try
      repeat
        if (SR.Name <> '.') and (SR.Name <> '..') and (Copy(SR.Name, 1, 1) <> '.') and
           ((SR.Attr and faDirectory) <> 0) then
        begin
          if Copy(SR.Name, 1, 1) = '@' then
          begin
            ScopeDir := NmRoot + SR.Name + DirectorySeparator;
            if FindFirst(ScopeDir + '*', faDirectory, SR2) = 0 then
            begin
              try
                repeat
                  if (SR2.Name <> '.') and (SR2.Name <> '..') and ((SR2.Attr and faDirectory) <> 0) then
                    InspectPackageDir(ScopeDir + SR2.Name);
                until FindNext(SR2) <> 0;
              finally
                FindClose(SR2);
              end;
            end;
          end
          else
            InspectPackageDir(NmRoot + SR.Name);
        end;
      until FindNext(SR) <> 0;
    finally
      FindClose(SR);
    end;
  end;
end;

procedure NpmCollectHybridSearchPaths(const ProjectRoot, LangKey: string; OutPaths: TStringList);
var
  ManifestPath, KeyName: string;
  ManObj, HPkg: TJSONObject;
  Hybrids, Arr: TJSONArray;
  I, J: Integer;
begin
  if LowerCase(LangKey) = 'pascal' then
  begin
    AddUniqueExistingDir(IncludeTrailingPathDelimiter(ProjectRoot) + 'generated' + DirectorySeparator + 'npm', OutPaths);
    AddUniqueExistingDir(IncludeTrailingPathDelimiter(ProjectRoot) + 'src' + DirectorySeparator + 'bindings', OutPaths);
  end;

  ManifestPath := IncludeTrailingPathDelimiter(ProjectRoot) + '.blaisevue' + DirectorySeparator + 'npm-manifest.json';
  if LoadJsonFile(ManifestPath, ManObj) then
  begin
    try
      KeyName := IfThen(LowerCase(LangKey) = 'delsafe', 'delsafePaths', 'pascalPaths');
      if ManObj.Find('hybridPackages', Hybrids) then
      begin
        for I := 0 to Hybrids.Count - 1 do
        begin
          if Hybrids.Items[I].JSONType <> jtObject then Continue;
          HPkg := TJSONObject(Hybrids.Items[I]);
          if HPkg.Find(KeyName, Arr) then
            for J := 0 to Arr.Count - 1 do
              AddUniqueExistingDir(Arr.Strings[J], OutPaths);
        end;
      end;
    finally
      ManObj.Free;
    end;
  end
  else
    CollectFallbackHybridFromNodeModules(ProjectRoot, LangKey, OutPaths, nil, nil);
end;

procedure NpmCollectHybridBVAndCssFiles(const ProjectRoot: string; BVFiles, CSSFiles: TStringList);
var
  ManifestPath, BvDir: string;
  ManObj, HPkg: TJSONObject;
  Hybrids, CssArr: TJSONArray;
  I, J: Integer;
begin
  ManifestPath := IncludeTrailingPathDelimiter(ProjectRoot) + '.blaisevue' + DirectorySeparator + 'npm-manifest.json';
  if LoadJsonFile(ManifestPath, ManObj) then
  begin
    try
      if ManObj.Find('hybridPackages', Hybrids) then
      begin
        for I := 0 to Hybrids.Count - 1 do
        begin
          if Hybrids.Items[I].JSONType <> jtObject then Continue;
          HPkg := TJSONObject(Hybrids.Items[I]);
          if BVFiles <> nil then
          begin
            BvDir := HPkg.Get('bvScanDir', '');
            if BvDir <> '' then
              ScanDirRecursiveByExt(BvDir, '.bv', BVFiles);
          end;
          if (CSSFiles <> nil) and HPkg.Find('cssFiles', CssArr) then
          begin
            for J := 0 to CssArr.Count - 1 do
              AddUniqueExistingFile(CssArr.Strings[J], CSSFiles);
          end;
        end;
      end;
    finally
      ManObj.Free;
    end;
  end
  else
    CollectFallbackHybridFromNodeModules(ProjectRoot, 'pascal', nil, BVFiles, CSSFiles);
end;

procedure CopyVendorTreeFiltered(const SrcDir, DstDir: string);
var
  SR: TSearchRec;
  SrcBase, DstBase, LowName: string;
begin
  if not DirectoryExists(SrcDir) then Exit;
  ForceDirectories(DstDir);
  SrcBase := IncludeTrailingPathDelimiter(SrcDir);
  DstBase := IncludeTrailingPathDelimiter(DstDir);
  if FindFirst(SrcBase + '*', faAnyFile, SR) = 0 then
  begin
    try
      repeat
        LowName := LowerCase(SR.Name);
        if (SR.Name <> '.') and (SR.Name <> '..') and
           (LowName <> 'node_modules') and (LowName <> '.git') and
           (LowName <> '.blaisevue') then
        begin
          if (SR.Attr and faDirectory) <> 0 then
            CopyVendorTreeFiltered(SrcBase + SR.Name, DstBase + SR.Name)
          else if LowerCase(ExtractFileExt(SR.Name)) <> '.ts' then
            TBVUpgrade.CopyFileStream(SrcBase + SR.Name, DstBase + SR.Name);
        end;
      until FindNext(SR) <> 0;
    finally
      FindClose(SR);
    end;
  end;
end;

procedure NpmProcessBuildHtmlAndVendor(const ProjectRoot, DistPath, CacheTag: string;
  const IsProd: Boolean; var IndexHTML: string);
var
  ManifestPath, VendorJsRoot, VendorCssRoot, PkgSlug, SrcDir, DestDir, EntryRel, EntryFile: string;
  PkgName, FormatStr, GlobalName, CssFile, CssDestName, RelUrl: string;
  ManObj, AssetObj, SubObj: TJSONObject;
  AssetsArr, CssArr, SubArr: TJSONArray;
  SubKey, SubRel: string;
  HeadCssTags, HeadClassicTags, ImportMapEntries, EsmAwaitLines, RegCalls: string;
  HeadEndPos, RunPos: Integer;
  I, J: Integer;
  ImportMapBlock, BootstrapBlock, CacheSuffix: string;
  ReplacedRtlRun: Boolean;
begin
  ManifestPath := IncludeTrailingPathDelimiter(ProjectRoot) + '.blaisevue' + DirectorySeparator + 'npm-manifest.json';
  if not LoadJsonFile(ManifestPath, ManObj) then Exit;
  try
    if not ManObj.Find('vendorAssets', AssetsArr) then Exit;
    if AssetsArr.Count = 0 then Exit;

    VendorJsRoot := IncludeTrailingPathDelimiter(DistPath) + 'js' + DirectorySeparator + 'vendor' + DirectorySeparator;
    VendorCssRoot := IncludeTrailingPathDelimiter(DistPath) + 'css' + DirectorySeparator + 'vendor' + DirectorySeparator;
    CacheSuffix := IfThen((not IsProd) and (CacheTag <> ''), '?v=' + CacheTag, '');

    HeadCssTags := '';
    HeadClassicTags := '';
    ImportMapEntries := '';
    EsmAwaitLines := '';
    RegCalls := '';

    for I := 0 to AssetsArr.Count - 1 do
    begin
      if AssetsArr.Items[I].JSONType <> jtObject then Continue;
      AssetObj := TJSONObject(AssetsArr.Items[I]);
      PkgName := AssetObj.Get('pkg', '');
      PkgSlug := AssetObj.Get('slug', '');
      FormatStr := LowerCase(AssetObj.Get('format', 'classic'));
      GlobalName := AssetObj.Get('globalName', '');
      SrcDir := AssetObj.Get('pkgDir', '');
      EntryFile := AssetObj.Get('entryFile', '');
      EntryRel := StringReplace(AssetObj.Get('entryRel', ''), '\', '/', [rfReplaceAll]);
      if (PkgName = '') or (PkgSlug = '') or (EntryRel = '') then Continue;
      if (not IsSafeManifestToken(PkgName)) or (not IsSafeManifestToken(PkgSlug)) or
         (not IsSafeManifestToken(EntryRel)) then Continue;
      if (GlobalName <> '') and (not IsSafeManifestToken(GlobalName)) then Continue;

      DestDir := VendorJsRoot + PkgSlug;
      ForceDirectories(DestDir);
      if (SrcDir <> '') and DirectoryExists(SrcDir) and
         (LowerCase(ExtractFileName(ExcludeTrailingPathDelimiter(SrcDir))) = 'vendor') then
      begin
        // Single generated ESM shim inside generated/npm/vendor/
        TBVUpgrade.CopyFileStream(EntryFile, IncludeTrailingPathDelimiter(DestDir) + ExtractFileName(EntryFile));
      end
      else if (SrcDir <> '') and DirectoryExists(SrcDir) then
        CopyVendorTreeFiltered(SrcDir, DestDir)
      else if FileExists(EntryFile) then
        TBVUpgrade.CopyFileStream(EntryFile, IncludeTrailingPathDelimiter(DestDir) + ExtractFileName(EntryFile));

      RelUrl := './js/vendor/' + PkgSlug + '/' + EntryRel;
      if FormatStr = 'esm' then
      begin
        if ImportMapEntries <> '' then ImportMapEntries := ImportMapEntries + ',' + #10;
        ImportMapEntries := ImportMapEntries + '      "' + PkgName + '": "' + RelUrl + CacheSuffix + '"';
        if AssetObj.Find('subpathImports', SubArr) then
        begin
          for J := 0 to SubArr.Count - 1 do
          begin
            if SubArr.Items[J].JSONType <> jtObject then Continue;
            SubObj := TJSONObject(SubArr.Items[J]);
            SubKey := Trim(SubObj.Get('key', ''));
            SubRel := StringReplace(Trim(SubObj.Get('rel', '')), '\', '/', [rfReplaceAll]);
            if (SubKey = '') or (not IsSafeManifestToken(SubKey)) then Continue;
            if SubRel = '' then
              ImportMapEntries := ImportMapEntries + ',' + #10 +
                '      "' + SubKey + '": "./js/vendor/' + PkgSlug + '/"'
            else if IsSafeManifestToken(SubRel) then
            begin
              if (SubKey[Length(SubKey)] = '/') and (SubRel[Length(SubRel)] <> '/') then
                SubRel := SubRel + '/';
              ImportMapEntries := ImportMapEntries + ',' + #10 +
                '      "' + SubKey + '": "./js/vendor/' + PkgSlug + '/' + SubRel + '"';
            end;
          end;
        end;
        EsmAwaitLines := EsmAwaitLines +
          '      import("' + PkgName + '").then(function(m) { window.__BV_NPM__["' + PkgName + '"] = m; }),' + #10;
      end
      else
      begin
        HeadClassicTags := HeadClassicTags + '  <script src="js/vendor/' + PkgSlug + '/' +
          EntryRel + CacheSuffix + '"></script>' + #10;
        if GlobalName <> '' then
          RegCalls := RegCalls + '    window.__BV_NPM__["' + PkgName + '"] = window["' + GlobalName + '"];' + #10;
      end;

      if AssetObj.Find('cssFiles', CssArr) then
      begin
        for J := 0 to CssArr.Count - 1 do
        begin
          CssFile := CssArr.Strings[J];
          if FileExists(CssFile) then
          begin
            ForceDirectories(VendorCssRoot + PkgSlug);
            CssDestName := ExtractFileName(CssFile);
            if IsSafeManifestToken(CssDestName) then
            begin
              TBVUpgrade.CopyFileStream(CssFile, VendorCssRoot + PkgSlug + DirectorySeparator + CssDestName);
              HeadCssTags := HeadCssTags + '  <link rel="stylesheet" href="css/vendor/' +
                PkgSlug + '/' + CssDestName + CacheSuffix + '">' + #10;
            end;
          end;
        end;
      end;
    end;

    ImportMapBlock := '';
    if ImportMapEntries <> '' then
      ImportMapBlock :=
        '  <script type="importmap">' + #10 +
        '  {' + #10 +
        '    "imports": {' + #10 +
        ImportMapEntries + #10 +
        '    }' + #10 +
        '  }' + #10 +
        '  </script>' + #10;

    if (HeadCssTags <> '') or (ImportMapBlock <> '') or (HeadClassicTags <> '') then
    begin
      HeadEndPos := Pos('</head>', LowerCase(IndexHTML));
      if HeadEndPos > 0 then
        IndexHTML := Copy(IndexHTML, 1, HeadEndPos - 1) + HeadCssTags + ImportMapBlock +
          HeadClassicTags + Copy(IndexHTML, HeadEndPos, MaxInt)
      else
        IndexHTML := HeadCssTags + ImportMapBlock + HeadClassicTags + IndexHTML;
    end;

    if (RegCalls <> '') and (EsmAwaitLines = '') then
    begin
      BootstrapBlock :=
        '    <script>window.__BV_NPM__ = window.__BV_NPM__ || {};' + #10 +
        RegCalls +
        '    rtl.run("program");</script>';
      RunPos := Pos('<script>rtl.run("program");</script>', IndexHTML);
      if RunPos > 0 then
        IndexHTML := StringReplace(IndexHTML, '<script>rtl.run("program");</script>',
          BootstrapBlock, [])
      else
        IndexHTML := StringReplace(IndexHTML, '</body>', BootstrapBlock + #10 + '  </body>', [rfIgnoreCase]);
    end
    else if EsmAwaitLines <> '' then
    begin
      // Trim trailing comma before newline cleanly
      EsmAwaitLines := TrimRight(EsmAwaitLines);
      if (Length(EsmAwaitLines) > 0) and (EsmAwaitLines[Length(EsmAwaitLines)] = ',') then
        Delete(EsmAwaitLines, Length(EsmAwaitLines), 1);

      BootstrapBlock :=
        '    <script type="module">' + #10 +
        '      window.__BV_NPM__ = window.__BV_NPM__ || {};' + #10 +
        RegCalls +
        '      Promise.all([' + #10 +
        EsmAwaitLines + #10 +
        '      ]).then(function() {' + #10 +
        '        rtl.run("program");' + #10 +
        '      });' + #10 +
        '    </script>';

      ReplacedRtlRun := Pos('<script>rtl.run("program");</script>', IndexHTML) > 0;
      if ReplacedRtlRun then
        IndexHTML := StringReplace(IndexHTML, '<script>rtl.run("program");</script>',
          BootstrapBlock, [])
      else
        IndexHTML := StringReplace(IndexHTML, '</body>', BootstrapBlock + #10 + '  </body>', [rfIgnoreCase]);
    end;
  finally
    ManObj.Free;
  end;
end;

procedure PrintNpmHelp;
begin
  WriteLn('');
  WriteLn('BlaiseVue Bidirectional npm Integration (`bv npm`)');
  WriteLn('Usage:');
  WriteLn('  bv npm install <pkg...>    Install npm package(s), link hybrid Pascal/DelSafe units & generate bindings');
  WriteLn('  bv npm remove <pkg...>     Uninstall npm package(s) and clean bindings (alias: uninstall)');
  WriteLn('  bv npm sync                Sync node_modules/ assets & generated/npm/uNpm_*.pas from package.json');
  WriteLn('  bv npm list                List detected npm dependencies (Hybrid BlaiseVue vs JS/TS)');
  WriteLn('  bv npm dts <pkg> [--eject] Regenerate bindings (or eject editable copy to src/bindings/)');
  WriteLn('  bv npm build               Compile Pascal/DelSafe library to RTL-isolated dist/index.mjs, index.cjs & index.d.ts');
  WriteLn('  bv npm pack [--skip-tests] Build, run tests, and package npm tarball (.tgz) in dist/');
  WriteLn('  bv npm publish             Build, run tests, and publish package to npm registry');
  WriteLn('');
  WriteLn('Project Bootstrap:');
  WriteLn('  bv install                 Restore npm dependencies, blaisevue.libraries (lib/), and npm bindings');
  WriteLn('');
end;

procedure PrintNpmSyncSummary(const RawJson: string);
var
  Data: TJSONData;
  Obj, BObj: TJSONObject;
  Bindings: TJSONArray;
  I: Integer;
begin
  try
    Data := GetJSON(RawJson);
    try
      if (Data <> nil) and (Data.JSONType = jtObject) then
      begin
        Obj := TJSONObject(Data);
        WriteLn('  [+] Synced npm ecosystem: ',
          Obj.Get('hybridCount', 0), ' hybrid Pascal/DelSafe package(s), ',
          Obj.Get('vendorCount', 0), ' JS/TS vendor bundle(s), ',
          Obj.Get('bindingsCount', 0), ' generated Pascal binding(s).');
        if Obj.Find('bindings', Bindings) then
          for I := 0 to Bindings.Count - 1 do
          begin
            BObj := TJSONObject(Bindings.Items[I]);
            WriteLn('      -> ', BObj.Get('pkg', ''), '  =>  generated/npm/',
              BObj.Get('unit', ''), '.pas (', BObj.Get('exportsCount', 0), ' typed export(s))');
          end;
        Exit;
      end;
    finally
      if Data <> nil then Data.Free;
    end;
  except
  end;
  if Trim(RawJson) <> '' then WriteLn(RawJson);
end;

procedure CmdNpm(const ProjectDir, SDKDir, Pas2JSExe, RTLPath, Pas2JSLibPath, DelSafecExe,
  SubCmd, Arg1, Arg2, Arg3: string; const SkipTests, EjectFlag: Boolean;
  RunTestsProc: TBVRunTestsProc);
var
  LowSub, CmdArgs, SyncJson, PkgPath, OutLog, LibRoot, PackOut, TgzName, DistDir: string;
  RC, I: Integer;
  NodeExe, HelperJs: string;
  ArgsList: TStringList;
  PkgObj, DepsObj, BvObj, NpmObj: TJSONObject;
  SR: TSearchRec;
  PkgName, FormatLabel: string;
begin
  LowSub := LowerCase(Trim(SubCmd));
  if (LowSub = '') or (LowSub = 'help') or (LowSub = '--help') or (LowSub = '-h') then
  begin
    PrintNpmHelp;
    Exit;
  end;

  if LowSub = 'sync' then
  begin
    WriteLn('=== BlaiseVue npm Sync ===');
    RC := RunNpmSyncHelper(ProjectDir, SDKDir, Arg1, EjectFlag, SyncJson);
    if RC <> 0 then
    begin
      if Trim(SyncJson) <> '' then WriteLn(SyncJson);
      Halt(RC);
    end;
    PrintNpmSyncSummary(SyncJson);
    Exit;
  end;

  if LowSub = 'dts' then
  begin
    if Trim(Arg1) = '' then
    begin
      WriteLn('Usage: bv npm dts <package-name> [--eject]');
      Halt(1);
    end;
    WriteLn('=== BlaiseVue npm TypeScript -> Pascal Binding Generator ===');
    RC := RunNpmSyncHelper(ProjectDir, SDKDir, Arg1, EjectFlag, SyncJson);
    if RC <> 0 then
    begin
      if Trim(SyncJson) <> '' then WriteLn(SyncJson);
      Halt(RC);
    end;
    PrintNpmSyncSummary(SyncJson);
    if EjectFlag then
      WriteLn('  [+] Editable binding ejected into src/bindings/.');
    Exit;
  end;

  if (LowSub = 'install') or (LowSub = 'add') or (LowSub = 'i') then
  begin
    if Trim(Arg1) = '' then
    begin
      WriteLn('Installing all npm packages from package.json...');
      RC := RunShellCommand(ProjectDir, 'npm install');
    end
    else
    begin
      if (not IsSafeNpmArg(Arg1)) or
         ((Arg2 <> '') and (Copy(Arg2, 1, 2) <> '--') and (not IsSafeNpmArg(Arg2))) or
         ((Arg3 <> '') and (Copy(Arg3, 1, 2) <> '--') and (not IsSafeNpmArg(Arg3))) then
      begin
        WriteLn('ERROR: Unsafe characters detected in npm package argument. Shell metacharacters are blocked.');
        Halt(1);
      end;
      CmdArgs := Arg1;
      if (Arg2 <> '') and (Copy(Arg2, 1, 2) <> '--') then CmdArgs := CmdArgs + ' ' + Arg2;
      if (Arg3 <> '') and (Copy(Arg3, 1, 2) <> '--') then CmdArgs := CmdArgs + ' ' + Arg3;
      WriteLn('Installing npm package(s): ', CmdArgs, ' ...');
      RC := RunShellCommand(ProjectDir, 'npm install ' + CmdArgs);
    end;
    if RC <> 0 then
    begin
      WriteLn('ERROR: npm install failed (exit code ', RC, ').');
      Halt(RC);
    end;
    RC := RunNpmSyncHelper(ProjectDir, SDKDir, '', False, SyncJson);
    if RC = 0 then
      PrintNpmSyncSummary(SyncJson)
    else if Trim(SyncJson) <> '' then
      WriteLn(SyncJson);
    Exit;
  end;

  if (LowSub = 'remove') or (LowSub = 'uninstall') or (LowSub = 'rm') then
  begin
    if Trim(Arg1) = '' then
    begin
      WriteLn('Usage: bv npm remove <package-name>');
      Halt(1);
    end;
    if not IsSafeNpmArg(Arg1) then
    begin
      WriteLn('ERROR: Unsafe characters detected in npm package argument. Shell metacharacters are blocked.');
      Halt(1);
    end;
    WriteLn('Removing npm package: ', Arg1, ' ...');
    RC := RunShellCommand(ProjectDir, 'npm uninstall ' + Arg1);
    if RC <> 0 then
    begin
      WriteLn('ERROR: npm uninstall failed (exit code ', RC, ').');
      Halt(RC);
    end;
    RC := RunNpmSyncHelper(ProjectDir, SDKDir, '', False, SyncJson);
    if RC = 0 then PrintNpmSyncSummary(SyncJson);
    Exit;
  end;

  if (LowSub = 'list') or (LowSub = 'ls') then
  begin
    PkgPath := IncludeTrailingPathDelimiter(ProjectDir) + 'package.json';
    if not LoadJsonFile(PkgPath, PkgObj) then
    begin
      WriteLn('ERROR: package.json not found in ', ProjectDir);
      Halt(1);
    end;
    try
      WriteLn('');
      WriteLn('=== Installed npm Dependencies ===');
      if PkgObj.Find('dependencies', DepsObj) and (DepsObj.Count > 0) then
      begin
        for I := 0 to DepsObj.Count - 1 do
        begin
          PkgName := DepsObj.Names[I];
          LibRoot := IncludeTrailingPathDelimiter(ProjectDir) + 'node_modules' +
            DirectorySeparator + StringReplace(PkgName, '/', DirectorySeparator, [rfReplaceAll]);
          FormatLabel := '[JS/TS]';
          if LoadJsonFile(IncludeTrailingPathDelimiter(LibRoot) + 'package.json', NpmObj) then
          begin
            try
              if NpmObj.Find('blaisevue', BvObj) then
                FormatLabel := '[Hybrid Pascal/DelSafe]';
            finally
              NpmObj.Free;
            end;
          end;
          WriteLn('  - ', PkgName, ' (', DepsObj.Items[I].AsString, ') ', FormatLabel);
        end;
      end
      else
        WriteLn('  (none in dependencies)');
      WriteLn('');
    finally
      PkgObj.Free;
    end;
    Exit;
  end;

  if LowSub = 'build' then
  begin
    WriteLn('=== BlaiseVue npm Package Build (Pascal / DelSafe -> ESM + CJS + d.ts) ===');
    HelperJs := GetNpmHelperScriptPath(SDKDir);
    if not FileExists(HelperJs) then
    begin
      WriteLn('ERROR: Missing helper script: ', HelperJs);
      Halt(1);
    end;
    NodeExe := FindNodeExecutable;
    ArgsList := TStringList.Create;
    try
      ArgsList.Add(HelperJs);
      ArgsList.Add('build');
      ArgsList.Add('--project');
      ArgsList.Add(ProjectDir);
      ArgsList.Add('--sdk');
      ArgsList.Add(SDKDir);
      ArgsList.Add('--pas2js');
      ArgsList.Add(Pas2JSExe);
      ArgsList.Add('--rtl');
      ArgsList.Add(RTLPath);
      ArgsList.Add('--pas2js-lib');
      ArgsList.Add(Pas2JSLibPath);
      if DelSafecExe <> '' then
      begin
        ArgsList.Add('--delsafec');
        ArgsList.Add(DelSafecExe);
      end;
      RC := RunProcessDirectCapture(NodeExe, ProjectDir, ArgsList.ToStringArray, OutLog);
    finally
      ArgsList.Free;
    end;
    if RC <> 0 then
    begin
      if Trim(OutLog) <> '' then WriteLn(OutLog);
      Halt(RC);
    end;
    WriteLn('  [+] Built RTL-isolated bundles in dist/:');
    WriteLn('      - dist/index.mjs  (ESM)');
    WriteLn('      - dist/index.cjs  (CommonJS)');
    WriteLn('      - dist/index.d.ts (TypeScript declarations)');
    WriteLn('');
    Exit;
  end;

  if LowSub = 'pack' then
  begin
    CmdNpm(ProjectDir, SDKDir, Pas2JSExe, RTLPath, Pas2JSLibPath, DelSafecExe,
      'build', '', '', '', SkipTests, False, RunTestsProc);
    if (not SkipTests) and Assigned(RunTestsProc) then
    begin
      WriteLn('[npm pack] Running pre-flight unit tests...');
      RunTestsProc('', False);
    end;
    DistDir := IncludeTrailingPathDelimiter(ProjectDir) + 'dist';
    ForceDirectories(DistDir);
    WriteLn('[npm pack] Creating npm tarball inside dist/ ...');
    RC := RunShellCommand(ProjectDir, 'npm pack --pack-destination "' + DistDir + '"');
    if RC <> 0 then
    begin
      WriteLn('ERROR: npm pack failed (exit code ', RC, ').');
      Halt(RC);
    end;
    if FindFirst(IncludeTrailingPathDelimiter(DistDir) + '*.tgz', faAnyFile, SR) = 0 then
    begin
      try
        TgzName := SR.Name;
      finally
        FindClose(SR);
      end;
      WriteLn('  [SUCCESS] npm tarball ready: dist/', TgzName);
    end;
    Exit;
  end;

  if LowSub = 'publish' then
  begin
    CmdNpm(ProjectDir, SDKDir, Pas2JSExe, RTLPath, Pas2JSLibPath, DelSafecExe,
      'build', '', '', '', SkipTests, False, RunTestsProc);
    if (not SkipTests) and Assigned(RunTestsProc) then
    begin
      WriteLn('[npm publish] Running pre-flight unit tests...');
      RunTestsProc('', False);
    end;
    PackOut := 'npm publish';
    if Arg1 <> '' then
    begin
      if not IsSafeNpmArg(Arg1) then
      begin
        WriteLn('ERROR: Unsafe characters detected in npm publish argument. Shell metacharacters are blocked.');
        Halt(1);
      end;
      PackOut := PackOut + ' ' + Arg1;
    end;
    RC := RunShellCommand(ProjectDir, PackOut);
    if RC <> 0 then
    begin
      WriteLn('ERROR: npm publish failed (exit code ', RC, ').');
      Halt(RC);
    end;
    Exit;
  end;

  WriteLn('Unknown "bv npm" subcommand: ', SubCmd);
  PrintNpmHelp;
  Halt(1);
end;

procedure CmdInstallAll(const ProjectDir, SDKDir, Pas2JSExe, RTLPath, Pas2JSLibPath, DelSafecExe: string;
  LibInstallProc: TBVLibInstallProc);
var
  PkgObj, DepsObj, DevDepsObj, BvObj, LibsObj: TJSONObject;
  PkgPath, LibSpec, LibName, LibVer, SyncJson: string;
  HasNpmDeps: Boolean;
  I, RC: Integer;
begin
  WriteLn('=== BlaiseVue Unified Project Install (`bv install`) ===');
  PkgPath := IncludeTrailingPathDelimiter(ProjectDir) + 'package.json';
  if not LoadJsonFile(PkgPath, PkgObj) then
  begin
    WriteLn('ERROR: package.json not found in ', ProjectDir);
    Halt(1);
  end;

  try
    HasNpmDeps :=
      (PkgObj.Find('dependencies', DepsObj) and (DepsObj.Count > 0)) or
      (PkgObj.Find('devDependencies', DevDepsObj) and (DevDepsObj.Count > 0));

    if HasNpmDeps then
    begin
      WriteLn('');
      WriteLn('[1/3] Installing npm dependencies (node_modules/)...');
      RC := RunShellCommand(ProjectDir, 'npm install');
      if RC <> 0 then
      begin
        WriteLn('ERROR: npm install failed (exit code ', RC, ').');
        Halt(RC);
      end;
    end
    else
      WriteLn('[1/3] No npm dependencies declared in package.json.');

    WriteLn('[2/3] Checking BlaiseVue ecosystem libraries (blaisevue.libraries)...');
    if PkgObj.Find('blaisevue', BvObj) and BvObj.Find('libraries', LibsObj) and (LibsObj.Count > 0) then
    begin
      if Assigned(LibInstallProc) then
      begin
        for I := 0 to LibsObj.Count - 1 do
        begin
          LibName := LibsObj.Names[I];
          LibVer := Trim(LibsObj.Items[I].AsString);
          if (LibVer = '') or (LibVer = '*') or (LibVer = 'latest') then
            LibSpec := LibName
          else
          begin
            while (Length(LibVer) > 0) and (LibVer[1] in ['^', '~', 'v', 'V', '=']) do
              Delete(LibVer, 1, 1);
            LibSpec := LibName + '@' + LibVer;
          end;
          WriteLn('  -> Installing BlaiseVue library: ', LibSpec);
          LibInstallProc(LibSpec, False);
        end;
      end;
    end
    else
      WriteLn('  (none in blaisevue.libraries)');

    WriteLn('[3/3] Syncing npm assets, hybrid paths & typed Pascal bindings...');
    RC := RunNpmSyncHelper(ProjectDir, SDKDir, '', False, SyncJson);
    if RC <> 0 then
    begin
      if Trim(SyncJson) <> '' then WriteLn(SyncJson);
      Halt(RC);
    end;
    PrintNpmSyncSummary(SyncJson);
    WriteLn('');
    WriteLn('[SUCCESS] All project dependencies restored.');
  finally
    PkgObj.Free;
  end;
end;

end.

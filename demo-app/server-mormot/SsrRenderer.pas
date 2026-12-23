unit SsrRenderer;

{
  SsrRenderer - Node-Free Dynamic Server-Side Rendering (mORMot SSR)
  ------------------------------------------------------------------
  Executes dynamic HTML route rendering, SEO/OpenGraph tag injection, and
  zero-flicker client hydration payloads (window.__BV_SSR_DATA__ +
  data-bv-ssr="true") directly inside the native Free Pascal mORMot 2 binary.
}

{$I mormot.defines.inc}

interface

uses
  sysutils,
  classes,
  strutils,
  variants,
  mormot.core.base,
  mormot.core.os,
  mormot.core.text,
  mormot.core.json,
  mormot.core.variants;

type
  TSsrMeta = record
    Title: RawUtf8;
    Description: RawUtf8;
    OgTitle: RawUtf8;
    OgDescription: RawUtf8;
    OgType: RawUtf8;
    OgImage: RawUtf8;
    CanonicalUrl: RawUtf8;
  end;

  TSsrRenderResult = record
    Matched: Boolean;
    StatusCode: Integer;
    Html: RawUtf8;
    ContentType: RawUtf8;
    RenderTimeUs: Int64;
    RoutePattern: RawUtf8;
  end;

  TSsrDataProvider = function(
    const RoutePattern, CleanUrl: RawUtf8;
    const ParamNames, ParamValues: TRawUtf8DynArray;
    out DataJson: RawUtf8;
    out Meta: TSsrMeta;
    out CustomBodyHtml: RawUtf8;
    out StatusCode: Integer
  ): Boolean of object;

  TSsrRouteEntry = class
  public
    Pattern: RawUtf8;
    TemplateHtml: RawUtf8;
    DefaultTitle: RawUtf8;
    DefaultDescription: RawUtf8;
    Provider: TSsrDataProvider;
  end;

  TBlaiseSsrEngine = class
  private
    FDistPath: string;
    FBaseOrigin: RawUtf8;
    FRoutes: TList;
    FCachedShell: RawUtf8;
    FCachedShellAge: LongInt;
    FManifestLoaded: Boolean;
    FRendersTotal: Int64;
    FLastRenderUs: Int64;
    FTotalRenderUs: Int64;
    function LoadShellHtml: RawUtf8;
    function FindParamValue(const ParamNames, ParamValues: TRawUtf8DynArray; const AName: RawUtf8; out AVal: RawUtf8): Boolean;
    function InterpolateTemplate(const ATemplate: RawUtf8; const ParamNames, ParamValues: TRawUtf8DynArray; const DataJson: RawUtf8): RawUtf8;
    function BuildMetaHeadTags(const Meta: TSsrMeta; const CleanUrl, OriginHeader: RawUtf8): RawUtf8;
    function BuildParamsJson(const ParamNames, ParamValues: TRawUtf8DynArray): RawUtf8;
    function MatchRoutePattern(const Pattern, CleanUrl: RawUtf8; out ParamNames, ParamValues: TRawUtf8DynArray): Boolean;
    function InjectIntoShell(const ShellHtml, MetaHeadTags, SsrRootHtml, StateScriptHtml, TitleText: RawUtf8): RawUtf8;
  public
    constructor Create(const ADistPath: string = '../dist'; const ABaseOrigin: RawUtf8 = '');
    destructor Destroy; override;
    procedure ClearRoutes;
    procedure RegisterRoute(
      const APattern, ATemplateHtml: RawUtf8;
      const ADefaultTitle: RawUtf8 = '';
      const ADefaultDesc: RawUtf8 = '';
      AProvider: TSsrDataProvider = nil
    );
    function LoadManifestFile(const AManifestPath: string): Boolean;
    function TryRenderRoute(const CleanUrl: RawUtf8; const OriginHeader: RawUtf8; out Res: TSsrRenderResult): Boolean;
    function GetStatusJson: RawUtf8;
    property DistPath: string read FDistPath write FDistPath;
    property BaseOrigin: RawUtf8 read FBaseOrigin write FBaseOrigin;
    property RendersTotal: Int64 read FRendersTotal;
    property LastRenderUs: Int64 read FLastRenderUs;
  end;

function SsrHtmlEncode(const S: RawUtf8): RawUtf8;
function SsrJsonEscape(const S: RawUtf8): RawUtf8;
function SsrSafeJsonForScript(const RawJson: RawUtf8): RawUtf8;
function SsrDefaultMeta(const ATitle, ADesc: RawUtf8): TSsrMeta;

implementation

function SsrHtmlEncode(const S: RawUtf8): RawUtf8;
var
  i: Integer;
  c: AnsiChar;
begin
  Result := '';
  for i := 1 to Length(S) do
  begin
    c := S[i];
    case c of
      '&': Result := Result + '&amp;';
      '<': Result := Result + '&lt;';
      '>': Result := Result + '&gt;';
      '"': Result := Result + '&quot;';
      '''': Result := Result + '&#39;';
    else
      Result := Result + c;
    end;
  end;
end;

function SsrJsonEscape(const S: RawUtf8): RawUtf8;
var
  i: Integer;
  c: AnsiChar;
begin
  Result := '';
  for i := 1 to Length(S) do
  begin
    c := S[i];
    case c of
      '\': Result := Result + '\\';
      '"': Result := Result + '\"';
      #13: Result := Result + '\r';
      #10: Result := Result + '\n';
      #9: Result := Result + '\t';
      '<': Result := Result + '\u003c';
      '>': Result := Result + '\u003e';
    else
      Result := Result + c;
    end;
  end;
end;

function SsrSafeJsonForScript(const RawJson: RawUtf8): RawUtf8;
begin
  Result := Trim(RawJson);
  if Result = '' then
    Result := '{}';
  // Prevent <script> / </script> / <!-- breakout inside inline hydration tag
  Result := StringReplace(Result, '<', '\u003c', [rfReplaceAll]);
  Result := StringReplace(Result, '>', '\u003e', [rfReplaceAll]);
end;

function SsrDefaultMeta(const ATitle, ADesc: RawUtf8): TSsrMeta;
begin
  FillChar(Result, SizeOf(Result), 0);
  Result.Title := ATitle;
  Result.Description := ADesc;
  Result.OgTitle := ATitle;
  Result.OgDescription := ADesc;
  Result.OgType := 'website';
  Result.OgImage := '';
  Result.CanonicalUrl := '';
end;

procedure SplitPathSegments(const APath: RawUtf8; out Segs: TRawUtf8DynArray);
var
  S, Seg: RawUtf8;
  i, n, Count: Integer;
begin
  SetLength(Segs, 0);
  S := Trim(APath);
  if (Length(S) > 0) and (S[1] = '/') then
    Delete(S, 1, 1);
  if (Length(S) > 0) and (S[Length(S)] = '/') then
    Delete(S, Length(S), 1);
  if S = '' then
    Exit;
  Count := 0;
  Seg := '';
  n := Length(S);
  for i := 1 to n do
  begin
    if S[i] = '/' then
    begin
      if Seg <> '' then
      begin
        Inc(Count);
        SetLength(Segs, Count);
        Segs[Count - 1] := Seg;
        Seg := '';
      end;
    end
    else
      Seg := Seg + S[i];
  end;
  if Seg <> '' then
  begin
    Inc(Count);
    SetLength(Segs, Count);
    Segs[Count - 1] := Seg;
  end;
end;

{ TBlaiseSsrEngine }

constructor TBlaiseSsrEngine.Create(const ADistPath: string; const ABaseOrigin: RawUtf8);
begin
  inherited Create;
  FDistPath := ADistPath;
  FBaseOrigin := ABaseOrigin;
  FRoutes := TList.Create;
  FCachedShell := '';
  FCachedShellAge := -1;
  FManifestLoaded := False;
  FRendersTotal := 0;
  FLastRenderUs := 0;
  FTotalRenderUs := 0;
end;

destructor TBlaiseSsrEngine.Destroy;
begin
  ClearRoutes;
  FRoutes.Free;
  inherited Destroy;
end;

procedure TBlaiseSsrEngine.ClearRoutes;
var
  i: Integer;
begin
  for i := 0 to FRoutes.Count - 1 do
    TSsrRouteEntry(FRoutes[i]).Free;
  FRoutes.Clear;
end;

procedure TBlaiseSsrEngine.RegisterRoute(
  const APattern, ATemplateHtml: RawUtf8;
  const ADefaultTitle, ADefaultDesc: RawUtf8;
  AProvider: TSsrDataProvider
);
var
  i: Integer;
  Entry: TSsrRouteEntry;
begin
  for i := 0 to FRoutes.Count - 1 do
  begin
    Entry := TSsrRouteEntry(FRoutes[i]);
    if Entry.Pattern = APattern then
    begin
      if ATemplateHtml <> '' then
        Entry.TemplateHtml := ATemplateHtml;
      if ADefaultTitle <> '' then
        Entry.DefaultTitle := ADefaultTitle;
      if ADefaultDesc <> '' then
        Entry.DefaultDescription := ADefaultDesc;
      if Assigned(AProvider) then
        Entry.Provider := AProvider;
      Exit;
    end;
  end;

  Entry := TSsrRouteEntry.Create;
  Entry.Pattern := APattern;
  Entry.TemplateHtml := ATemplateHtml;
  Entry.DefaultTitle := ADefaultTitle;
  Entry.DefaultDescription := ADefaultDesc;
  Entry.Provider := AProvider;
  FRoutes.Add(Entry);
end;

function TBlaiseSsrEngine.LoadShellHtml: RawUtf8;
var
  IndexFile: string;
  AgeNow: LongInt;
begin
  IndexFile := '';
  if FDistPath <> '' then
    IndexFile := IncludeTrailingPathDelimiter(FDistPath) + 'index.html';

  if (IndexFile <> '') and FileExists(IndexFile) then
  begin
    AgeNow := FileAge(IndexFile);
    if (FCachedShell = '') or (AgeNow <> FCachedShellAge) then
    begin
      FCachedShell := StringFromFile(IndexFile);
      FCachedShellAge := AgeNow;
    end;
    if FCachedShell <> '' then
    begin
      Result := FCachedShell;
      Exit;
    end;
  end;

  Result :=
    '<!DOCTYPE html>'#10 +
    '<html lang="en">'#10 +
    '<head>'#10 +
    '  <meta charset="UTF-8">'#10 +
    '  <meta name="viewport" content="width=device-width, initial-scale=1.0">'#10 +
    '  <title>BlaiseVue SSR</title>'#10 +
    '</head>'#10 +
    '<body>'#10 +
    '  <div id="app"></div>'#10 +
    '</body>'#10 +
    '</html>';
end;

function TBlaiseSsrEngine.LoadManifestFile(const AManifestPath: string): Boolean;
var
  RawJson: RawUtf8;
  Doc, RoutesDoc, ItemDoc: TDocVariantData;
  RoutesVar: Variant;
  i: Integer;
  RPath, RTitle, RDesc, RTmpl: RawUtf8;
begin
  Result := False;
  if (AManifestPath = '') or (not FileExists(AManifestPath)) then
    Exit;

  RawJson := StringFromFile(AManifestPath);
  if Trim(RawJson) = '' then
    Exit;

  Doc.InitJson(RawJson);
  try
    if Doc.Kind <> dvObject then
      Exit;
    RoutesVar := Doc.GetValueOrDefault('routes', Null);
    if VarIsNull(RoutesVar) or VarIsEmpty(RoutesVar) then
      Exit;

    RoutesDoc.InitJson(VariantSaveJson(RoutesVar));
    try
      if RoutesDoc.Kind <> dvArray then
        Exit;

      for i := 0 to RoutesDoc.Count - 1 do
      begin
        ItemDoc.InitJson(VariantSaveJson(RoutesDoc.Values[i]));
        try
          if ItemDoc.Kind = dvObject then
          begin
            RPath := VariantToUtf8(ItemDoc.GetValueOrDefault('path', ''));
            if RPath <> '' then
            begin
              RTitle := VariantToUtf8(ItemDoc.GetValueOrDefault('title', 'BlaiseVue App'));
              RDesc := VariantToUtf8(ItemDoc.GetValueOrDefault('description', 'Server-rendered by BlaiseVue + mORMot 2'));
              RTmpl := VariantToUtf8(ItemDoc.GetValueOrDefault('template', ''));
              RegisterRoute(RPath, RTmpl, RTitle, RDesc, nil);
            end;
          end;
        finally
          ItemDoc.Clear;
        end;
      end;
    finally
      RoutesDoc.Clear;
    end;
    FManifestLoaded := True;
    Result := True;
  finally
    Doc.Clear;
  end;
end;

function TBlaiseSsrEngine.MatchRoutePattern(
  const Pattern, CleanUrl: RawUtf8;
  out ParamNames, ParamValues: TRawUtf8DynArray
): Boolean;
var
  PatSegs, UrlSegs: TRawUtf8DynArray;
  i, j, pCount, uCount, pc: Integer;
  pSeg, rest: RawUtf8;
begin
  Result := False;
  SetLength(ParamNames, 0);
  SetLength(ParamValues, 0);

  if (Pattern = CleanUrl) or ((Pattern = '/') and (CleanUrl = '')) then
  begin
    Result := True;
    Exit;
  end;

  SplitPathSegments(Pattern, PatSegs);
  SplitPathSegments(CleanUrl, UrlSegs);
  pCount := Length(PatSegs);
  uCount := Length(UrlSegs);

  if pCount = 0 then
  begin
    Result := uCount = 0;
    Exit;
  end;

  pc := 0;
  for i := 0 to pCount - 1 do
  begin
    pSeg := PatSegs[i];
    if (Length(pSeg) > 1) and (pSeg[1] = '*') then
    begin
      if i >= uCount then
        Exit;
      rest := '';
      j := i;
      while j < uCount do
      begin
        if rest <> '' then rest := rest + '/';
        rest := rest + UrlSegs[j];
        Inc(j);
      end;
      Inc(pc);
      SetLength(ParamNames, pc);
      SetLength(ParamValues, pc);
      ParamNames[pc - 1] := Copy(pSeg, 2, MaxInt);
      ParamValues[pc - 1] := rest;
      Result := True;
      Exit;
    end;

    if i >= uCount then
      Exit;

    if (Length(pSeg) > 1) and (pSeg[1] = ':') then
    begin
      Inc(pc);
      SetLength(ParamNames, pc);
      SetLength(ParamValues, pc);
      ParamNames[pc - 1] := Copy(pSeg, 2, MaxInt);
      ParamValues[pc - 1] := UrlSegs[i];
    end
    else if pSeg <> UrlSegs[i] then
      Exit;
  end;

  Result := pCount = uCount;
end;

function TBlaiseSsrEngine.FindParamValue(
  const ParamNames, ParamValues: TRawUtf8DynArray;
  const AName: RawUtf8;
  out AVal: RawUtf8
): Boolean;
var
  i: Integer;
begin
  Result := False;
  AVal := '';
  for i := 0 to High(ParamNames) do
    if SameText(ParamNames[i], AName) then
    begin
      AVal := ParamValues[i];
      Result := True;
      Exit;
    end;
end;

function TBlaiseSsrEngine.InterpolateTemplate(
  const ATemplate: RawUtf8;
  const ParamNames, ParamValues: TRawUtf8DynArray;
  const DataJson: RawUtf8
): RawUtf8;
var
  Doc: TDocVariantData;
  HasDoc: Boolean;
  StartPos, EndPos, CurPos: Integer;
  Key, ValStr: RawUtf8;
  V: Variant;
begin
  Result := ATemplate;
  if Result = '' then
    Exit;

  HasDoc := False;
  if Trim(DataJson) <> '' then
  begin
    Doc.InitJson(DataJson);
    HasDoc := (Doc.Kind = dvObject);
  end;

  try
    CurPos := 1;
    while CurPos <= Length(Result) do
    begin
      StartPos := PosEx('{{', Result, CurPos);
      if StartPos = 0 then
        Break;
      EndPos := PosEx('}}', Result, StartPos + 2);
      if EndPos = 0 then
        Break;

      Key := Trim(Copy(Result, StartPos + 2, EndPos - StartPos - 2));
      ValStr := '';
      if FindParamValue(ParamNames, ParamValues, Key, ValStr) then
        ValStr := SsrHtmlEncode(ValStr)
      else if HasDoc and Doc.GetAsRawUtf8(Key, ValStr) then
        ValStr := SsrHtmlEncode(ValStr)
      else if HasDoc then
      begin
        V := Doc.GetValueOrDefault(Key, Null);
        if not VarIsNull(V) then
          ValStr := SsrHtmlEncode(VariantToUtf8(V));
      end;

      Result := Copy(Result, 1, StartPos - 1) + ValStr + Copy(Result, EndPos + 2, MaxInt);
      CurPos := StartPos + Length(ValStr);
    end;
  finally
    if HasDoc then
      Doc.Clear;
  end;
end;

function TBlaiseSsrEngine.BuildParamsJson(const ParamNames, ParamValues: TRawUtf8DynArray): RawUtf8;
var
  i: Integer;
begin
  if Length(ParamNames) = 0 then
  begin
    Result := '{}';
    Exit;
  end;
  Result := '{';
  for i := 0 to High(ParamNames) do
  begin
    if i > 0 then
      Result := Result + ',';
    Result := Result + '"' + SsrJsonEscape(ParamNames[i]) + '":"' + SsrJsonEscape(ParamValues[i]) + '"';
  end;
  Result := Result + '}';
end;

function TBlaiseSsrEngine.BuildMetaHeadTags(const Meta: TSsrMeta; const CleanUrl, OriginHeader: RawUtf8): RawUtf8;
var
  EffDesc, EffOgTitle, EffOgDesc, EffOgType, EffCanonical, EffOrigin: RawUtf8;
begin
  EffDesc := SsrHtmlEncode(Meta.Description);
  EffOgTitle := SsrHtmlEncode(ifThen(Meta.OgTitle <> '', Meta.OgTitle, Meta.Title));
  EffOgDesc := SsrHtmlEncode(ifThen(Meta.OgDescription <> '', Meta.OgDescription, Meta.Description));
  EffOgType := SsrHtmlEncode(ifThen(Meta.OgType <> '', Meta.OgType, 'website'));

  EffCanonical := Meta.CanonicalUrl;
  if EffCanonical = '' then
  begin
    EffOrigin := OriginHeader;
    if EffOrigin = '' then
      EffOrigin := FBaseOrigin;
    if EffOrigin <> '' then
      EffCanonical := EffOrigin + CleanUrl
    else
      EffCanonical := CleanUrl;
  end;

  Result := '  <meta name="generator" content="BlaiseVue mORMot SSR">'#10;
  if EffDesc <> '' then
    Result := Result + '  <meta name="description" content="' + EffDesc + '">'#10;
  if EffOgTitle <> '' then
    Result := Result + '  <meta property="og:title" content="' + EffOgTitle + '">'#10;
  if EffOgDesc <> '' then
    Result := Result + '  <meta property="og:description" content="' + EffOgDesc + '">'#10;
  Result := Result + '  <meta property="og:type" content="' + EffOgType + '">'#10;
  if EffCanonical <> '' then
  begin
    Result := Result + '  <meta property="og:url" content="' + SsrHtmlEncode(EffCanonical) + '">'#10;
    Result := Result + '  <link rel="canonical" href="' + SsrHtmlEncode(EffCanonical) + '">'#10;
  end;
  if Meta.OgImage <> '' then
    Result := Result + '  <meta property="og:image" content="' + SsrHtmlEncode(Meta.OgImage) + '">'#10;
end;

function TBlaiseSsrEngine.InjectIntoShell(
  const ShellHtml, MetaHeadTags, SsrRootHtml, StateScriptHtml, TitleText: RawUtf8
): RawUtf8;
var
  OutHtml: RawUtf8;
  tStart, tEnd, headPos, headOpenPos, headCloseBracket, bodyEndPos, appPos: Integer;
begin
  OutHtml := ShellHtml;

  // Ensure <base href="/"> inside <head> so nested SSR routes (/products/1) resolve js/ and css/ from root
  if Pos('<base ', LowerCase(OutHtml)) = 0 then
  begin
    headOpenPos := Pos('<head', LowerCase(OutHtml));
    if headOpenPos > 0 then
    begin
      headCloseBracket := PosEx('>', OutHtml, headOpenPos);
      if headCloseBracket > 0 then
        OutHtml := Copy(OutHtml, 1, headCloseBracket) + #10'  <base href="/">' + Copy(OutHtml, headCloseBracket + 1, MaxInt);
    end;
  end;

  // Replace existing <title>...</title> or inject inside <head>
  if TitleText <> '' then
  begin
    tStart := Pos('<title>', LowerCase(OutHtml));
    tEnd := Pos('</title>', LowerCase(OutHtml));
    if (tStart > 0) and (tEnd > tStart) then
      OutHtml := Copy(OutHtml, 1, tStart - 1) + '<title>' + SsrHtmlEncode(TitleText) + '</title>' + Copy(OutHtml, tEnd + 8, MaxInt)
    else
    begin
      headPos := Pos('</head>', LowerCase(OutHtml));
      if headPos > 0 then
        OutHtml := Copy(OutHtml, 1, headPos - 1) + '  <title>' + SsrHtmlEncode(TitleText) + '</title>'#10 + Copy(OutHtml, headPos, MaxInt);
    end;
  end;

  // Inject SEO + OpenGraph tags right before </head>
  if MetaHeadTags <> '' then
  begin
    headPos := Pos('</head>', LowerCase(OutHtml));
    if headPos > 0 then
      OutHtml := Copy(OutHtml, 1, headPos - 1) + MetaHeadTags + Copy(OutHtml, headPos, MaxInt);
  end;

  // Replace root <div id="app"></div> with server-rendered HTML shell
  appPos := Pos('<div id="app"></div>', OutHtml);
  if appPos > 0 then
    OutHtml := Copy(OutHtml, 1, appPos - 1) + SsrRootHtml + Copy(OutHtml, appPos + 20, MaxInt)
  else
  begin
    bodyEndPos := Pos('</body>', LowerCase(OutHtml));
    if bodyEndPos > 0 then
      OutHtml := Copy(OutHtml, 1, bodyEndPos - 1) + SsrRootHtml + #10 + Copy(OutHtml, bodyEndPos, MaxInt)
    else
      OutHtml := OutHtml + SsrRootHtml;
  end;

  // Inject hydration payload right before </body> (before main.js runs on client!)
  if StateScriptHtml <> '' then
  begin
    bodyEndPos := Pos('<script', LowerCase(OutHtml));
    if bodyEndPos > 0 then
      OutHtml := Copy(OutHtml, 1, bodyEndPos - 1) + StateScriptHtml + #10 + Copy(OutHtml, bodyEndPos, MaxInt)
    else
    begin
      bodyEndPos := Pos('</body>', LowerCase(OutHtml));
      if bodyEndPos > 0 then
        OutHtml := Copy(OutHtml, 1, bodyEndPos - 1) + StateScriptHtml + #10 + Copy(OutHtml, bodyEndPos, MaxInt)
      else
        OutHtml := OutHtml + #10 + StateScriptHtml;
    end;
  end;

  Result := OutHtml;
end;

function TBlaiseSsrEngine.TryRenderRoute(
  const CleanUrl, OriginHeader: RawUtf8;
  out Res: TSsrRenderResult
): Boolean;
var
  i: Integer;
  Entry: TSsrRouteEntry;
  ParamNames, ParamValues: TRawUtf8DynArray;
  T0, T1, ElapsedUs: Int64;
  DataJson, CustomBody, InnerHtml, ParamsJson, StateJson, RootHtml, StateScript, MetaTags, ShellHtml: RawUtf8;
  Meta: TSsrMeta;
  StatusOut: Integer;
begin
  Result := False;
  FillChar(Res, SizeOf(Res), 0);

  for i := 0 to FRoutes.Count - 1 do
  begin
    Entry := TSsrRouteEntry(FRoutes[i]);
    if MatchRoutePattern(Entry.Pattern, CleanUrl, ParamNames, ParamValues) then
    begin
      QueryPerformanceMicroSeconds(T0);
      DataJson := '{}';
      CustomBody := '';
      StatusOut := 200;
      Meta := SsrDefaultMeta(Entry.DefaultTitle, Entry.DefaultDescription);

      if Assigned(Entry.Provider) then
        Entry.Provider(Entry.Pattern, CleanUrl, ParamNames, ParamValues, DataJson, Meta, CustomBody, StatusOut);

      if Meta.Title = '' then
        Meta.Title := Entry.DefaultTitle;
      if Meta.Description = '' then
        Meta.Description := Entry.DefaultDescription;

      if CustomBody <> '' then
        InnerHtml := CustomBody
      else if Entry.TemplateHtml <> '' then
        InnerHtml := InterpolateTemplate(Entry.TemplateHtml, ParamNames, ParamValues, DataJson)
      else
        InnerHtml := '<section class="bv-ssr-view" data-route="' + SsrHtmlEncode(Entry.Pattern) + '">' +
                     '<h1>' + SsrHtmlEncode(Meta.Title) + '</h1>' +
                     '<p>' + SsrHtmlEncode(Meta.Description) + '</p>' +
                     '</section>';

      ParamsJson := BuildParamsJson(ParamNames, ParamValues);
      StateJson := '{"route":"' + SsrJsonEscape(CleanUrl) + '","pattern":"' + SsrJsonEscape(Entry.Pattern) +
                   '","params":' + ParamsJson + ',"data":' + SsrSafeJsonForScript(DataJson) +
                   ',"status":' + IntToStr(StatusOut) + '}';

      RootHtml := '<div id="app" data-bv-ssr="true" data-bv-ssr-route="' + SsrHtmlEncode(CleanUrl) + '">' +
                  '<div class="bv-ssr-view" data-route="' + SsrHtmlEncode(Entry.Pattern) + '">' + InnerHtml + '</div></div>';
      StateScript := '<script id="__BV_SSR_STATE__">window.__BV_SSR_DATA__=' + SsrSafeJsonForScript(StateJson) + ';</script>';
      MetaTags := BuildMetaHeadTags(Meta, CleanUrl, OriginHeader);
      ShellHtml := LoadShellHtml;

      Res.Html := InjectIntoShell(ShellHtml, MetaTags, RootHtml, StateScript, Meta.Title);
      Res.Matched := True;
      Res.StatusCode := StatusOut;
      Res.ContentType := 'text/html; charset=utf-8';
      Res.RoutePattern := Entry.Pattern;

      QueryPerformanceMicroSeconds(T1);
      ElapsedUs := T1 - T0;
      if ElapsedUs < 0 then
        ElapsedUs := 0;
      Res.RenderTimeUs := ElapsedUs;

      Inc(FRendersTotal);
      FLastRenderUs := ElapsedUs;
      FTotalRenderUs := FTotalRenderUs + ElapsedUs;

      Result := True;
      Exit;
    end;
  end;
end;

function TBlaiseSsrEngine.GetStatusJson: RawUtf8;
var
  i: Integer;
  RoutesArr: RawUtf8;
begin
  RoutesArr := '[';
  for i := 0 to FRoutes.Count - 1 do
  begin
    if i > 0 then RoutesArr := RoutesArr + ',';
    RoutesArr := RoutesArr + '"' + SsrHtmlEncode(TSsrRouteEntry(FRoutes[i]).Pattern) + '"';
  end;
  RoutesArr := RoutesArr + ']';

  Result := '{"ssrEnabled":true' +
            ',"engine":"mORMot 2 Native Pascal SSR"' +
            ',"manifestLoaded":' + LowerCase(BoolToStr(FManifestLoaded, True)) +
            ',"routesCount":' + IntToStr(FRoutes.Count) +
            ',"routes":' + RoutesArr +
            ',"rendersTotal":' + IntToStr(FRendersTotal) +
            ',"lastRenderUs":' + IntToStr(FLastRenderUs) + '}';
end;

end.

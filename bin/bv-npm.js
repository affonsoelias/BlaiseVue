#!/usr/bin/env node
// BlaiseVue Bidirectional npm Engine (zero external npm dependencies)
// Supports:
//   1) npm -> Pascal/DelSafe (`sync`, `dts`):
//      - Detects hybrid BlaiseVue packages in node_modules/* ("blaisevue" in package.json)
//      - Resolves browser JS/CSS assets & importmap metadata for standard npm packages
//      - Generates typed Object Pascal wrappers (`generated/npm/uNpm_<Pkg>.pas`) from .d.ts
//      - Generates ESM shims for pure CommonJS browser entries
//   2) Pascal/DelSafe -> npm (`build`):
//      - Transpiles `.dels` modules -> `.pas` (via delsafec if present)
//      - Parses Pascal/DelSafe `interface` exports & emits `dist/index.d.ts`
//      - Compiles via Pas2JS into RTL-isolated `dist/index.mjs` (ESM) & `dist/index.cjs` (CJS)

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function parseCliArgs(argv) {
  const cmd = argv[2] || 'help';
  const flags = {};
  for (let i = 3; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      if (eq !== -1) {
        flags[a.slice(2, eq)] = a.slice(eq + 1);
      } else if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) {
        flags[a.slice(2)] = argv[++i];
      } else {
        flags[a.slice(2)] = true;
      }
    } else if (!flags._arg) {
      flags._arg = a;
    }
  }
  return { cmd, flags };
}

function readJsonSafe(filePath) {
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function writeFileEnsuringDir(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

function toPascalIdent(rawName) {
  const clean = String(rawName || '')
    .replace(/^@/, '')
    .replace(/[\/\-_.]+/g, ' ')
    .trim();
  if (!clean) return 'NpmPkg';
  const out = clean
    .split(/\s+/)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join('')
    .replace(/[^a-zA-Z0-9_]/g, '');
  return /^[0-9]/.test(out) ? 'Pkg' + out : out;
}

function toSafeDirSlug(rawName) {
  return String(rawName || '')
    .replace(/^@/, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-');
}

function resolveSafeInside(baseDir, relPath) {
  const rel = String(relPath || '').trim();
  if (!rel || rel.includes('\0') || path.isAbsolute(rel)) return null;
  const resolvedBase = path.resolve(baseDir);
  const abs = path.resolve(resolvedBase, rel);
  const prefix = resolvedBase.endsWith(path.sep) ? resolvedBase : resolvedBase + path.sep;
  if (process.platform === 'win32') {
    const lowAbs = abs.toLowerCase();
    const lowPrefix = prefix.toLowerCase();
    if (lowAbs !== resolvedBase.toLowerCase() && !lowAbs.startsWith(lowPrefix)) return null;
  } else {
    if (abs !== resolvedBase && !abs.startsWith(prefix)) return null;
  }
  return abs;
}

const JS_RESERVED_EXPORTS = new Set([
  'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger',
  'default', 'delete', 'do', 'else', 'enum', 'export', 'extends', 'false',
  'finally', 'for', 'function', 'if', 'implements', 'import', 'in', 'instanceof',
  'interface', 'let', 'new', 'null', 'package', 'private', 'protected', 'public',
  'return', 'static', 'super', 'switch', 'this', 'throw', 'true', 'try', 'typeof',
  'var', 'void', 'while', 'with', 'yield'
]);

function toPascalSafeName(name) {
  const reserved = new Set([
    'and', 'array', 'as', 'asm', 'begin', 'case', 'class', 'const', 'constructor',
    'destructor', 'div', 'do', 'downto', 'else', 'end', 'except', 'exports', 'file',
    'finalization', 'finally', 'for', 'function', 'goto', 'if', 'implementation', 'in',
    'inherited', 'initialization', 'inline', 'interface', 'is', 'label', 'library',
    'mod', 'nil', 'not', 'object', 'of', 'on', 'or', 'out', 'packed', 'procedure',
    'program', 'property', 'raise', 'record', 'repeat', 'resourcestring', 'set', 'shl',
    'shr', 'string', 'then', 'threadvar', 'to', 'try', 'type', 'unit', 'until',
    'uses', 'var', 'while', 'with', 'xor', 'result'
  ]);
  const clean = String(name || '').replace(/[^a-zA-Z0-9_]/g, '_');
  if (!clean) return '_arg';
  if (/^[0-9]/.test(clean) || reserved.has(clean.toLowerCase())) {
    return '_' + clean;
  }
  return clean;
}

function escapePasStr(str) {
  return String(str || '').replace(/'/g, "''");
}

function isSkippedByDefaultPkg(pkgName) {
  return (
    pkgName === 'vitest' ||
    pkgName === 'jsdom' ||
    pkgName === 'typescript' ||
    pkgName === 'playwright' ||
    pkgName.startsWith('@capacitor/') ||
    pkgName.startsWith('@types/') ||
    pkgName.startsWith('@vitest/')
  );
}

// Recursively resolve Node package.json "exports" / conditional entry point for browsers
function resolveExportTarget(entry, condOrder) {
  if (!entry) return null;
  if (typeof entry === 'string') return entry;
  if (Array.isArray(entry)) {
    for (const item of entry) {
      const r = resolveExportTarget(item, condOrder);
      if (r) return r;
    }
    return null;
  }
  if (typeof entry === 'object') {
    for (const cond of condOrder) {
      if (Object.prototype.hasOwnProperty.call(entry, cond)) {
        const r = resolveExportTarget(entry[cond], condOrder);
        if (r) return r;
      }
    }
    for (const key of Object.keys(entry)) {
      if (key !== 'types' && key !== 'node') {
        const r = resolveExportTarget(entry[key], condOrder);
        if (r) return r;
      }
    }
  }
  return null;
}

function resolveBrowserEntry(pkgDir, pkgJson, npmMeta = {}) {
  if (npmMeta.entry === false) return null;
  const candidates = [];
  if (typeof npmMeta.entry === 'string' && npmMeta.entry.trim()) {
    candidates.push(npmMeta.entry.trim());
  }
  if (pkgJson.exports) {
    const dot =
      typeof pkgJson.exports === 'object' && !Array.isArray(pkgJson.exports) && pkgJson.exports['.']
        ? pkgJson.exports['.']
        : pkgJson.exports;
    const expBrowser = resolveExportTarget(dot, ['browser', 'import', 'module', 'default', 'require']);
    if (expBrowser) candidates.push(expBrowser);
  }
  if (typeof pkgJson.browser === 'string') candidates.push(pkgJson.browser);
  if (typeof pkgJson.module === 'string') candidates.push(pkgJson.module);
  if (typeof pkgJson.main === 'string') {
    let mainPath = pkgJson.main;
    if (pkgJson.browser && typeof pkgJson.browser === 'object') {
      const norm = mainPath.startsWith('./') ? mainPath : './' + mainPath;
      if (typeof pkgJson.browser[mainPath] === 'string') mainPath = pkgJson.browser[mainPath];
      else if (typeof pkgJson.browser[norm] === 'string') mainPath = pkgJson.browser[norm];
    }
    candidates.push(mainPath);
  }
  candidates.push('index.js', 'index.mjs', 'dist/index.js', 'dist/index.mjs');

  for (const rel of candidates) {
    if (!rel || typeof rel !== 'string') continue;
    const abs = resolveSafeInside(pkgDir, rel);
    if (abs && fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      return abs;
    }
  }
  return null;
}

function resolveExportSubpaths(pkgName, pkgDir, pkgJson) {
  const out = [];
  const seen = new Set();
  const addMapping = (key, rel) => {
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push({ key, rel });
  };

  if (pkgJson && pkgJson.exports && typeof pkgJson.exports === 'object' && !Array.isArray(pkgJson.exports)) {
    for (const rawKey of Object.keys(pkgJson.exports)) {
      if (rawKey === '.' || !rawKey.startsWith('./') || !rawKey.endsWith('*')) continue;
      const resolved = resolveExportTarget(pkgJson.exports[rawKey], ['browser', 'import', 'module', 'default']);
      if (!resolved || typeof resolved !== 'string' || !resolved.endsWith('*')) continue;

      let subKey = rawKey.slice(2, -1);
      let subRel = resolved.replace(/^\.\//, '').slice(0, -1);
      if (!subKey) continue;
      if (!subKey.endsWith('/')) subKey += '/';
      if (subRel && !subRel.endsWith('/')) subRel += '/';

      const checkDir = subRel ? resolveSafeInside(pkgDir, subRel.slice(0, -1)) : pkgDir;
      if (!checkDir || !fs.existsSync(checkDir) || !fs.statSync(checkDir).isDirectory()) continue;

      addMapping(`${pkgName}/${subKey}`, subRel);
    }
  }

  addMapping(`${pkgName}/`, '');
  return out;
}

function detectJsModuleFormat(entryPath, pkgJson, npmMeta = {}) {
  if (typeof npmMeta.format === 'string') {
    const f = npmMeta.format.toLowerCase();
    if (f === 'esm' || f === 'classic' || f === 'cjs') return f;
  }
  const ext = path.extname(entryPath).toLowerCase();
  if (ext === '.mjs') return 'esm';
  const code = fs.readFileSync(entryPath, 'utf8');
  const stripped = code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
  if (/(^|\n)\s*(import\s+[^('"]|export\s+(default|const|let|var|function|class|\{|\*))/m.test(stripped)) {
    return 'esm';
  }
  if (pkgJson.type === 'module' && ext !== '.cjs') return 'esm';
  // Detect pure CommonJS (not UMD)
  const hasCjs = /\b(module\.exports|exports\.[a-zA-Z_$])/m.test(stripped);
  const looksUmd = /\bdefine\.amd\b|\btypeof\s+exports\b|\btypeof\s+module\b/.test(stripped);
  if (hasCjs && !looksUmd) return 'cjs';
  return 'classic';
}

function resolveCssFiles(pkgDir, pkgJson, npmMeta = {}) {
  const out = [];
  const addIfExists = (rel) => {
    const abs = resolveSafeInside(pkgDir, rel);
    if (abs && fs.existsSync(abs) && fs.statSync(abs).isFile() && !out.includes(abs)) {
      out.push(abs);
    }
  };
  if (typeof npmMeta.css === 'string') addIfExists(npmMeta.css);
  else if (Array.isArray(npmMeta.css)) npmMeta.css.forEach((c) => typeof c === 'string' && addIfExists(c));
  if (typeof pkgJson.style === 'string') addIfExists(pkgJson.style);
  if (typeof pkgJson.sass === 'string' && pkgJson.sass.endsWith('.css')) addIfExists(pkgJson.sass);
  if (npmMeta.css === true && out.length === 0) {
    const distDir = path.join(pkgDir, 'dist');
    if (fs.existsSync(distDir)) {
      for (const f of fs.readdirSync(distDir)) {
        if (f.endsWith('.css') && !f.endsWith('.min.css.map')) {
          addIfExists(path.join('dist', f));
        }
      }
    }
  }
  return out;
}

function resolveDtsEntry(pkgDir, pkgJson, entryPath) {
  const candidates = [];
  if (pkgJson.exports) {
    const dot =
      typeof pkgJson.exports === 'object' && !Array.isArray(pkgJson.exports) && pkgJson.exports['.']
        ? pkgJson.exports['.']
        : pkgJson.exports;
    const t = resolveExportTarget(dot, ['types', 'typings']);
    if (t && t.endsWith('.d.ts')) candidates.push(t);
  }
  if (typeof pkgJson.types === 'string') candidates.push(pkgJson.types);
  if (typeof pkgJson.typings === 'string') candidates.push(pkgJson.typings);
  if (entryPath) {
    const relEntry = path.relative(pkgDir, entryPath);
    if (!relEntry.startsWith('..') && !path.isAbsolute(relEntry)) {
      const baseNoExt = relEntry.replace(/\.(m|c)?js$/i, '');
      candidates.push(baseNoExt + '.d.ts');
    }
  }
  candidates.push('index.d.ts', 'dist/index.d.ts', 'types/index.d.ts');
  for (const rel of candidates) {
    if (!rel) continue;
    const abs = resolveSafeInside(pkgDir, rel);
    if (abs && fs.existsSync(abs) && fs.statSync(abs).isFile()) return abs;
  }
  return null;
}

function tsTypeToPascal(rawTs) {
  let t = String(rawTs || '').trim();
  // Handle unions like string | number -> JSValue unless X | undefined/null
  if (t.includes('|')) {
    const parts = t
      .split('|')
      .map((p) => p.trim())
      .filter((p) => p && p !== 'undefined' && p !== 'null');
    if (parts.length === 1) t = parts[0];
    else return 'JSValue';
  }
  const low = t.toLowerCase();
  if (low === 'number' || low === 'bigint') return 'Double';
  if (low === 'string') return 'string';
  if (low === 'boolean') return 'Boolean';
  if (low === 'void' || low === 'undefined' || low === 'never') return 'void';
  if (t.endsWith('[]') || /^Array\s*</i.test(t) || /^ReadonlyArray\s*</i.test(t)) return 'TJSArray';
  if (/^Promise\s*</i.test(t)) return 'TJSPromise';
  if (low === 'any' || low === 'unknown' || low === 'object') return 'JSValue';
  return 'JSValue';
}

function splitTopLevelParams(paramStr) {
  const out = [];
  let cur = '';
  let depth = 0;
  let quote = '';
  for (let i = 0; i < paramStr.length; i++) {
    const ch = paramStr[i];
    if (quote) {
      cur += ch;
      if (ch === quote && paramStr[i - 1] !== '\\') quote = '';
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
      cur += ch;
      continue;
    }
    if (ch === '(' || ch === '<' || ch === '{' || ch === '[') depth++;
    else if (ch === ')' || ch === '>' || ch === '}' || ch === ']') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) {
      if (cur.trim()) out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function parseTsParams(rawParams) {
  const parts = splitTopLevelParams(rawParams);
  const parsed = [];
  let restParam = false;
  parts.forEach((p, idx) => {
    let s = p.trim();
    if (!s) return;
    if (s.startsWith('...')) {
      restParam = true;
      return;
    }
    const colon = s.indexOf(':');
    let pName = colon >= 0 ? s.slice(0, colon).trim() : `arg${idx}`;
    const isOpt = pName.endsWith('?');
    pName = toPascalSafeName(pName.replace(/\?$/, ''));
    const tsType = colon >= 0 ? s.slice(colon + 1).trim() : 'any';
    let pasType = tsTypeToPascal(tsType);
    if (pasType === 'void') pasType = 'JSValue';
    parsed.push({ name: pName, pasType, isOpt });
  });
  return { params: parsed, restParam };
}

function parseDtsDeclarations(dtsText) {
  const clean = dtsText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
  const funcs = [];
  const consts = [];
  const classes = [];
  const seenNames = new Set();

  // Functions: export [declare] function name<...>(params): ret;
  const fnRe = /(?:^|\n)\s*(?:export\s+)?(?:declare\s+)?function\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*(?:<[^>]*>)?\s*\(([^)]*)\)\s*:\s*([^;\n]+)\s*;/g;
  let m;
  while ((m = fnRe.exec(clean))) {
    const jsName = m[1];
    if (seenNames.has(jsName)) continue;
    seenNames.add(jsName);
    const parsedParams = parseTsParams(m[2]);
    const retPas = tsTypeToPascal(m[3]);
    funcs.push({ jsName, ...parsedParams, retPas });
  }

  // Constants / function-typed exports: export declare const foo: ...;
  const constRe = /(?:^|\n)\s*(?:export\s+)?declare\s+const\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*:\s*([^;\n]+)\s*;/g;
  while ((m = constRe.exec(clean))) {
    const jsName = m[1];
    if (seenNames.has(jsName)) continue;
    seenNames.add(jsName);
    consts.push({ jsName, pasType: tsTypeToPascal(m[2]) });
  }

  // Exported classes: export declare class Foo
  const clsRe = /(?:^|\n)\s*(?:export\s+)?(?:declare\s+)?class\s+([A-Za-z_$][A-Za-z0-9_$]*)/g;
  while ((m = clsRe.exec(clean))) {
    classes.push({ jsName: m[1] });
  }

  // Detect default export style (e.g. dayjs(date?): Dayjs; export = dayjs;)
  const hasExportEquals = /export\s*=\s*([A-Za-z_$][A-Za-z0-9_$]*)/m.test(clean);
  const hasDefaultExport = /export\s+default\s+/m.test(clean);

  return { funcs, consts, classes, hasExportEquals, hasDefaultExport };
}

function generatePascalBindingUnit(pkgInfo) {
  const unitName = pkgInfo.bindingUnit;
  const pkgName = pkgInfo.name;
  const escPkg = escapePasStr(pkgName);
  const decls = pkgInfo.dtsPath
    ? parseDtsDeclarations(fs.readFileSync(pkgInfo.dtsPath, 'utf8'))
    : { funcs: [], consts: [], classes: [], hasExportEquals: false, hasDefaultExport: false };

  const usedPasNames = new Set(['modulehandle', 'callfn', 'getprop']);
  const uniquePasName = (base) => {
    let cand = toPascalSafeName(base);
    if (!usedPasNames.has(cand.toLowerCase())) {
      usedPasNames.add(cand.toLowerCase());
      return cand;
    }
    let idx = 2;
    while (usedPasNames.has((cand + '_' + idx).toLowerCase())) idx++;
    cand = cand + '_' + idx;
    usedPasNames.add(cand.toLowerCase());
    return cand;
  };

  const intfLines = [];
  const implLines = [];

  for (const fn of decls.funcs) {
    const pasFn = uniquePasName(fn.jsName);
    // Emit clean overload or defaulted optional parameters when possible
    const paramDecls = fn.params
      .map((p) => {
        if (p.isOpt) {
          const defVal =
            p.pasType === 'Double'
              ? '0'
              : p.pasType === 'string'
                ? "''"
                : p.pasType === 'Boolean'
                  ? 'False'
                  : 'nil';
          return `${p.name}: ${p.pasType} = ${defVal}`;
        }
        return `${p.name}: ${p.pasType}`;
      })
      .join('; ');

    // Also keep any required params before optional; if optional appears before required in TS, drop defaults cleanly
    let seenOpt = false;
    let optValid = true;
    for (const p of fn.params) {
      if (p.isOpt) seenOpt = true;
      else if (seenOpt) optValid = false;
    }
    const cleanParamDecls = optValid
      ? paramDecls
      : fn.params.map((p) => `${p.name}: ${p.pasType}`).join('; ');
    const implParamDecls = fn.params.map((p) => `${p.name}: ${p.pasType}`).join('; ');

    const sigArgs = cleanParamDecls ? `(${cleanParamDecls})` : '';
    const implSigArgs = implParamDecls ? `(${implParamDecls})` : '';
    const jsArgList = fn.params.map((p) => p.name).join(', ');

    if (fn.retPas === 'void') {
      intfLines.push(`procedure ${pasFn}${sigArgs};`);
      implLines.push(
        `procedure ${pasFn}${implSigArgs};`,
        'var',
        '  m: JSValue;',
        'begin',
        '  m := ModuleHandle;',
        '  asm',
        `    var target = (m && typeof m['${fn.jsName}'] === 'function') ? m['${fn.jsName}'] : (m && m.default && typeof m.default['${fn.jsName}'] === 'function' ? m.default['${fn.jsName}'] : null);`,
        `    if (!target) throw new Error("[BlaiseVue npm] Export '${fn.jsName}' not found in '${escPkg}'");`,
        `    target(${jsArgList});`,
        '  end;',
        'end;',
        ''
      );
    } else {
      intfLines.push(`function ${pasFn}${sigArgs}: ${fn.retPas};`);
      implLines.push(
        `function ${pasFn}${implSigArgs}: ${fn.retPas};`,
        'var',
        '  m: JSValue;',
        '  res: JSValue;',
        'begin',
        '  m := ModuleHandle;',
        '  asm',
        `    var target = (m && typeof m['${fn.jsName}'] === 'function') ? m['${fn.jsName}'] : (m && m.default && typeof m.default['${fn.jsName}'] === 'function' ? m.default['${fn.jsName}'] : null);`,
        `    if (!target) throw new Error("[BlaiseVue npm] Export '${fn.jsName}' not found in '${escPkg}'");`,
        `    res = target(${jsArgList});`,
        '  end;',
        `  Result := ${fn.retPas}(res);`,
        'end;',
        ''
      );
    }
  }

  for (const c of decls.consts) {
    const pasConst = uniquePasName('Get_' + c.jsName);
    const retT = c.pasType === 'void' ? 'JSValue' : c.pasType;
    intfLines.push(`function ${pasConst}: ${retT};`);
    implLines.push(
      `function ${pasConst}: ${retT};`,
      'begin',
      `  Result := ${retT}(GetProp('${escapePasStr(c.jsName)}'));`,
      'end;',
      ''
    );
  }

  const lines = [
    `unit ${unitName};`,
    '',
    '{ Auto-generated by BlaiseVue npm Engine from package: ' + pkgName + ' }',
    '{$mode objfpc}{$H+}',
    '',
    'interface',
    '',
    'uses',
    '  JS;',
    '',
    `function ModuleHandle: JSValue;`,
    `function GetProp(const PropName: string): JSValue;`,
    `function CallFn(const FnName: string): JSValue; overload;`,
    `function CallFn(const FnName: string; Arg1: JSValue): JSValue; overload;`,
    `function CallFn(const FnName: string; Arg1, Arg2: JSValue): JSValue; overload;`,
    `function CallFn(const FnName: string; Arg1, Arg2, Arg3: JSValue): JSValue; overload;`,
    `function CallDefault(Arg1: JSValue = nil): JSValue;`,
    ...intfLines,
    '',
    'implementation',
    '',
    'function ModuleHandle: JSValue;',
    'var',
    '  res: JSValue;',
    'begin',
    '  asm',
    '    var g = (typeof window !== "undefined") ? window : globalThis;',
    '    var reg = g.__BV_NPM__ || {};',
    `    var mod = reg['${escPkg}'];`,
    '    if (!mod && typeof require === "function") {',
    '      try {',
    `        mod = require('${escPkg}');`,
    '        g.__BV_NPM__ = reg;',
    `        g.__BV_NPM__['${escPkg}'] = mod;`,
    '      } catch (e) {}',
    '    }',
    '    res = mod || null;',
    '  end;',
    '  Result := res;',
    'end;',
    '',
    'function GetProp(const PropName: string): JSValue;',
    'var',
    '  m, res: JSValue;',
    'begin',
    '  m := ModuleHandle;',
    '  asm',
    '    var raw = m;',
    '    res = (raw && raw[PropName] !== undefined) ? raw[PropName] : ((raw && raw.default) ? raw.default[PropName] : undefined);',
    '  end;',
    '  Result := res;',
    'end;',
    '',
    'function InvokeResolved(const FnName: string; const ArgsArr: array of JSValue): JSValue;',
    'var',
    '  m, res: JSValue;',
    'begin',
    '  m := ModuleHandle;',
    '  asm',
    '    var fn = (m && typeof m[FnName] === "function") ? m[FnName] : ((m && m.default && typeof m.default[FnName] === "function") ? m.default[FnName] : null);',
    `    if (!fn) throw new Error("[BlaiseVue npm] Export '" + FnName + "' not found in '${escPkg}'");`,
    '    res = fn.apply(m, ArgsArr);',
    '  end;',
    '  Result := res;',
    'end;',
    '',
    'function CallFn(const FnName: string): JSValue;',
    'begin',
    '  Result := InvokeResolved(FnName, []);',
    'end;',
    '',
    'function CallFn(const FnName: string; Arg1: JSValue): JSValue;',
    'begin',
    '  Result := InvokeResolved(FnName, [Arg1]);',
    'end;',
    '',
    'function CallFn(const FnName: string; Arg1, Arg2: JSValue): JSValue;',
    'begin',
    '  Result := InvokeResolved(FnName, [Arg1, Arg2]);',
    'end;',
    '',
    'function CallFn(const FnName: string; Arg1, Arg2, Arg3: JSValue): JSValue;',
    'begin',
    '  Result := InvokeResolved(FnName, [Arg1, Arg2, Arg3]);',
    'end;',
    '',
    'function CallDefault(Arg1: JSValue): JSValue;',
    'var',
    '  m, res: JSValue;',
    'begin',
    '  m := ModuleHandle;',
    '  asm',
    '    var fn = (typeof m === "function") ? m : ((m && typeof m.default === "function") ? m.default : null);',
    `    if (!fn) throw new Error("[BlaiseVue npm] Package '${escPkg}' does not expose a default function");`,
    '    res = (Arg1 === null || Arg1 === undefined) ? fn() : fn(Arg1);',
    '  end;',
    '  Result := res;',
    'end;',
    '',
    ...implLines,
    'end.',
    ''
  ];

  return { unitName, pasSource: lines.join('\n'), decls };
}

function cmdSync(projectDir, flags) {
  const projPkg = readJsonSafe(path.join(projectDir, 'package.json')) || {};
  const nmRoot = path.join(projectDir, 'node_modules');
  const bvNpmMeta = (projPkg.blaisevue && projPkg.blaisevue.npm) || {};
  const deps = Object.assign({}, projPkg.dependencies || {});
  const explicitNames = new Set([...Object.keys(deps), ...Object.keys(bvNpmMeta)]);

  // Also detect any hybrid BlaiseVue packages already linked/installed in node_modules/
  if (fs.existsSync(nmRoot)) {
    const entries = fs.readdirSync(nmRoot, { withFileTypes: true });
    for (const ent of entries) {
      if (!ent.isDirectory() && !ent.isSymbolicLink()) continue;
      if (ent.name.startsWith('.')) continue;
      if (ent.name.startsWith('@')) {
        const scopeDir = path.join(nmRoot, ent.name);
        for (const sub of fs.readdirSync(scopeDir, { withFileTypes: true })) {
          const fullName = `${ent.name}/${sub.name}`;
          const subPkg = readJsonSafe(path.join(scopeDir, sub.name, 'package.json'));
          if (subPkg && subPkg.blaisevue) explicitNames.add(fullName);
        }
      } else {
        const subPkg = readJsonSafe(path.join(nmRoot, ent.name, 'package.json'));
        if (subPkg && subPkg.blaisevue) explicitNames.add(ent.name);
      }
    }
  }

  const genNpmDir = path.join(projectDir, 'generated', 'npm');
  const genVendorDir = path.join(genNpmDir, 'vendor');
  fs.mkdirSync(genNpmDir, { recursive: true });

  const manifest = {
    generatedAt: new Date().toISOString(),
    hybridPackages: [],
    vendorAssets: [],
    bindings: []
  };

  const singleTarget = flags.pkg || null;

  for (const pkgName of [...explicitNames].sort()) {
    const meta = typeof bvNpmMeta[pkgName] === 'object' && bvNpmMeta[pkgName] !== null ? bvNpmMeta[pkgName] : {};
    if (bvNpmMeta[pkgName] === false || meta.skip === true) continue;
    if (isSkippedByDefaultPkg(pkgName) && !bvNpmMeta[pkgName]) continue;

    const pkgDir = path.join(nmRoot, ...pkgName.split('/'));
    const pkgJson = readJsonSafe(path.join(pkgDir, 'package.json'));
    if (!pkgJson) continue;

    if (pkgJson.blaisevue) {
      // Hybrid Pascal / DelSafe BlaiseVue package installed via npm
      const bv = pkgJson.blaisevue;
      const defaultSrc = fs.existsSync(path.join(pkgDir, 'src')) ? [path.join(pkgDir, 'src')] : [];
      const rawPas = (bv.paths && Array.isArray(bv.paths.pascal))
        ? bv.paths.pascal.map((p) => resolveSafeInside(pkgDir, p)).filter((p) => p && fs.existsSync(p))
        : defaultSrc;
      const rawDels = (bv.paths && Array.isArray(bv.paths.delsafe))
        ? bv.paths.delsafe.map((p) => resolveSafeInside(pkgDir, p)).filter((p) => p && fs.existsSync(p))
        : (defaultSrc.length && fs.readdirSync(defaultSrc[0]).some((f) => f.endsWith('.dels')) ? defaultSrc : []);
      const bvDir = fs.existsSync(path.join(pkgDir, 'src')) ? path.join(pkgDir, 'src') : pkgDir;
      const cssList = resolveCssFiles(pkgDir, pkgJson, meta);

      manifest.hybridPackages.push({
        name: pkgName,
        version: pkgJson.version || '0.0.0',
        pkgDir,
        bvScanDir: fs.existsSync(path.join(pkgDir, 'src')) ? path.join(pkgDir, 'src') : '',
        pascalPaths: rawPas,
        delsafePaths: rawDels,
        cssFiles: cssList
      });
      continue;
    }

    // Pure JS/TS npm library
    const entryAbs = resolveBrowserEntry(pkgDir, pkgJson, meta);
    const dtsAbs = resolveDtsEntry(pkgDir, pkgJson, entryAbs);
    const cssList = resolveCssFiles(pkgDir, pkgJson, meta);
    const slug = toSafeDirSlug(pkgName);
    const rawMetaBinding = typeof meta.binding === 'string' ? meta.binding.trim() : '';
    const pasUnit = /^[A-Za-z_][A-Za-z0-9_]*$/.test(rawMetaBinding)
      ? rawMetaBinding
      : 'uNpm_' + toPascalIdent(pkgName);

    let format = 'classic';
    let vendorSourceFile = entryAbs || '';
    let vendorBaseDir = pkgDir;
    let entryRel = '';

    if (entryAbs) {
      format = detectJsModuleFormat(entryAbs, pkgJson, meta);
      entryRel = path.relative(pkgDir, entryAbs).replace(/\\/g, '/');
      if (format === 'cjs') {
        // Wrap pure CommonJS entry into a browser ESM shim inside generated/npm/vendor
        const cjsBody = fs.readFileSync(entryAbs, 'utf8');
        const shimPath = path.join(genVendorDir, `${slug}.mjs`);
        const shimSrc =
          `// Auto-wrapped CJS->ESM shim for npm package: ${pkgName}\n` +
          `const __mod = (function() {\n` +
          `  const module = { exports: {} };\n` +
          `  const exports = module.exports;\n` +
          cjsBody + `\n` +
          `  return module.exports;\n` +
          `})();\n` +
          `export default __mod;\n`;
        writeFileEnsuringDir(shimPath, shimSrc);
        format = 'esm';
        vendorSourceFile = shimPath;
        vendorBaseDir = genVendorDir;
        entryRel = `${slug}.mjs`;
      }
    }

    const genResult = generatePascalBindingUnit({
      name: pkgName,
      bindingUnit: pasUnit,
      dtsPath: dtsAbs
    });
    const outPasPath = path.join(genNpmDir, `${pasUnit}.pas`);
    writeFileEnsuringDir(outPasPath, genResult.pasSource);

    if (flags.eject && (!singleTarget || singleTarget === pkgName)) {
      const ejectedPath = path.join(projectDir, 'src', 'bindings', `${pasUnit}.pas`);
      writeFileEnsuringDir(ejectedPath, genResult.pasSource);
    }

    if (entryAbs) {
      const assetItem = {
        pkg: pkgName,
        slug,
        format,
        globalName: typeof meta.global === 'string' ? meta.global : '',
        pkgDir: vendorBaseDir,
        entryFile: vendorSourceFile,
        entryRel,
        cssFiles: cssList
      };
      if (format === 'esm' && vendorBaseDir === pkgDir) {
        assetItem.subpathImports = resolveExportSubpaths(pkgName, pkgDir, pkgJson);
      }
      manifest.vendorAssets.push(assetItem);
    }

    manifest.bindings.push({
      pkg: pkgName,
      unit: pasUnit,
      pasPath: outPasPath,
      dtsPath: dtsAbs || '',
      exportsCount: genResult.decls.funcs.length + genResult.decls.consts.length
    });
  }

  const manifestPath = path.join(projectDir, '.blaisevue', 'npm-manifest.json');
  writeFileEnsuringDir(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  console.log(JSON.stringify({
    ok: true,
    hybridCount: manifest.hybridPackages.length,
    vendorCount: manifest.vendorAssets.length,
    bindingsCount: manifest.bindings.length,
    manifestPath,
    bindings: manifest.bindings
  }));
}

// ---------- Direction B: Pascal / DelSafe -> npm (build) ----------

function stripPasComments(src) {
  return src
    .replace(/\{[^$][\s\S]*?\}/g, ' ')
    .replace(/\(\*[\s\S]*?\*\)/g, ' ')
    .replace(/\/\/[^\n]*/g, ' ');
}

function mapPascalTypeToTs(rawType) {
  const t = String(rawType || '').trim();
  const low = t.toLowerCase();
  if (low === 'integer' || low === 'int32' || low === 'int64' || low === 'longint' ||
      low === 'cardinal' || low === 'smallint' || low === 'byte' || low === 'word' ||
      low === 'double' || low === 'float64' || low === 'single' || low === 'float32' ||
      low === 'extended' || low === 'currency' || low === 'real' || low === 'nativeint') {
    return 'number';
  }
  if (low === 'string' || low === 'ansistring' || low === 'widestring' || low === 'unicodestring' || low === 'char') {
    return 'string';
  }
  if (low === 'boolean' || low === 'bool') return 'boolean';
  if (low === 'tjsarray' || low.startsWith('array of ')) {
    if (low.startsWith('array of ')) {
      const inner = mapPascalTypeToTs(t.slice(9));
      return `${inner}[]`;
    }
    return 'unknown[]';
  }
  if (low === 'tjspromise') return 'Promise<unknown>';
  if (low === 'tjsobject' || low === 'jsvalue' || low === 'pointer') return 'any';
  return t || 'any';
}

function parsePascalParams(rawParamList) {
  if (!rawParamList || !rawParamList.trim()) return [];
  const groups = rawParamList.split(';').map((s) => s.trim()).filter(Boolean);
  const out = [];
  for (const grp of groups) {
    let clean = grp.replace(/^(const|var|out)\s+/i, '').trim();
    const colon = clean.indexOf(':');
    if (colon < 0) continue;
    const names = clean.slice(0, colon).split(',').map((s) => s.trim()).filter(Boolean);
    let typePart = clean.slice(colon + 1).trim();
    const eq = typePart.indexOf('=');
    let optional = false;
    if (eq >= 0) {
      optional = true;
      typePart = typePart.slice(0, eq).trim();
    }
    const tsType = mapPascalTypeToTs(typePart);
    for (const n of names) {
      out.push({ name: n, tsType, optional });
    }
  }
  return out;
}

function parsePascalInterface(pasSource, fallbackUnitName) {
  const clean = stripPasComments(pasSource);
  const unitMatch = clean.match(/\bunit\s+([A-Za-z_][A-Za-z0-9_]*)\s*;/i);
  const unitName = unitMatch ? unitMatch[1] : fallbackUnitName;

  const intfMatch = clean.match(/\binterface\b([\s\S]*?)\bimplementation\b/i);
  const intf = intfMatch ? intfMatch[1] : clean;

  const funcs = [];
  const records = [];
  const consts = [];

  // Extract records: TMyRec = record ... end;
  const recRe = /\b([A-Za-z_][A-Za-z0-9_]*)\s*=\s*record\b([\s\S]*?)\bend\s*;/gi;
  let rm;
  while ((rm = recRe.exec(intf))) {
    const recName = rm[1];
    const fields = [];
    for (const line of rm[2].split(';')) {
      const tr = line.trim();
      if (!tr || !tr.includes(':')) continue;
      const c = tr.indexOf(':');
      const fNames = tr.slice(0, c).split(',').map((s) => s.trim()).filter(Boolean);
      const tsT = mapPascalTypeToTs(tr.slice(c + 1).trim());
      for (const fn of fNames) fields.push({ name: fn, tsType: tsT });
    }
    records.push({ name: recName, fields });
  }

  // Extract standalone functions & procedures (ignoring methods inside type ... class ... end;)
  const noTypeBlock = intf.replace(/\btype\b[\s\S]*?(?=\b(?:const|var|function|procedure|uses)\b|$)/gi, '');
  const fnRe = /\b(function|procedure)\s+([A-Za-z_][A-Za-z0-9_]*)\s*(?:\(([^)]*)\))?\s*(?::\s*([A-Za-z_][A-Za-z0-9_<>\[\] ]*))?\s*;/gi;
  let fm;
  const seen = new Set();
  while ((fm = fnRe.exec(noTypeBlock))) {
    const kind = fm[1].toLowerCase();
    const name = fm[2];
    if (seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    const params = parsePascalParams(fm[3] || '');
    const retTs = kind === 'procedure' ? 'void' : mapPascalTypeToTs(fm[4] || 'any');
    funcs.push({ kind, name, params, retTs });
  }

  // Extract simple typed/untyped constants
  const constSecMatch = intf.match(/\bconst\b([\s\S]*?)(?=\b(?:type|var|function|procedure)\b|$)/i);
  if (constSecMatch) {
    for (const line of constSecMatch[1].split(';')) {
      const tr = line.trim();
      const cm = tr.match(/^([A-Za-z_][A-Za-z0-9_]*)(?:\s*:\s*([A-Za-z_][A-Za-z0-9_]*))?\s*=\s*(.+)$/);
      if (cm) {
        let tsT = cm[2] ? mapPascalTypeToTs(cm[2]) : 'unknown';
        const valRaw = cm[3].trim();
        if (!cm[2]) {
          if (/^'.*'$/.test(valRaw)) tsT = 'string';
          else if (/^(true|false)$/i.test(valRaw)) tsT = 'boolean';
          else if (/^-?\d+(\.\d+)?$/.test(valRaw)) tsT = 'number';
        }
        consts.push({ name: cm[1], tsType: tsT });
      }
    }
  }

  return { unitName, funcs, records, consts };
}

function cmdBuildNpm(projectDir, flags) {
  const pkgPath = path.join(projectDir, 'package.json');
  const pkgJson = readJsonSafe(pkgPath);
  if (!pkgJson) {
    console.error('[bv npm build] ERROR: package.json not found in', projectDir);
    process.exit(1);
  }
  const srcDir = path.join(projectDir, 'src');
  if (!fs.existsSync(srcDir)) {
    console.error('[bv npm build] ERROR: src/ directory not found in', projectDir);
    process.exit(1);
  }

  const sdkDir = flags.sdk || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const pas2jsExe = flags.pas2js;
  const rtlPath = flags.rtl;
  const pas2jsLibPath = flags['pas2js-lib'];
  const delsafecExe = flags.delsafec || '';

  if (!pas2jsExe || !fs.existsSync(pas2jsExe)) {
    console.error('[bv npm build] ERROR: pas2js compiler path is required.');
    process.exit(1);
  }
  if (!rtlPath || !fs.existsSync(rtlPath)) {
    console.error('[bv npm build] ERROR: rtl.js path is required.');
    process.exit(1);
  }

  const distDir = path.join(projectDir, 'dist');
  const genDir = path.join(projectDir, 'generated');
  const delsOutDir = path.join(projectDir, '.blaisevue', 'npm-build', 'dels');
  fs.mkdirSync(distDir, { recursive: true });
  fs.mkdirSync(genDir, { recursive: true });

  // 1. Collect source .pas and .dels files in src/
  const srcEntries = fs.readdirSync(srcDir, { withFileTypes: true }).filter((e) => e.isFile());
  const pasFiles = srcEntries
    .filter((e) => e.name.toLowerCase().endsWith('.pas'))
    .map((e) => path.join(srcDir, e.name));
  const delsFiles = srcEntries
    .filter((e) => e.name.toLowerCase().endsWith('.dels') && !e.name.toLowerCase().endsWith('.test.dels'))
    .map((e) => path.join(srcDir, e.name));

  const extraFuDirs = [srcDir, path.join(sdkDir, 'core')];
  if (pas2jsLibPath && fs.existsSync(pas2jsLibPath)) extraFuDirs.push(pas2jsLibPath);

  if (delsFiles.length > 0) {
    if (!delsafecExe || !fs.existsSync(delsafecExe)) {
      console.error('[bv npm build] ERROR: Found .dels module(s) in src/, but "delsafec" compiler was not found.');
      process.exit(1);
    }
    fs.mkdirSync(delsOutDir, { recursive: true });
    extraFuDirs.push(delsOutDir);
    for (const df of delsFiles) {
      execFileSync(
        delsafecExe,
        ['emit', 'pascal', df, '--unit', '--shared-runtime', `--out-dir=${delsOutDir}`],
        { cwd: projectDir, stdio: 'pipe', encoding: 'utf8' }
      );
      const emittedPas = path.join(delsOutDir, path.basename(df, '.dels') + '.pas');
      if (fs.existsSync(emittedPas)) pasFiles.push(emittedPas);
    }
  }

  if (pasFiles.length === 0) {
    console.error('[bv npm build] ERROR: No .pas or .dels library units found in src/ to export.');
    process.exit(1);
  }

  // 2. Parse interfaces & build merged export table
  const parsedUnits = pasFiles.map((pf) =>
    parsePascalInterface(fs.readFileSync(pf, 'utf8'), path.basename(pf, '.pas'))
  );

  const exportEntries = [];
  const dtsLines = [
    `// Type definitions for ${pkgJson.name || 'blaisevue-package'} ${pkgJson.version || '1.0.0'}`,
    '// Auto-generated from Object Pascal / DelSafe interfaces by BlaiseVue npm Engine',
    ''
  ];

  const seenExportNames = new Set();
  for (const u of parsedUnits) {
    for (const r of u.records) {
      if (seenExportNames.has(r.name)) continue;
      seenExportNames.add(r.name);
      dtsLines.push(`export interface ${r.name} {`);
      for (const f of r.fields) {
        dtsLines.push(`  ${f.name}: ${f.tsType};`);
      }
      dtsLines.push('}', '');
    }
    for (const c of u.consts) {
      if (seenExportNames.has(c.name)) continue;
      seenExportNames.add(c.name);
      if (JS_RESERVED_EXPORTS.has(c.name)) {
        const aliasId = `_bv_dts_${c.name}`;
        dtsLines.push(`declare const ${aliasId}: ${c.tsType};`, `export { ${aliasId} as ${c.name} };`);
      } else {
        dtsLines.push(`export declare const ${c.name}: ${c.tsType};`);
      }
      exportEntries.push({ unit: u.unitName, name: c.name, kind: 'const' });
    }
    for (const fn of u.funcs) {
      if (seenExportNames.has(fn.name)) continue;
      seenExportNames.add(fn.name);
      const pList = fn.params
        .map((p) => `${p.name}${p.optional ? '?' : ''}: ${p.tsType}`)
        .join(', ');
      if (JS_RESERVED_EXPORTS.has(fn.name)) {
        const aliasId = `_bv_dts_${fn.name}`;
        dtsLines.push(`declare function ${aliasId}(${pList}): ${fn.retTs};`, `export { ${aliasId} as ${fn.name} };`);
      } else {
        dtsLines.push(`export declare function ${fn.name}(${pList}): ${fn.retTs};`);
      }
      exportEntries.push({ unit: u.unitName, name: fn.name, kind: fn.kind });
    }
  }

  const defaultExportType = `{ ${exportEntries.map((e) => `${e.name}: typeof ${e.name}`).join('; ')} }`;
  dtsLines.push('', `declare const _default: ${exportEntries.length ? defaultExportType : 'Record<string, unknown>'};`, 'export default _default;', '');

  const dtsOutPath = path.join(distDir, 'index.d.ts');
  writeFileEnsuringDir(dtsOutPath, dtsLines.join('\n'));

  // 3. Emit generated/npm_entry.pas tying all public exports together so Pas2JS preserves them
  const usesList = ['JS', ...parsedUnits.map((u) => u.unitName)].join(', ');
  const assignLines = exportEntries.map((e) => {
    if (e.kind === 'const') {
      return `  exp['${e.name}'] := JSValue(${e.unit}.${e.name});`;
    }
    return `  exp['${e.name}'] := @${e.unit}.${e.name};`;
  });

  const npmEntryPas = [
    'program bv_npm_entry;',
    '{$mode objfpc}{$H+}',
    '',
    'uses',
    `  ${usesList};`,
    '',
    'procedure SetNpmExports(const E: TJSObject);',
    'begin',
    '  asm',
    '    if (typeof pas !== "undefined") pas.__BV_NPM_EXPORTS__ = E;',
    '  end;',
    'end;',
    '',
    'procedure RegisterExports;',
    'var',
    '  exp: TJSObject;',
    'begin',
    '  exp := TJSObject.new;',
    ...assignLines,
    '  SetNpmExports(exp);',
    'end;',
    '',
    'begin',
    '  RegisterExports;',
    'end.',
    ''
  ].join('\n');

  const npmEntryPath = path.join(genDir, 'npm_entry.pas');
  writeFileEnsuringDir(npmEntryPath, npmEntryPas);

  // 4. Compile with Pas2JS
  const rawJsOut = path.join(distDir, '_npm_raw.js');
  if (fs.existsSync(rawJsOut)) fs.unlinkSync(rawJsOut);
  if (fs.existsSync(rawJsOut + '.map')) fs.unlinkSync(rawJsOut + '.map');

  const distRoot = path.parse(path.resolve(distDir)).root.toLowerCase();
  const canEmitSourceMap = [npmEntryPath, ...extraFuDirs].every(
    (p) => path.parse(path.resolve(p)).root.toLowerCase() === distRoot
  );
  const pasArgs = [
    '-MObjFPC',
    '-Sc',
    '-Jc',
    ...(canEmitSourceMap ? ['-Jm'] : []),
    '-Tbrowser',
    '-OoRemoveNotUsedDeclarations-',
    ...extraFuDirs.map((d) => `-Fu${d}`),
    npmEntryPath,
    `-o${rawJsOut}`
  ];

  execFileSync(pas2jsExe, pasArgs, { cwd: projectDir, stdio: 'inherit' });
  if (!fs.existsSync(rawJsOut)) {
    console.error('[bv npm build] ERROR: pas2js did not emit', rawJsOut);
    process.exit(1);
  }

  let rtlBody = fs.readFileSync(rtlPath, 'utf8');
  // Convert top-level `var pas = ...;` / `var rtl = ...;` inside rtl.js to closure-local assignments
  rtlBody = rtlBody
    .replace(/^\s*var\s+pas\s*=/m, '  pas =')
    .replace(/^\s*var\s+rtl\s*=/m, '  rtl =');

  const rawBody = fs.readFileSync(rawJsOut, 'utf8').replace(/^\/\/# sourceMappingURL=.*$/gm, '');
  const factoryHeader =
    `function __createBlaiseVueNpmPackage() {\n` +
    `  var pas = { $libimports: {} }, rtl;\n` +
    rtlBody + '\n' +
    rawBody + '\n' +
    `  rtl.run("program");\n` +
    `  return (pas && pas.__BV_NPM_EXPORTS__) ? pas.__BV_NPM_EXPORTS__ : {};\n` +
    `}\n` +
    `const __bvPkgExports = __createBlaiseVueNpmPackage();\n`;

  const namedExportDecls = exportEntries
    .map((e) => {
      if (JS_RESERVED_EXPORTS.has(e.name)) {
        const localAlias = `_bv_exp_${e.name}`;
        return `const ${localAlias} = __bvPkgExports["${e.name}"];\nexport { ${localAlias} as ${e.name} };`;
      }
      return `export const ${e.name} = __bvPkgExports["${e.name}"];`;
    })
    .join('\n');

  const mjsContent =
    `/* Built by BlaiseVue (Pascal/DelSafe -> npm ESM, isolated RTL) */\n` +
    factoryHeader +
    `export default __bvPkgExports;\n` +
    (namedExportDecls ? namedExportDecls + '\n' : '');

  const cjsContent =
    `/* Built by BlaiseVue (Pascal/DelSafe -> npm CommonJS, isolated RTL) */\n` +
    `'use strict';\n` +
    factoryHeader +
    `module.exports = Object.assign({}, __bvPkgExports, { default: __bvPkgExports });\n`;

  writeFileEnsuringDir(path.join(distDir, 'index.mjs'), mjsContent);
  writeFileEnsuringDir(path.join(distDir, 'index.cjs'), cjsContent);

  if (fs.existsSync(rawJsOut + '.map')) {
    fs.renameSync(rawJsOut + '.map', path.join(distDir, 'index.js.map'));
  }
  fs.unlinkSync(rawJsOut);

  // 5. Update package.json dual-ecosystem fields cleanly while preserving blaisevue metadata
  pkgJson.main = './dist/index.cjs';
  pkgJson.module = './dist/index.mjs';
  pkgJson.types = './dist/index.d.ts';
  pkgJson.exports = {
    '.': {
      types: './dist/index.d.ts',
      import: './dist/index.mjs',
      require: './dist/index.cjs'
    }
  };
  if (!Array.isArray(pkgJson.files)) {
    pkgJson.files = ['dist/', 'src/', 'styles/', 'README.md', 'LICENSE', 'CHANGELOG.md'];
  }
  if (!pkgJson.scripts) pkgJson.scripts = {};
  pkgJson.scripts.build = 'bv npm build';
  pkgJson.scripts.prepublishOnly = 'bv npm build && bv test';

  const existingLanguages = [];
  if (pasEntriesIncludeExt(srcDir, '.pas')) existingLanguages.push('pascal');
  if (delsFiles.length > 0) existingLanguages.push('delsafe');
  pkgJson.blaisevue = Object.assign({}, pkgJson.blaisevue || {}, {
    type: (pkgJson.blaisevue && pkgJson.blaisevue.type) || 'library',
    languages: existingLanguages.length ? existingLanguages : ['pascal'],
    paths: Object.assign(
      {},
      (pkgJson.blaisevue && pkgJson.blaisevue.paths) || {},
      {
        pascal: ['src'],
        ...(delsFiles.length > 0 ? { delsafe: ['src'] } : {})
      }
    )
  });

  writeFileEnsuringDir(pkgPath, JSON.stringify(pkgJson, null, 2) + '\n');

  console.log(JSON.stringify({
    ok: true,
    name: pkgJson.name,
    version: pkgJson.version,
    exports: exportEntries.map((e) => e.name),
    files: ['dist/index.mjs', 'dist/index.cjs', 'dist/index.d.ts']
  }));
}

function pasEntriesIncludeExt(dir, ext) {
  return fs.readdirSync(dir).some((f) => f.toLowerCase().endsWith(ext));
}

const { cmd, flags } = parseCliArgs(process.argv);
const projectDir = path.resolve(flags.project || process.cwd());

if (cmd === 'sync' || cmd === 'dts') {
  cmdSync(projectDir, flags);
} else if (cmd === 'build') {
  cmdBuildNpm(projectDir, flags);
} else {
  console.error(`Unknown bv-npm command: ${cmd}`);
  process.exit(1);
}

'use strict';

const {
  HTML_VOID_TAGS,
  isHtmlTagNameChar,
  createHtmlTemplateState,
  scanHtmlTemplateLine
} = require('./bvFormatter');

/**
 * Pure parser producing hierarchical DocumentSymbol objects for BlaiseVue (.bv)
 * Single File Components (<template>, <script>, <style>).
 */

const SECTION_META = {
  props: { name: 'props', kind: 'namespace', detail: 'props', mode: 'props' },
  data: { name: 'data', kind: 'namespace', detail: 'reactive state', mode: 'data' },
  computed: { name: 'computed', kind: 'namespace', detail: 'computed', mode: 'routines' },
  watch: { name: 'watch', kind: 'namespace', detail: 'watchers', mode: 'routines' },
  methods: { name: 'methods', kind: 'namespace', detail: 'methods', mode: 'routines' },
  inject: { name: 'inject', kind: 'namespace', detail: 'inject', mode: 'inject' },
  routes: { name: 'routes', kind: 'namespace', detail: 'router', mode: 'routes' },
  type: { name: 'type', kind: 'namespace', detail: 'types', mode: 'type' },
  const: { name: 'const', kind: 'namespace', detail: 'constants', mode: 'const' },
  var: { name: 'var', kind: 'namespace', detail: 'variables', mode: 'var' }
};

const HOOK_META = {
  provide: { name: 'provide', kind: 'method', detail: 'provide' },
  created: { name: 'created', kind: 'event', detail: 'lifecycle hook' },
  mounted: { name: 'mounted', kind: 'event', detail: 'lifecycle hook' },
  updated: { name: 'updated', kind: 'event', detail: 'lifecycle hook' },
  unmounted: { name: 'unmounted', kind: 'event', detail: 'lifecycle hook' },
  beforemount: { name: 'beforeMount', kind: 'event', detail: 'lifecycle hook' },
  beforeunmount: { name: 'beforeUnmount', kind: 'event', detail: 'lifecycle hook' }
};

function createSymbol(name, detail, kind, startLine, selStartChar, selEndChar, endLine) {
  return {
    name,
    detail: detail || '',
    kind,
    _startLine: startLine,
    _endLine: endLine !== undefined ? endLine : startLine,
    _selLine: startLine,
    _selStartChar: Math.max(0, selStartChar),
    _selEndChar: Math.max(Math.max(0, selStartChar) + 1, selEndChar),
    children: []
  };
}

function posLe(a, b) {
  return a.line < b.line || (a.line === b.line && a.character <= b.character);
}

function posMax(a, b) {
  return posLe(a, b) ? b : a;
}

function finalizeSymbol(rawSym, lines) {
  const startLine = Math.max(0, Math.min(lines.length - 1, rawSym._startLine));
  let endLine = Math.max(startLine, Math.min(lines.length - 1, rawSym._endLine));
  const selLine = Math.max(startLine, Math.min(lines.length - 1, rawSym._selLine));
  const selLineLen = (lines[selLine] || '').length;

  const selStartChar = Math.max(0, Math.min(selLineLen, rawSym._selStartChar));
  let selEndChar = Math.max(selStartChar, Math.min(selLineLen, rawSym._selEndChar));
  if (selEndChar === selStartChar && selLineLen > selStartChar) {
    selEndChar = selStartChar + 1;
  }

  const children = (rawSym.children || []).map(ch => finalizeSymbol(ch, lines));

  let startPos = { line: startLine, character: 0 };
  let endPos = { line: endLine, character: (lines[endLine] || '').length };
  const selStart = { line: selLine, character: selStartChar };
  const selEnd = { line: selLine, character: selEndChar };

  if (posLe(selStart, startPos) && (selStart.line !== startPos.line || selStart.character < startPos.character)) {
    startPos = { line: selStart.line, character: 0 };
  }
  endPos = posMax(endPos, selEnd);

  for (const ch of children) {
    if (ch.range.start.line < startPos.line) {
      startPos = { line: ch.range.start.line, character: 0 };
    }
    endPos = posMax(endPos, ch.range.end);
  }

  const out = {
    name: rawSym.name,
    detail: rawSym.detail || '',
    kind: rawSym.kind,
    range: {
      start: startPos,
      end: endPos
    },
    selectionRange: {
      start: selStart,
      end: selEnd
    },
    children
  };
  return out;
}

function findSelectionSpan(lineText, ident, minStartCol) {
  const from = Math.max(0, minStartCol || 0);
  const idx = lineText.indexOf(ident, from);
  if (idx >= 0) {
    return { start: idx, end: idx + ident.length };
  }
  const lowerIdx = lineText.toLowerCase().indexOf(ident.toLowerCase(), from);
  if (lowerIdx >= 0) {
    return { start: lowerIdx, end: lowerIdx + ident.length };
  }
  const trimmedStart = lineText.search(/\S/);
  const s = trimmedStart >= 0 ? trimmedStart : 0;
  return { start: s, end: Math.max(s + 1, lineText.length) };
}

function isIdentChar(ch) {
  return /[A-Za-z0-9_]/.test(ch);
}

/**
 * Lexes one line inside <script>, tracking Pascal comments, strings, and Pas2JS `asm ... end;` blocks.
 * Preserves 1-to-1 column positions by replacing non-code regions with spaces.
 */
function scanScriptLine(line, state) {
  const n = line.length;
  const codeChars = new Array(n).fill(' ');
  const noCommentChars = new Array(n).fill(' ');
  let i = 0;

  while (i < n) {
    const ch = line[i];
    const next = i + 1 < n ? line[i + 1] : '';

    if (state.inAsm) {
      if (state.asmJsBlockComment) {
        if (ch === '*' && next === '/') {
          state.asmJsBlockComment = false;
          i += 2;
        } else {
          i++;
        }
        continue;
      }

      if (state.asmJsString) {
        if (ch === '\\' && i + 1 < n) {
          i += 2;
          continue;
        }
        if (ch === state.asmJsString) {
          state.asmJsString = '';
        }
        i++;
        continue;
      }

      if (ch === '/' && next === '/') {
        break; // JS line comment
      }
      if (ch === '/' && next === '*') {
        state.asmJsBlockComment = true;
        i += 2;
        continue;
      }
      if (ch === "'" || ch === '"' || ch === '`') {
        state.asmJsString = ch;
        i++;
        continue;
      }
      if (ch === '{') {
        state.asmBraceDepth++;
        i++;
        continue;
      }
      if (ch === '}') {
        if (state.asmBraceDepth > 0) state.asmBraceDepth--;
        i++;
        continue;
      }

      // Exit asm block only on standalone `end` keyword at brace depth 0
      if (state.asmBraceDepth === 0 && (i === 0 || !isIdentChar(line[i - 1]))) {
        const sub = line.slice(i, i + 3).toLowerCase();
        if (sub === 'end' && (i + 3 >= n || !isIdentChar(line[i + 3]))) {
          state.inAsm = false;
          i += 3;
          continue;
        }
      }

      i++;
      continue;
    }

    // Pascal multi-line brace comment `{ ... }`
    if (state.inBraceComment) {
      if (ch === '}') {
        state.inBraceComment = false;
      }
      i++;
      continue;
    }

    // Pascal multi-line paren-star comment `(* ... *)`
    if (state.inParenComment) {
      if (ch === '*' && next === ')') {
        state.inParenComment = false;
        i += 2;
      } else {
        i++;
      }
      continue;
    }

    // Pascal string literal `'...'` (double '' escapes)
    if (state.inString) {
      noCommentChars[i] = ch;
      if (ch === "'") {
        if (next === "'") {
          noCommentChars[i + 1] = next;
          i += 2;
          continue;
        }
        state.inString = false;
      }
      i++;
      continue;
    }

    // Comment & string starters outside asm
    if (ch === '/' && next === '/') {
      break; // Pascal line comment
    }
    if (ch === '{') {
      state.inBraceComment = true;
      i++;
      continue;
    }
    if (ch === '(' && next === '*') {
      state.inParenComment = true;
      i += 2;
      continue;
    }
    if (ch === "'") {
      noCommentChars[i] = ch;
      state.inString = true;
      i++;
      continue;
    }

    // Check for `asm` keyword
    if (i === 0 || !isIdentChar(line[i - 1])) {
      if (line.slice(i, i + 3).toLowerCase() === 'asm' && (i + 3 >= n || !isIdentChar(line[i + 3]))) {
        state.inAsm = true;
        state.asmBraceDepth = 0;
        state.asmJsString = '';
        state.asmJsBlockComment = false;
        i += 3;
        continue;
      }
    }

    codeChars[i] = ch;
    noCommentChars[i] = ch;
    i++;
  }

  // Pascal single-quoted strings do not span lines safely without termination
  state.inString = false;
  if (state.inAsm && state.asmJsString && state.asmJsString !== '`') {
    state.asmJsString = '';
  }

  return {
    code: codeChars.join(''),
    noComments: noCommentChars.join('')
  };
}

function updateBlockDepth(codeLine, state) {
  let droppedToZero = false;
  const wordRe = /\b[A-Za-z_][A-Za-z0-9_]*\b/g;
  let m;
  while ((m = wordRe.exec(codeLine)) !== null) {
    const w = m[0].toLowerCase();
    if (
      w === 'begin' ||
      w === 'try' ||
      w === 'case' ||
      w === 'record' ||
      w === 'class' ||
      w === 'interface' ||
      w === 'object'
    ) {
      state.blockDepth++;
    } else if (w === 'end') {
      if (state.blockDepth > 0) {
        state.blockDepth--;
        if (state.blockDepth === 0) {
          droppedToZero = true;
        }
      }
    }
  }
  return droppedToZero;
}

function parseFieldListLine(rawNoComments, lineIdx, kind, targetChildren) {
  const m = rawNoComments.match(/^\s*([A-Za-z_][A-Za-z0-9_]*(?:\s*,\s*[A-Za-z_][A-Za-z0-9_]*)*)\s*:\s*([^=;]+?)(?:\s*=.*)?\s*;?\s*$/);
  if (!m) return false;
  const names = m[1].split(',').map(s => s.trim()).filter(Boolean);
  const typeStr = m[2].trim();
  let searchFrom = 0;
  for (const ident of names) {
    const span = findSelectionSpan(rawNoComments, ident, searchFrom);
    searchFrom = span.end;
    targetChildren.push(createSymbol(ident, typeStr, kind, lineIdx, span.start, span.end, lineIdx));
  }
  return names.length > 0;
}

function parseInjectLine(rawNoComments, lineIdx, targetChildren) {
  const m = rawNoComments.match(/^\s*([A-Za-z_][A-Za-z0-9_]*(?:\s*,\s*[A-Za-z_][A-Za-z0-9_]*)*)(?:\s*:\s*([^=;]+?))?\s*;?\s*$/);
  if (!m) return false;
  const names = m[1].split(',').map(s => s.trim()).filter(Boolean);
  const typeStr = m[2] ? m[2].trim() : 'injected';
  let searchFrom = 0;
  for (const ident of names) {
    const span = findSelectionSpan(rawNoComments, ident, searchFrom);
    searchFrom = span.end;
    targetChildren.push(createSymbol(ident, typeStr, 'field', lineIdx, span.start, span.end, lineIdx));
  }
  return names.length > 0;
}

function parseConstDeclLine(rawNoComments, lineIdx, targetChildren) {
  const m = rawNoComments.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*(?::\s*([^=]+?))?\s*=\s*.+?;?\s*$/);
  if (!m) return false;
  const ident = m[1];
  const typeStr = m[2] ? m[2].trim() : 'const';
  const span = findSelectionSpan(rawNoComments, ident, 0);
  targetChildren.push(createSymbol(ident, typeStr, 'constant', lineIdx, span.start, span.end, lineIdx));
  return true;
}

function parseTypeDeclLine(rawNoComments, lineIdx, targetChildren) {
  const m = rawNoComments.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+?)\s*;?\s*$/);
  if (!m) return false;
  const ident = m[1];
  const rhs = m[2].trim();
  const kind = /\brecord\b/i.test(rhs) ? 'struct' : 'class';
  const span = findSelectionSpan(rawNoComments, ident, 0);
  targetChildren.push(createSymbol(ident, rhs, kind, lineIdx, span.start, span.end, lineIdx));
  return true;
}

function parseRouteLine(rawNoComments, lineIdx, targetChildren) {
  const m = rawNoComments.match(/^\s*(['"])(.+?)\1\s*:\s*(['"])(.+?)\3\s*;?\s*$/);
  if (!m) return false;
  const routePath = m[2];
  const compTag = m[4];
  const span = findSelectionSpan(rawNoComments, routePath, 0);
  targetChildren.push(createSymbol(routePath, compTag, 'key', lineIdx, span.start, span.end, lineIdx));
  return true;
}

function parseRoutineHeader(rawNoComments, lineIdx, currentSectionMode, inWatchOrMethods) {
  const m = rawNoComments.match(/^\s*(procedure|function)\s+([A-Za-z_][A-Za-z0-9_]*)\b(.*)$/i);
  if (!m) return null;

  const kw = m[1].toLowerCase();
  const name = m[2];
  let rest = (m[3] || '').trim();
  if (rest.endsWith(';')) rest = rest.slice(0, -1).trim();

  let params = '';
  let retType = '';

  const parenMatch = rest.match(/^\(([^)]*)\)(.*)$/);
  if (parenMatch) {
    params = parenMatch[1].trim();
    rest = parenMatch[2].trim();
  }

  if (kw === 'function') {
    const retMatch = rest.match(/^:\s*(.+)$/);
    if (retMatch) retType = retMatch[1].trim();
  }

  let detail;
  if (kw === 'procedure') {
    detail = `procedure(${params})`;
  } else {
    detail = retType ? `function(${params}): ${retType}` : `function(${params})`;
  }

  const kind = (kw === 'procedure' && (inWatchOrMethods || currentSectionMode === 'routines')) ? 'method' : 'function';
  const span = findSelectionSpan(rawNoComments, name, rawNoComments.toLowerCase().indexOf(kw) + kw.length);
  const sym = createSymbol(name, detail, kind, lineIdx, span.start, span.end, lineIdx);
  sym._enteredBody = false;
  return sym;
}

function parseScriptLines(lines, startLine, endLine) {
  const scriptSyms = [];
  const state = {
    inBraceComment: false,
    inParenComment: false,
    inString: false,
    inAsm: false,
    asmBraceDepth: 0,
    asmJsString: '',
    asmJsBlockComment: false,
    blockDepth: 0
  };

  let currentSection = null;
  let currentRoutine = null;
  let activeHook = null;
  let localDeclMode = '';

  for (let lineIdx = startLine; lineIdx <= endLine; lineIdx++) {
    const rawLine = lines[lineIdx];
    const startBlockDepth = state.blockDepth;
    const wasInAsm = state.inAsm;

    const { code, noComments } = scanScriptLine(rawLine, state);
    const trimmedCode = code.trim();
    const trimmedNoComments = noComments.trim();

    if (!wasInAsm && startBlockDepth === 0 && trimmedCode !== '') {
      // 1. Check section or hook header (`props:`, `data:`, `computed:`, `methods:`, `created:`, `routes:`, etc.)
      // A section header has nothing after ':' (aside from comments), distinguishing `type:` / `data:` sections from
      // props/fields named `type: string = ...;` or `data: JSValue = ...;`.
      const secMatch = trimmedCode.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*:\s*(.*)$/);
      const secKey = secMatch ? secMatch[1].toLowerCase() : '';
      const secRest = secMatch ? secMatch[2].trim() : '';
      const isEmptyHeader = secMatch && secRest === '';
      const isHookInlineBegin = secMatch && HOOK_META[secKey] && /^begin\b/i.test(secRest);

      if (isEmptyHeader && secKey === 'router') {
        // Optional `router:` wrapper line before `routes:` — ignore safely
        currentRoutine = null;
        activeHook = null;
        localDeclMode = '';
      } else if (isEmptyHeader && SECTION_META[secKey]) {
        const meta = SECTION_META[secKey];
        currentRoutine = null;
        activeHook = null;
        localDeclMode = '';

        const span = findSelectionSpan(rawLine, secMatch[1], 0);
        const secSym = createSymbol(meta.name, meta.detail, meta.kind, lineIdx, span.start, span.end, lineIdx);
        secSym._mode = meta.mode;
        scriptSyms.push(secSym);
        currentSection = secSym;
      } else if ((isEmptyHeader || isHookInlineBegin) && HOOK_META[secKey]) {
        const meta = HOOK_META[secKey];
        currentSection = null;
        currentRoutine = null;
        localDeclMode = '';

        const span = findSelectionSpan(rawLine, secMatch[1], 0);
        const hookSym = createSymbol(meta.name, meta.detail, meta.kind, lineIdx, span.start, span.end, lineIdx);
        hookSym._enteredBody = false;
        scriptSyms.push(hookSym);
        activeHook = hookSym;
      } else {
        // 2. Check routine declaration (`procedure Name...` / `function Name...`)
        const isWatchOrMethods = !!(currentSection && (currentSection.name === 'methods' || currentSection.name === 'watch'));
        const routine = parseRoutineHeader(
          noComments,
          lineIdx,
          currentSection ? currentSection._mode : '',
          isWatchOrMethods
        );

        if (routine) {
          activeHook = null;
          localDeclMode = '';
          if (currentSection) {
            currentSection.children.push(routine);
            currentSection._endLine = lineIdx;
          } else {
            scriptSyms.push(routine);
          }
          currentRoutine = routine;
        } else {
          // 3. Check local `var` / `const` sections inside routine/hook header before `begin`
          const owner = currentRoutine && !currentRoutine._enteredBody
            ? currentRoutine
            : (activeHook && !activeHook._enteredBody ? activeHook : null);

          if (owner) {
            const varHdr = trimmedNoComments.match(/^var\b(?:\s+(.*))?$/i);
            const constHdr = trimmedNoComments.match(/^const\b(?:\s+(.*))?$/i);
            if (varHdr) {
              localDeclMode = 'var';
              if (varHdr[1]) {
                parseFieldListLine(varHdr[1], lineIdx, 'variable', owner.children);
              }
            } else if (constHdr) {
              localDeclMode = 'const';
              if (constHdr[1]) {
                parseConstDeclLine(constHdr[1], lineIdx, owner.children);
              }
            } else if (localDeclMode === 'var') {
              parseFieldListLine(noComments, lineIdx, 'variable', owner.children);
            } else if (localDeclMode === 'const') {
              parseConstDeclLine(noComments, lineIdx, owner.children);
            }
          } else if (currentSection) {
            // 4. Section entries (`props:`, `data:`, `inject:`, `routes:`, `type:`, `const:`, `var:`)
            const mode = currentSection._mode;
            let matched = false;
            if (mode === 'props') {
              matched = parseFieldListLine(noComments, lineIdx, 'property', currentSection.children);
            } else if (mode === 'data') {
              matched = parseFieldListLine(noComments, lineIdx, 'field', currentSection.children);
            } else if (mode === 'inject') {
              matched = parseInjectLine(noComments, lineIdx, currentSection.children);
            } else if (mode === 'routes') {
              matched = parseRouteLine(noComments, lineIdx, currentSection.children);
            } else if (mode === 'type') {
              matched = parseTypeDeclLine(noComments, lineIdx, currentSection.children);
            } else if (mode === 'const') {
              matched = parseConstDeclLine(noComments, lineIdx, currentSection.children);
            } else if (mode === 'var') {
              matched = parseFieldListLine(noComments, lineIdx, 'variable', currentSection.children);
            }
            if (matched) {
              currentSection._endLine = lineIdx;
            }
          }
        }
      }
    }

    // Track Pascal begin/end depth across code portion of this line
    const droppedToZero = updateBlockDepth(code, state);
    const activeOwner = currentRoutine || activeHook;
    if (activeOwner) {
      if (state.blockDepth > 0 || droppedToZero) {
        activeOwner._enteredBody = true;
        localDeclMode = '';
      }
      if (state.blockDepth > 0 || droppedToZero) {
        activeOwner._endLine = lineIdx;
      }
      if (droppedToZero && !state.inAsm) {
        if (currentSection && lineIdx > currentSection._endLine) {
          currentSection._endLine = lineIdx;
        }
        if (currentRoutine === activeOwner) currentRoutine = null;
        if (activeHook === activeOwner) activeHook = null;
        localDeclMode = '';
      }
    }
  }

  return scriptSyms;
}

function buildTemplateElementDescriptor(tagName, attrText) {
  const tagLower = tagName.toLowerCase();
  const idMatch = attrText.match(/\bid\s*=\s*(['"])([^'"]+)\1/i);
  const classMatch = attrText.match(/(?:^|\s)class\s*=\s*(['"])([^'"]+)\1/i);
  let label = tagName;
  if (idMatch && idMatch[2].trim()) {
    label += '#' + idMatch[2].trim();
  }
  if (classMatch && classMatch[2].trim()) {
    const classes = classMatch[2].trim().split(/\s+/).filter(Boolean).slice(0, 2);
    if (classes.length > 0) {
      label += '.' + classes.join('.');
    }
  }
  if (label.length > 64) {
    label = label.slice(0, 61) + '...';
  }

  const keyAttrs = [];
  const attrPatterns = [
    /\b(?:b-for|v-for)\s*=\s*(['"])([^'"]+)\1/i,
    /\b(?:b-if|v-if|b-else-if|v-else-if)\s*=\s*(['"])([^'"]+)\1/i,
    /\b(?:b-model|v-model)\s*=\s*(['"])([^'"]+)\1/i,
    /(?:^|\s)(@click|@submit|b-ref|ref)\s*=\s*(['"])([^'"]+)\2/i
  ];
  for (let p = 0; p < attrPatterns.length && keyAttrs.length < 2; p++) {
    const m = attrText.match(attrPatterns[p]);
    if (m) {
      if (m.length >= 4) {
        keyAttrs.push(`${m[1]}="${m[3]}"`);
      } else {
        const rawKey = m[0].split('=')[0].trim();
        keyAttrs.push(`${rawKey}="${m[2]}"`);
      }
    }
  }
  if ((tagLower === 'slot' || tagLower === 'template') && keyAttrs.length < 2) {
    const nameMatch = attrText.match(/(?:^|\s)(?::?name)\s*=\s*(['"])([^'"]+)\1/i) || attrText.match(/(?:^|\s)(#[A-Za-z0-9_-]+)/);
    if (nameMatch) {
      keyAttrs.push(nameMatch[2] ? `name="${nameMatch[2]}"` : nameMatch[1]);
    }
  }
  if (keyAttrs.length === 0 && /\b(?:b-else|v-else)\b/i.test(attrText)) {
    keyAttrs.push('b-else');
  }

  let detail = keyAttrs.join(' ');
  if (detail.length > 64) {
    detail = detail.slice(0, 61) + '...';
  }

  const kind = tagLower.includes('-') ? 'struct' : 'field';
  return { name: label, detail, kind };
}

/**
 * Builds the nested HTML/component element hierarchy inside <template> ... </template>.
 */
function parseTemplateLines(lines, startLine, endLine) {
  const roots = [];
  const stack = [];
  let inComment = false;
  let curTag = null;

  function attachSym(sym, isSelfClosing) {
    if (stack.length > 0) {
      stack[stack.length - 1].sym.children.push(sym);
    } else {
      roots.push(sym);
    }
    if (!isSelfClosing) {
      stack.push({ sym, tagLower: curTag.tagLower });
    }
  }

  for (let lineIdx = startLine; lineIdx <= endLine; lineIdx++) {
    const line = lines[lineIdx] || '';
    const n = line.length;
    let i = 0;

    if (curTag) {
      curTag.attrParts.push(' ');
    }

    while (i < n) {
      const ch = line[i];
      const next = i + 1 < n ? line[i + 1] : '';

      if (inComment) {
        if (line.slice(i, i + 3) === '-->') {
          inComment = false;
          i += 3;
        } else {
          i++;
        }
        continue;
      }

      if (curTag) {
        if (curTag.quoteChar !== '') {
          curTag.attrParts.push(ch);
          if (ch === curTag.quoteChar) {
            curTag.quoteChar = '';
          }
          i++;
          continue;
        }

        if (ch === '"' || ch === "'") {
          curTag.quoteChar = ch;
          curTag.attrParts.push(ch);
          i++;
          continue;
        }

        if ((ch === '/' && next === '>') || ch === '>') {
          const isSlashClose = (ch === '/' && next === '>');
          const desc = buildTemplateElementDescriptor(curTag.tagName, curTag.attrParts.join(''));
          const sym = createSymbol(
            desc.name,
            desc.detail,
            desc.kind,
            curTag.startLine,
            curTag.selStart,
            curTag.selEnd,
            lineIdx
          );
          const isSelfClosing = isSlashClose || HTML_VOID_TAGS.has(curTag.tagLower);
          attachSym(sym, isSelfClosing);
          curTag = null;
          i += isSlashClose ? 2 : 1;
          continue;
        }

        curTag.attrParts.push(ch);
        i++;
        continue;
      }

      // Outside HTML comments and opening tags
      if (line.slice(i, i + 4) === '<!--') {
        inComment = true;
        i += 4;
        continue;
      }

      if (ch === '{' && next === '{') {
        const closeMustache = line.indexOf('}}', i + 2);
        if (closeMustache !== -1) {
          i = closeMustache + 2;
          continue;
        }
      }

      if (ch === '<' && next === '/' && i + 2 < n && /[A-Za-z]/.test(line[i + 2])) {
        let j = i + 2;
        while (j < n && isHtmlTagNameChar(line[j])) j++;
        const closeTag = line.slice(i + 2, j).toLowerCase();
        for (let k = stack.length - 1; k >= 0; k--) {
          if (stack[k].tagLower === closeTag) {
            while (stack.length > k) {
              const popped = stack.pop();
              popped.sym._endLine = Math.max(popped.sym._endLine, lineIdx);
            }
            break;
          }
        }
        const gtPos = line.indexOf('>', j);
        i = gtPos !== -1 ? gtPos + 1 : j;
        continue;
      }

      if (ch === '<' && i + 1 < n && /[A-Za-z]/.test(line[i + 1])) {
        let j = i + 1;
        while (j < n && isHtmlTagNameChar(line[j])) j++;
        const tagName = line.slice(i + 1, j);
        curTag = {
          tagName,
          tagLower: tagName.toLowerCase(),
          startLine: lineIdx,
          selStart: i + 1,
          selEnd: j,
          attrParts: [],
          quoteChar: ''
        };
        i = j;
        continue;
      }

      i++;
    }
  }

  while (stack.length > 0) {
    const popped = stack.pop();
    popped.sym._endLine = Math.max(popped.sym._endLine, endLine);
  }

  return roots;
}

/**
 * Parses CSS selectors, @-rules, and CSS custom properties (--*) inside <style> ... </style>.
 */
function parseStyleLines(lines, startLine, endLine) {
  const roots = [];
  const stack = [];
  let inComment = false;
  let quoteChar = '';
  let buf = '';
  let tokStartLine = -1;
  let tokStartCol = 0;

  function resetBuf() {
    buf = '';
    tokStartLine = -1;
    tokStartCol = 0;
  }

  function tryEmitCustomProp(rawStmt) {
    if (stack.length === 0 || !stack[stack.length - 1].isRuleBlock) return;
    const stmt = rawStmt.replace(/\s+/g, ' ').trim();
    const m = stmt.match(/^(--[A-Za-z0-9_-]+)\s*:\s*(.+)$/);
    if (!m) return;
    const varName = m[1];
    let val = m[2].trim();
    if (val.length > 60) val = val.slice(0, 57) + '...';
    const sLine = tokStartLine >= 0 ? tokStartLine : startLine;
    const sCol = Math.max(0, tokStartCol);
    const sEnd = Math.min((lines[sLine] || '').length, sCol + varName.length);
    const propSym = createSymbol(varName, val, 'variable', sLine, sCol, Math.max(sCol + 1, sEnd), sLine);
    stack[stack.length - 1].sym.children.push(propSym);
  }

  for (let lineIdx = startLine; lineIdx <= endLine; lineIdx++) {
    const line = lines[lineIdx] || '';
    const n = line.length;
    if (tokStartLine >= 0 && buf.length > 0) {
      buf += ' ';
    }

    let i = 0;
    while (i < n) {
      const ch = line[i];
      const next = i + 1 < n ? line[i + 1] : '';

      if (inComment) {
        if (ch === '*' && next === '/') {
          inComment = false;
          i += 2;
        } else {
          i++;
        }
        continue;
      }

      if (quoteChar !== '') {
        if (tokStartLine < 0) {
          tokStartLine = lineIdx;
          tokStartCol = i;
        }
        buf += ch;
        if (ch === '\\' && i + 1 < n) {
          buf += next;
          i += 2;
          continue;
        }
        if (ch === quoteChar) {
          quoteChar = '';
        }
        i++;
        continue;
      }

      if (ch === '/' && next === '*') {
        inComment = true;
        i += 2;
        continue;
      }

      if (ch === '"' || ch === "'") {
        if (tokStartLine < 0) {
          tokStartLine = lineIdx;
          tokStartCol = i;
        }
        quoteChar = ch;
        buf += ch;
        i++;
        continue;
      }

      if (ch === '{') {
        const prelude = buf.replace(/\s+/g, ' ').trim();
        if (prelude !== '') {
          const sLine = tokStartLine >= 0 ? tokStartLine : lineIdx;
          const sCol = Math.max(0, tokStartCol);
          const sLineLen = (lines[sLine] || '').length;
          const sEnd = Math.min(sLineLen, sCol + Math.max(1, prelude.length));
          const displayName = prelude.length > 80 ? prelude.slice(0, 77) + '...' : prelude;
          const isAtRule = displayName.startsWith('@');
          const kind = isAtRule ? 'namespace' : 'class';
          const detail = isAtRule ? 'at-rule' : '';
          const sym = createSymbol(displayName, detail, kind, sLine, sCol, Math.max(sCol + 1, sEnd), lineIdx);
          if (stack.length > 0) {
            stack[stack.length - 1].sym.children.push(sym);
          } else {
            roots.push(sym);
          }
          stack.push({ sym, isRuleBlock: !isAtRule });
        }
        resetBuf();
        i++;
        continue;
      }

      if (ch === ';') {
        const stmt = buf.replace(/\s+/g, ' ').trim();
        if (stack.length > 0 && stack[stack.length - 1].isRuleBlock) {
          tryEmitCustomProp(buf);
        } else if (stack.length === 0 && /^@(import|charset|namespace)\b/i.test(stmt)) {
          const sLine = tokStartLine >= 0 ? tokStartLine : lineIdx;
          const sCol = Math.max(0, tokStartCol);
          const sLineLen = (lines[sLine] || '').length;
          const sEnd = Math.min(sLineLen, sCol + Math.max(1, stmt.length));
          const displayName = stmt.length > 80 ? stmt.slice(0, 77) + '...' : stmt;
          roots.push(createSymbol(displayName, 'at-rule', 'namespace', sLine, sCol, Math.max(sCol + 1, sEnd), lineIdx));
        }
        resetBuf();
        i++;
        continue;
      }

      if (ch === '}') {
        if (buf.trim() !== '') {
          tryEmitCustomProp(buf);
        }
        resetBuf();
        if (stack.length > 0) {
          const popped = stack.pop();
          popped.sym._endLine = Math.max(popped.sym._endLine, lineIdx);
        }
        i++;
        continue;
      }

      if (tokStartLine < 0 && !/\s/.test(ch)) {
        tokStartLine = lineIdx;
        tokStartCol = i;
      }
      if (tokStartLine >= 0) {
        buf += ch;
      }
      i++;
    }

    if (quoteChar !== '') quoteChar = '';
  }

  while (stack.length > 0) {
    const popped = stack.pop();
    popped.sym._endLine = Math.max(popped.sym._endLine, endLine);
  }

  return roots;
}

/**
 * Parses a BlaiseVue (.bv) component document into hierarchical LSP-compatible symbols.
 * @param {string} content
 * @returns {Array}
 */
function parseBVDocumentSymbols(content) {
  if (!content || typeof content !== 'string') return [];
  const lines = content.split(/\r?\n/);
  const result = [];

  let i = 0;
  while (i < lines.length) {
    const trimmed = lines[i].trim().toLowerCase();

    // <template> block (tracks nested <template> elements accurately across quotes/comments/multi-line tags)
    if (trimmed.startsWith('<template')) {
      const startLine = i;
      const htmlState = createHtmlTemplateState(0);
      let endLine = i;
      scanHtmlTemplateLine(lines[i].trim(), htmlState);

      if (htmlState.templateDepth > 0 || htmlState.inHtmlTag || htmlState.inHtmlComment) {
        i++;
        while (i < lines.length) {
          const lt = lines[i].trim();
          scanHtmlTemplateLine(lt, htmlState);
          if (htmlState.templateDepth <= 0 && !htmlState.inHtmlTag && !htmlState.inHtmlComment) {
            endLine = i;
            break;
          }
          i++;
        }
        if (i >= lines.length) endLine = lines.length - 1;
      }

      const span = findSelectionSpan(lines[startLine], 'template', 0);
      const tmplSym = createSymbol('<template>', 'template', 'namespace', startLine, span.start - 1 >= 0 && lines[startLine][span.start - 1] === '<' ? span.start - 1 : span.start, span.end, endLine);
      if (endLine > startLine + 1) {
        tmplSym.children = parseTemplateLines(lines, startLine + 1, endLine - 1);
      }
      result.push(tmplSym);
      i = endLine + 1;
      continue;
    }

    // <script> block -> emit component sections directly at top level
    if (trimmed.startsWith('<script')) {
      const bodyStart = i + 1;
      let closeLine = lines.length - 1;
      let bodyEnd = lines.length - 1;

      if (trimmed.includes('</script>')) {
        closeLine = i;
        bodyEnd = i - 1;
      } else {
        let j = bodyStart;
        while (j < lines.length) {
          if (lines[j].trim().toLowerCase().startsWith('</script>')) {
            closeLine = j;
            bodyEnd = j - 1;
            break;
          }
          j++;
        }
      }

      if (bodyEnd >= bodyStart) {
        const scriptSyms = parseScriptLines(lines, bodyStart, bodyEnd);
        for (const sym of scriptSyms) {
          result.push(sym);
        }
      }

      i = closeLine + 1;
      continue;
    }

    // <style> block
    if (trimmed.startsWith('<style')) {
      const startLine = i;
      let endLine = lines.length - 1;
      if (trimmed.includes('</style>')) {
        endLine = i;
      } else {
        let j = i + 1;
        while (j < lines.length) {
          if (lines[j].trim().toLowerCase().startsWith('</style>')) {
            endLine = j;
            break;
          }
          j++;
        }
      }

      const span = findSelectionSpan(lines[startLine], 'style', 0);
      const styleSym = createSymbol('<style>', 'style', 'namespace', startLine, span.start - 1 >= 0 && lines[startLine][span.start - 1] === '<' ? span.start - 1 : span.start, span.end, endLine);
      if (endLine > startLine + 1) {
        styleSym.children = parseStyleLines(lines, startLine + 1, endLine - 1);
      }
      result.push(styleSym);
      i = endLine + 1;
      continue;
    }

    i++;
  }

  return result.map(sym => finalizeSymbol(sym, lines));
}

module.exports = {
  parseBVDocumentSymbols
};

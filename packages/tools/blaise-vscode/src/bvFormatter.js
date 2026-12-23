'use strict';

const SCRIPT_SECTION_NAMES = new Set([
  'props', 'data', 'computed', 'watch', 'methods',
  'created', 'mounted', 'updated', 'unmounted', 'beforemount', 'beforeunmount',
  'provide', 'inject', 'router', 'routes', 'type', 'const', 'var'
]);

const HTML_VOID_TAGS = new Set([
  'br', 'hr', 'img', 'input', 'meta', 'link', 'source', 'track', 'wbr',
  'area', 'base', 'col', 'embed', 'param'
]);

function isIdentChar(ch) {
  return /[A-Za-z0-9_]/.test(ch);
}

function isHtmlTagNameChar(ch) {
  return /[A-Za-z0-9_-]/.test(ch);
}

function createHtmlTemplateState(initialDepth) {
  return {
    inHtmlComment: false,
    inHtmlTag: false,
    htmlQuote: '',
    htmlTagIsVoid: false,
    htmlTagIsTemplate: false,
    templateDepth: initialDepth || 0
  };
}

/**
 * Advances HTML <template> lexical state across one trimmed line.
 * Properly ignores quoted attributes (e.g. label="<template>" or "<tr>")
 * and multi-line comments <!-- ... --> or multi-line opening tags <tag ... >.
 */
function scanHtmlTemplateLine(trimmed, state) {
  const n = trimmed.length;
  let i = 0;
  let netTagDelta = 0;

  while (i < n) {
    const ch = trimmed[i];
    const next = i + 1 < n ? trimmed[i + 1] : '';

    if (state.inHtmlComment) {
      if (trimmed.slice(i, i + 3) === '-->') {
        state.inHtmlComment = false;
        i += 3;
      } else {
        i++;
      }
      continue;
    }

    if (state.inHtmlTag) {
      if (state.htmlQuote !== '') {
        if (ch === state.htmlQuote) {
          state.htmlQuote = '';
        }
        i++;
        continue;
      }

      if (ch === '"' || ch === "'") {
        state.htmlQuote = ch;
        i++;
        continue;
      }

      if (ch === '/' && next === '>') {
        state.inHtmlTag = false;
        state.htmlTagIsVoid = false;
        state.htmlTagIsTemplate = false;
        i += 2;
        continue;
      }

      if (ch === '>') {
        if (!state.htmlTagIsVoid) {
          netTagDelta++;
          if (state.htmlTagIsTemplate) {
            state.templateDepth++;
          }
        }
        state.inHtmlTag = false;
        state.htmlTagIsVoid = false;
        state.htmlTagIsTemplate = false;
        i++;
        continue;
      }

      i++;
      continue;
    }

    // Outside HTML comments and opening tags
    if (trimmed.slice(i, i + 4) === '<!--') {
      state.inHtmlComment = true;
      i += 4;
      continue;
    }

    // Skip Mustache interpolations {{ ... }} so `<` / `>` expressions inside text never trigger tag scanning
    if (ch === '{' && next === '{') {
      const closeMustache = trimmed.indexOf('}}', i + 2);
      if (closeMustache !== -1) {
        i = closeMustache + 2;
        continue;
      }
    }

    if (ch === '<' && next === '/') {
      if (i + 2 < n && /[A-Za-z]/.test(trimmed[i + 2])) {
        let j = i + 2;
        while (j < n && isHtmlTagNameChar(trimmed[j])) j++;
        const closeTag = trimmed.slice(i + 2, j).toLowerCase();
        const gtPos = trimmed.indexOf('>', j);
        netTagDelta--;
        if (closeTag === 'template') {
          state.templateDepth--;
        }
        i = gtPos !== -1 ? gtPos + 1 : j;
        continue;
      }
      i += 2;
      continue;
    }

    if (ch === '<' && i + 1 < n && /[A-Za-z]/.test(trimmed[i + 1])) {
      let j = i + 1;
      while (j < n && isHtmlTagNameChar(trimmed[j])) j++;
      const openTag = trimmed.slice(i + 1, j).toLowerCase();
      state.inHtmlTag = true;
      state.htmlQuote = '';
      state.htmlTagIsVoid = HTML_VOID_TAGS.has(openTag);
      state.htmlTagIsTemplate = (openTag === 'template');
      i = j;
      continue;
    }

    i++;
  }

  return { netTagDelta };
}

/**
 * Lexes one Pascal/Pas2JS line inside <script> while tracking comments, strings, and asm blocks.
 * Returns masked Pascal code (non-code replaced by spaces), start/end asm flags, and paren deltas.
 */
function scanScriptFormatLine(rawLine, state) {
  const trimmed = rawLine.trim();
  const n = trimmed.length;
  const codeChars = new Array(n).fill(' ');
  const wasInAsm = state.inAsm;
  const wasInBraceComment = state.inBraceComment;
  const wasInParenComment = state.inParenComment;
  let i = 0;
  let parenDeltaBeforeClosing = 0;
  let netParenDelta = 0;
  let leadingClosingParensCounted = false;
  let exitedAsmHere = false;
  let enteredAsmHere = false;

  while (i < n) {
    const ch = trimmed[i];
    const next = i + 1 < n ? trimmed[i + 1] : '';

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
        break;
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

      if (state.asmBraceDepth === 0 && (i === 0 || !isIdentChar(trimmed[i - 1]))) {
        const sub = trimmed.slice(i, i + 3).toLowerCase();
        if (sub === 'end' && (i + 3 >= n || !isIdentChar(trimmed[i + 3]))) {
          state.inAsm = false;
          exitedAsmHere = true;
          i += 3;
          continue;
        }
      }

      i++;
      continue;
    }

    if (state.inBraceComment) {
      if (ch === '}') {
        state.inBraceComment = false;
      }
      i++;
      continue;
    }

    if (state.inParenComment) {
      if (ch === '*' && next === ')') {
        state.inParenComment = false;
        i += 2;
      } else {
        i++;
      }
      continue;
    }

    if (state.inString) {
      if (ch === "'") {
        if (next === "'") {
          i += 2;
          continue;
        }
        state.inString = false;
      }
      i++;
      continue;
    }

    if (ch === '/' && next === '/') {
      break;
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
      state.inString = true;
      i++;
      continue;
    }

    if (ch === '(') {
      leadingClosingParensCounted = true;
      netParenDelta++;
    } else if (ch === ')') {
      if (!leadingClosingParensCounted) {
        parenDeltaBeforeClosing++;
      }
      netParenDelta--;
    } else if (!/\s/.test(ch)) {
      leadingClosingParensCounted = true;
    }

    if (i === 0 || !isIdentChar(trimmed[i - 1])) {
      if (trimmed.slice(i, i + 3).toLowerCase() === 'asm' && (i + 3 >= n || !isIdentChar(trimmed[i + 3]))) {
        state.inAsm = true;
        state.asmBraceDepth = 0;
        state.asmJsString = '';
        state.asmJsBlockComment = false;
        enteredAsmHere = true;
        i += 3;
        continue;
      }
    }

    codeChars[i] = ch;
    i++;
  }

  state.inString = false;
  if (state.inAsm && state.asmJsString && state.asmJsString !== '`') {
    state.asmJsString = '';
  }

  return {
    trimmed,
    code: codeChars.join('').trim(),
    wasInAsm,
    isStillInAsm: state.inAsm,
    wasInComment: wasInBraceComment || wasInParenComment,
    isStillInComment: state.inBraceComment || state.inParenComment,
    enteredAsmHere,
    exitedAsmHere,
    parenDeltaBeforeClosing,
    netParenDelta
  };
}

/**
 * Formats a BlaiseVue Single File Component (.bv) string cleanly with depth-aware Pascal indentation.
 * @param {string} content
 * @returns {string}
 */
function formatBVContent(content) {
  const inLines = content.split(/\r?\n/);
  const outLines = [];
  let section = 0; // 0=none, 1=template, 2=script, 3=style
  let tmplIndent = 1;
  let htmlState = createHtmlTemplateState(0);
  let styleIndent = 1;
  let lastEmpty = false;

  let scriptState = null;

  function resetScriptState() {
    scriptState = {
      blockDepth: 0,
      parenDepth: 0,
      inLocalDecl: false,
      singleStmtDepth: 0,
      currentSection: '',
      inBraceComment: false,
      inParenComment: false,
      inString: false,
      inAsm: false,
      asmBraceDepth: 0,
      asmJsString: '',
      asmJsBlockComment: false,
      asmBaseIndent: 0,
      asmRawOrigin: null
    };
  }
  resetScriptState();

  for (let i = 0; i < inLines.length; i++) {
    const raw = inLines[i];
    const trimmed = raw.trim();
    const lowTrim = trimmed.toLowerCase();
    const rawLeading = raw.length - raw.replace(/^\s+/, '').length;

    if (trimmed === '') {
      if (!lastEmpty && outLines.length > 0) {
        outLines.push('');
        lastEmpty = true;
      }
      continue;
    }
    lastEmpty = false;

    if (section === 0 && lowTrim.startsWith('<template')) {
      section = 1;
      tmplIndent = 1;
      htmlState = createHtmlTemplateState(0);
      scanHtmlTemplateLine(trimmed, htmlState);
      if (htmlState.templateDepth <= 0 && !htmlState.inHtmlTag && !htmlState.inHtmlComment) {
        section = 0;
      }
      outLines.push(trimmed);
    } else if (section === 1) {
      const startedInHtmlTag = htmlState.inHtmlTag;
      const startedInHtmlComment = htmlState.inHtmlComment;
      const { netTagDelta } = scanHtmlTemplateLine(trimmed, htmlState);

      if (!startedInHtmlTag && !startedInHtmlComment && lowTrim.startsWith('</template>') && htmlState.templateDepth <= 0) {
        section = 0;
        outLines.push('</template>');
        outLines.push('');
        lastEmpty = true;
      } else if (startedInHtmlTag) {
        if (trimmed.startsWith('>') || trimmed.startsWith('/>')) {
          outLines.push('  '.repeat(tmplIndent) + trimmed);
        } else {
          outLines.push('  '.repeat(tmplIndent + 1) + trimmed);
        }
        tmplIndent = Math.max(1, tmplIndent + netTagDelta);
      } else if (!startedInHtmlComment && trimmed.startsWith('</')) {
        if (tmplIndent > 1) tmplIndent--;
        outLines.push('  '.repeat(tmplIndent) + trimmed);
        tmplIndent = Math.max(1, tmplIndent + netTagDelta + 1);
      } else {
        outLines.push('  '.repeat(tmplIndent) + trimmed);
        tmplIndent = Math.max(1, tmplIndent + netTagDelta);
      }
    } else if (section === 0 && lowTrim.startsWith('<script')) {
      section = 2;
      resetScriptState();
      if (lowTrim.includes('</script>')) {
        section = 0;
      }
      outLines.push(trimmed);
    } else if (section === 2 && lowTrim.startsWith('</script>')) {
      section = 0;
      outLines.push('</script>');
      outLines.push('');
      lastEmpty = true;
    } else if (section === 0 && lowTrim.startsWith('<style')) {
      section = 3;
      styleIndent = 1;
      if (lowTrim.includes('</style>')) {
        section = 0;
      }
      outLines.push(trimmed);
    } else if (section === 3 && lowTrim.startsWith('</style>')) {
      section = 0;
      outLines.push('</style>');
    } else {
      switch (section) {
        case 2: { // Script (Depth-aware Object Pascal + Pas2JS asm formatter)
          const info = scanScriptFormatLine(raw, scriptState);

          // 1. Inside an existing `asm ... end;` block
          if (info.wasInAsm) {
            if (info.exitedAsmHere && !info.isStillInAsm && /^end\b/i.test(trimmed)) {
              // Closing `end;` of multi-line asm block aligns with its `asm` opener
              const endSpaces = Math.max(0, scriptState.asmBaseIndent - 2);
              outLines.push(' '.repeat(endSpaces) + trimmed);
              scriptState.asmRawOrigin = null;
            } else {
              if (scriptState.asmRawOrigin === null) {
                scriptState.asmRawOrigin = rawLeading;
              }
              const rel = Math.max(0, rawLeading - scriptState.asmRawOrigin);
              outLines.push(' '.repeat(scriptState.asmBaseIndent + rel) + trimmed);
              if (info.exitedAsmHere && !info.isStillInAsm) {
                scriptState.asmRawOrigin = null;
              }
            }
            break;
          }

          // 2. Multi-line brace or paren comment started on an earlier line
          if (info.wasInComment) {
            const commentLevel = 2 + scriptState.blockDepth + (scriptState.parenDepth > 0 ? 1 : 0);
            if (trimmed === '}' || trimmed === '*)') {
              outLines.push('  '.repeat(commentLevel) + trimmed);
            } else {
              outLines.push('  '.repeat(commentLevel) + trimmed);
            }
            break;
          }

          const code = info.code;
          const lowCode = code.toLowerCase();
          const parenExtra = scriptState.parenDepth > 0 ? 1 : 0;

          // 3. Lines inside `asm ...` started on THIS line (`asm` or `asm this.initChart(); end;`)
          if (info.enteredAsmHere) {
            scriptState.singleStmtDepth = 0;
            const asmLevel = 2 + scriptState.blockDepth + parenExtra;
            outLines.push('  '.repeat(asmLevel) + trimmed);
            if (info.isStillInAsm) {
              scriptState.asmBaseIndent = (asmLevel + 1) * 2;
              scriptState.asmRawOrigin = null;
            }
            break;
          }

          // 4. Pure comment line (`// ...` or single-line `{ ... }` / opening `{`)
          if (code === '') {
            let level;
            if (scriptState.blockDepth === 0 && scriptState.currentSection === '' && !scriptState.inLocalDecl) {
              level = 1;
            } else if (scriptState.inLocalDecl) {
              level = 3;
            } else {
              level = 2 + scriptState.blockDepth + parenExtra + scriptState.singleStmtDepth;
            }
            outLines.push('  '.repeat(level) + trimmed);
            break;
          }

          // 5. Empty section header (`props:`, `data:`, `computed:`, `methods:`, `created:`, `routes:`, etc.)
          const secHdr = code.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*:\s*$/);
          const secKey = secHdr ? secHdr[1].toLowerCase() : '';
          if (scriptState.blockDepth === 0 && scriptState.parenDepth === 0 && secHdr && SCRIPT_SECTION_NAMES.has(secKey)) {
            scriptState.currentSection = secKey;
            scriptState.inLocalDecl = false;
            scriptState.singleStmtDepth = 0;
            outLines.push('  ' + trimmed);
            break;
          }

          // 6. Hook header with inline `begin` (e.g. `created: begin`)
          const hookInline = code.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*:\s*begin\b(.*)$/i);
          if (scriptState.blockDepth === 0 && hookInline && SCRIPT_SECTION_NAMES.has(hookInline[1].toLowerCase())) {
            scriptState.currentSection = hookInline[1].toLowerCase();
            scriptState.inLocalDecl = false;
            scriptState.singleStmtDepth = 0;
            outLines.push('  ' + trimmed);
            if (!/\bend\b/i.test(hookInline[2] || '')) {
              scriptState.blockDepth++;
            }
            break;
          }

          // 7. Leading closing parentheses (`)` or `);`) at start of line
          let preParenDepth = scriptState.parenDepth;
          if (info.parenDeltaBeforeClosing > 0) {
            preParenDepth = Math.max(0, preParenDepth - info.parenDeltaBeforeClosing);
          }
          const nextParenDepth = Math.max(0, scriptState.parenDepth + info.netParenDelta);
          const preParenExtra = preParenDepth > 0 ? 1 : 0;

          // 8. Mid-block keywords (`except`, `finally`)
          if (/^(except|finally)\b/i.test(lowCode)) {
            scriptState.singleStmtDepth = 0;
            const midLevel = 2 + Math.max(0, scriptState.blockDepth - 1) + preParenExtra;
            outLines.push('  '.repeat(midLevel) + trimmed);
            scriptState.parenDepth = nextParenDepth;
            break;
          }

          // 9. Block-closing keywords at line start (`end`, `end;`, `end.`, `end,`, `end)`, `until ...`)
          if (/^(end|until)\b/i.test(lowCode)) {
            scriptState.singleStmtDepth = 0;
            scriptState.inLocalDecl = false;
            if (scriptState.blockDepth > 0) {
              scriptState.blockDepth--;
            }
            const closeLevel = 2 + scriptState.blockDepth + preParenExtra;
            outLines.push('  '.repeat(closeLevel) + trimmed);
            scriptState.parenDepth = nextParenDepth;
            break;
          }

          // 10. Top-level routine / local `var` / local `const` headers at `blockDepth === 0, parenDepth === 0`
          if (scriptState.blockDepth === 0 && preParenDepth === 0) {
            if (/^(procedure|function)\b/i.test(lowCode)) {
              scriptState.inLocalDecl = false;
              scriptState.singleStmtDepth = 0;
              outLines.push('    ' + trimmed);
              scriptState.parenDepth = nextParenDepth;
              break;
            }
            if (/^(var|const)\b/i.test(lowCode)) {
              scriptState.inLocalDecl = true;
              scriptState.singleStmtDepth = 0;
              outLines.push('    ' + trimmed);
              scriptState.parenDepth = nextParenDepth;
              break;
            }
            if (scriptState.inLocalDecl) {
              if (/^begin\b/i.test(lowCode)) {
                scriptState.inLocalDecl = false;
                // Fall through to section 11 to emit `begin` once and update blockDepth
              } else {
                outLines.push('      ' + trimmed);
                scriptState.parenDepth = nextParenDepth;
                break;
              }
            }
          }

          // 11. General Pascal statements & blocks inside bodies or section entries
          const startsWithBlockOpener = /^(begin|try|case|repeat)\b/i.test(lowCode);
          const startsWithElse = /^else\b/i.test(lowCode);

          let stmtExtra = 0;
          if (startsWithBlockOpener || startsWithElse) {
            scriptState.singleStmtDepth = 0;
          } else if (scriptState.singleStmtDepth > 0) {
            stmtExtra = scriptState.singleStmtDepth;
          }

          const emitLevel = 2 + scriptState.blockDepth + preParenExtra + stmtExtra;
          outLines.push('  '.repeat(emitLevel) + trimmed);

          // Update `blockDepth` from tokens on this line
          let openedOnLine = 0;
          let closedOnLine = 0;
          const wordRe = /\b[A-Za-z_][A-Za-z0-9_]*\b/g;
          let wm;
          while ((wm = wordRe.exec(code)) !== null) {
            const w = wm[0].toLowerCase();
            if (w === 'begin' || w === 'try' || w === 'case' || w === 'repeat' || w === 'record') {
              openedOnLine++;
            } else if (w === 'end' || w === 'until') {
              closedOnLine++;
            }
          }
          scriptState.blockDepth = Math.max(0, scriptState.blockDepth + openedOnLine - closedOnLine);
          scriptState.parenDepth = nextParenDepth;

          // Update single-statement lookahead for `then`, `do`, `else` without trailing block opener
          if (/\b(then|do|else)\s*$/i.test(lowCode) && openedOnLine === 0) {
            scriptState.singleStmtDepth = stmtExtra + 1;
          } else {
            scriptState.singleStmtDepth = 0;
          }
          break;
        }
        case 3: { // Style
          if (trimmed.includes('{') && trimmed.includes('}')) {
            outLines.push('  ' + trimmed);
          } else if (trimmed.includes('{')) {
            outLines.push('  ' + trimmed);
            styleIndent = 2;
          } else if (trimmed.startsWith('}')) {
            outLines.push('  }');
            styleIndent = 1;
          } else {
            outLines.push('  '.repeat(styleIndent) + trimmed);
          }
          break;
        }
        default:
          outLines.push(trimmed);
      }
    }
  }

  return outLines.join('\n') + '\n';
}

module.exports = {
  HTML_VOID_TAGS,
  isHtmlTagNameChar,
  formatBVContent,
  createHtmlTemplateState,
  scanHtmlTemplateLine
};

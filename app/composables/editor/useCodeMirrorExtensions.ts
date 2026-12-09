import type { CompletionSource } from '@codemirror/autocomplete';
import type { Diagnostic } from '@codemirror/lint';
import type { Extension } from '@codemirror/state';
import type { Decoration, DecorationSet, EditorView, ViewUpdate } from '@codemirror/view';
import type { CodeMirrorModuleSource } from '~/types/code-editor-runtime';
import { ENFYRA_COMPLETIONS, ENFYRA_METHOD_COMPLETIONS, VUE_COMPLETIONS, VUE_COMPONENT_COMPLETIONS, VUE_SFC_TAG_COMPLETIONS, VUE_TEMPLATE_COMPLETIONS } from '~/utils/editor-completions.constants';

type EnfyraTypeScriptLinterModule = typeof import('~/utils/editor/enfyraTypeScriptLinter');
type CodeMirrorLoadedModules = NonNullable<ReturnType<typeof useCodeMirrorLazy>['codeMirrorModules']['value']>;

let enfyraTypeScriptLinterPromise: Promise<EnfyraTypeScriptLinterModule> | null = null;

function loadEnfyraTypeScriptLinter() {
  enfyraTypeScriptLinterPromise ??= import('~/utils/editor/enfyraTypeScriptLinter');
  return enfyraTypeScriptLinterPromise;
}

const ENFYRA_MACRO_NAMES = 'CACHE|REPOS|HELPERS|STORAGE|LOGS|ERRORS|BODY|ENV|DATA|STATUS|PARAMS|QUERY|USER|REQ|RES|SHARE|API|UPLOADED_FILE|PKGS|SOCKET|DISPATCH|TRANSACTION|FLOW|FLOW_LAST|FLOW_META|FLOW_PAYLOAD';
const TEMPLATE_REGEX = new RegExp(`@(${ENFYRA_MACRO_NAMES})\\b`, 'g');
const TEMPLATE_WITH_BRACKET_REGEX = new RegExp(`@(${ENFYRA_MACRO_NAMES})\\s*\\[(['"])([^'"]*)\\1\\]`, 'g');
const THROW_REGEX = /@THROW\d*/g;
const ALL_AT_REGEX = /@/g;
const TABLE_REGEX = /#([a-zA-Z_][a-zA-Z0-9_]*)\b/g;
const PERCENTAGE_REGEX = /%([a-zA-Z_][a-zA-Z0-9_]*)\b/g;

interface EnfyraDecorationSet {
  template: Decoration;
  throwDec: Decoration;
  table: Decoration;
  percentage: Decoration;
  standaloneAt: Decoration;
}

const decorationCache = new WeakMap<object, EnfyraDecorationSet>();

function getEnfyraDecorations(m: Pick<CodeMirrorLoadedModules, 'Decoration'>): EnfyraDecorationSet {
  let cached = decorationCache.get(m.Decoration as object);
  if (!cached) {
    cached = {
      template: m.Decoration.mark({
        tagName: "span",
        class: "cm-enfyra-template",
        attributes: {
          style: "color: #4EC9B0 !important; font-weight: bold !important; background: transparent !important;"
        }
      }),
      throwDec: m.Decoration.mark({
        tagName: "span",
        class: "cm-enfyra-throw",
        attributes: {
          style: "color: #F48771 !important; font-weight: bold !important; background: transparent !important;"
        }
      }),
      table: m.Decoration.mark({
        tagName: "span",
        class: "cm-enfyra-table",
        attributes: {
          style: "color: #DCDCAA !important; font-weight: bold !important; background: transparent !important;"
        }
      }),
      percentage: m.Decoration.mark({
        tagName: "span",
        class: "cm-enfyra-percentage",
        attributes: {
          style: "color: #C586C0 !important; font-weight: bold !important; background: transparent !important;"
        }
      }),
      standaloneAt: m.Decoration.mark({
        tagName: "span",
        class: "cm-enfyra-standalone-at",
        attributes: {
          style: "color: inherit !important; background: transparent !important; position: relative; z-index: 10;"
        }
      }),
    };
    decorationCache.set(m.Decoration as object, cached);
  }
  return cached;
}

export function computeCommentRanges(text: string, limit = text.length): Array<[number, number]> {
  const ranges: Array<[number, number]> = [];
  const endLimit = Math.min(text.length, limit);
  let i = 0;

  while (i < endLimit) {
    const ch = text[i];

    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch;
      i++;
      while (i < endLimit) {
        if (text[i] === '\\') {
          i += 2;
          continue;
        }
        if (text[i] === quote) {
          i++;
          break;
        }
        i++;
      }
      continue;
    }

    if (ch === '/' && i + 1 < text.length) {
      const next = text[i + 1];
      if (next === '/') {
        const start = i;
        const nl = text.indexOf('\n', i + 2);
        const end = nl === -1 ? text.length : nl;
        ranges.push([start, end]);
        i = end + 1;
        continue;
      }
      if (next === '*') {
        const start = i;
        const closeIdx = text.indexOf('*/', i + 2);
        const end = closeIdx === -1 ? text.length : closeIdx + 2;
        ranges.push([start, end]);
        i = end;
        continue;
      }
    }

    i++;
  }

  return ranges;
}

export function isOffsetInCommentRanges(ranges: ReadonlyArray<[number, number]>, offset: number): boolean {
  let lo = 0;
  let hi = ranges.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    const [start, end] = ranges[mid]!;
    if (offset < start) {
      hi = mid - 1;
    } else if (offset >= end) {
      lo = mid + 1;
    } else {
      return true;
    }
  }
  return false;
}

export function useCodeMirrorExtensions(codeMirrorModules?: CodeMirrorModuleSource) {

  const modules = computed(() => {
    if (!codeMirrorModules) return null
    return isRef(codeMirrorModules) ? codeMirrorModules.value : codeMirrorModules
  })

  const getModules = () => modules.value

  function buildEnfyraDecorations(view: EditorView): DecorationSet | null {
    const m = getModules()
    if (!m) return null
    const builder = new m.RangeSetBuilder<Decoration>()
    const doc = view.state.doc
    const visibleRanges = view.visibleRanges
    if (visibleRanges.length === 0) return builder.finish()

    const maxTo = visibleRanges[visibleRanges.length - 1]!.to
    const prefixText = doc.sliceString(0, maxTo)
    const commentRanges = computeCommentRanges(prefixText, maxTo)
    const {
      template: templateDecoration,
      throwDec: throwDecoration,
      table: tableAccessDecoration,
      percentage: percentageDecoration,
      standaloneAt: standaloneAtDecoration,
    } = getEnfyraDecorations(m)

    const allDecorations: Array<{ from: number; to: number; decoration: Decoration }> = []
    const visitedLines = new Set<number>()

    for (const range of visibleRanges) {
      const startLine = doc.lineAt(range.from).number
      const endLine = doc.lineAt(range.to).number

      for (let i = startLine; i <= endLine; i++) {
        if (visitedLines.has(i)) continue
        visitedLines.add(i)

        const line = doc.line(i)
        const text = line.text
        if (!text.includes('@') && !text.includes('#') && !text.includes('%')) continue

        const matchedRanges: Array<{ from: number; to: number }> = []
        let match: RegExpExecArray | null

        TEMPLATE_WITH_BRACKET_REGEX.lastIndex = 0
        while ((match = TEMPLATE_WITH_BRACKET_REGEX.exec(text)) !== null) {
          const absolutePos = line.from + match.index
          if (!isOffsetInCommentRanges(commentRanges, absolutePos)) {
            const fullMatch = match[0]
            allDecorations.push({ from: absolutePos, to: absolutePos + fullMatch.length, decoration: templateDecoration })
            matchedRanges.push({ from: absolutePos, to: absolutePos + fullMatch.length })
          }
        }

        TEMPLATE_REGEX.lastIndex = 0
        while ((match = TEMPLATE_REGEX.exec(text)) !== null) {
          const absolutePos = line.from + match.index
          if (!isOffsetInCommentRanges(commentRanges, absolutePos)) {
            const isAlreadyMatched = matchedRanges.some(r => absolutePos >= r.from && absolutePos < r.to)
            if (!isAlreadyMatched) {
              allDecorations.push({ from: absolutePos, to: absolutePos + match[0].length, decoration: templateDecoration })
              matchedRanges.push({ from: absolutePos, to: absolutePos + match[0].length })
            }
          }
        }

        THROW_REGEX.lastIndex = 0
        while ((match = THROW_REGEX.exec(text)) !== null) {
          const absolutePos = line.from + match.index
          if (!isOffsetInCommentRanges(commentRanges, absolutePos)) {
            allDecorations.push({ from: absolutePos, to: absolutePos + match[0].length, decoration: throwDecoration })
            matchedRanges.push({ from: absolutePos, to: absolutePos + match[0].length })
          }
        }

        ALL_AT_REGEX.lastIndex = 0
        while ((match = ALL_AT_REGEX.exec(text)) !== null) {
          const absolutePos = line.from + match.index
          if (!isOffsetInCommentRanges(commentRanges, absolutePos)) {
            const isMatched = matchedRanges.some(r => absolutePos >= r.from && absolutePos < r.to)
            if (!isMatched && !text[match.index + 1]) {
              allDecorations.push({ from: absolutePos, to: absolutePos + 1, decoration: standaloneAtDecoration })
            }
          }
        }

        TABLE_REGEX.lastIndex = 0
        while ((match = TABLE_REGEX.exec(text)) !== null) {
          const absolutePos = line.from + match.index
          if (!isOffsetInCommentRanges(commentRanges, absolutePos)) {
            allDecorations.push({ from: absolutePos, to: absolutePos + match[0].length, decoration: tableAccessDecoration })
          }
        }

        PERCENTAGE_REGEX.lastIndex = 0
        while ((match = PERCENTAGE_REGEX.exec(text)) !== null) {
          const absolutePos = line.from + match.index
          if (!isOffsetInCommentRanges(commentRanges, absolutePos)) {
            allDecorations.push({ from: absolutePos, to: absolutePos + match[0].length, decoration: percentageDecoration })
          }
        }
      }
    }

    allDecorations.sort((a, b) => a.from - b.from || a.to - b.to)

    for (const dec of allDecorations) {
      builder.add(dec.from, dec.to, dec.decoration)
    }

    return builder.finish()
  }

  const enfyraSyntaxPlugin = computed(() => {
    const m = getModules()
    if (!m?.ViewPlugin) return null
    const emptyDecorations = m.Decoration.none
    return m.ViewPlugin.fromClass(class {
      decorations: DecorationSet

      constructor(view: EditorView) {
        this.decorations = buildEnfyraDecorations(view) || emptyDecorations
      }

      update(update: ViewUpdate) {
        if (update.docChanged || update.viewportChanged) {
          this.decorations = buildEnfyraDecorations(update.view) || emptyDecorations
        }
      }
    }, {
      decorations: (plugin) => plugin.decorations
    })
  })

  const vueIndentService = computed(() => {
    const m = getModules()
    if (!m) return null
    return m.indentService.of((context, pos) => {
    const doc = context.state.doc;
    
    let checkPos = pos - 1;
    let prevLineText = '';
    while (checkPos > 0) {
      const lineAtPos = doc.lineAt(checkPos);
      const lineText = lineAtPos.text.trim();
      
      if (lineText !== '') {
        prevLineText = lineAtPos.text;
        break;
      }
      checkPos = lineAtPos.from - 1;
    }
    
    if (prevLineText.trim().match(/^<script[^>]*>$/)) {
      return 0; 
    }
    
    const trimmedPrev = prevLineText.trim();
    const rootLevelPatterns = [
      /^(import|export|const|let|var|function|class)\b/,
      /^\/\//,
      /^\/\*/,  
    ];
    
    const isRootLevel = rootLevelPatterns.some(pattern => pattern.test(trimmedPrev)) 
                       && !trimmedPrev.includes('{') 
                       && !trimmedPrev.endsWith('{')
                       && !trimmedPrev.includes('(');
    
    if (isRootLevel) {
      return 0; 
    }
    
    const baseIndent = /^\s*/.exec(prevLineText)?.[0]?.length || 0;
    
    const trimmed = prevLineText.trim();
    const shouldIndent = trimmed.endsWith('{') || 
                         trimmed.endsWith('(') ||
                         /\b(if|for|while|function)\s*\([^)]*\)\s*{$/.test(trimmed) ||
                         /^function\s+\w+\s*\([^)]*\)\s*{/.test(trimmed);
    
    if (shouldIndent) {
      return baseIndent + 2; 
    }
    
      return baseIndent; 
    })
  })

  function getLanguageExtension(language?: "javascript" | "vue" | "json" | "html" | "typescript") {
    const m = getModules()
    if (!m) return null
    switch (language) {
      case "vue":
        return m.vue();
      case "html":
        return m.html();
      case "typescript":
        return m.javascript({ jsx: true, typescript: true });
      case "javascript":
      default:
        return m.javascript({ jsx: true, typescript: false });
    }
  }

  const createLinter = (language?: "javascript" | "vue" | "json" | "html" | "typescript", onDiagnostics?: (diags: Diagnostic[]) => void) => {
    const m = getModules()
    if (!m) return []
    return m.linter(async (view) => {
      let diagnostics: Diagnostic[] = [];

      if (language === 'typescript' || language === 'javascript') {
        const { lintEnfyraScript } = await loadEnfyraTypeScriptLinter();
        diagnostics = await lintEnfyraScript(
          view.state.doc.toString(),
          language,
        );
      } else if (language === 'vue') {
        const { lintVueSfcScripts } = await loadEnfyraTypeScriptLinter();
        diagnostics = await lintVueSfcScripts(view.state.doc.toString());
      }
      
      if (onDiagnostics) {
        onDiagnostics(diagnostics);
      }
      
      return diagnostics;
    });
  };

  function enfyraCompletionSource(): CompletionSource {
    return (context) => {
      const before = context.matchBefore(/[@#%][\w.]*/);
      if (!before) {
        const dotBefore = context.matchBefore(/\.\w*/);
        if (dotBefore) {
          return { from: dotBefore.from, options: ENFYRA_METHOD_COMPLETIONS };
        }
        return null;
      }
      return { from: before.from, options: ENFYRA_COMPLETIONS };
    };
  }

  function vueCompletionSource(): CompletionSource {
    return (context) => {
      const doc = context.state.doc.toString();
      const before = doc.slice(0, context.pos);
      const inTemplate =
        before.lastIndexOf('<template') > before.lastIndexOf('</template>');
      const inScript =
        before.lastIndexOf('<script') > before.lastIndexOf('</script>');
      const tagBefore = context.matchBefore(/<\/?[\w-]*/);
      if (tagBefore) {
        const prefixLength = tagBefore.text.startsWith('</') ? 2 : 1;
        const tagOptions = inTemplate
          ? [...VUE_COMPONENT_COMPLETIONS, ...VUE_TEMPLATE_COMPLETIONS]
          : [...VUE_SFC_TAG_COMPLETIONS, ...VUE_COMPONENT_COMPLETIONS];
        return {
          from: tagBefore.from + prefixLength,
          options: tagOptions,
          validFor: /^[\w-]*$/,
        };
      }

      const attrBefore = context.matchBefore(/(?:^|\s)(?:v-[\w-]*|[:@][\w:-]*)/);
      if (inTemplate && attrBefore) {
        const leadingWhitespace = /^\s/.test(attrBefore.text) ? 1 : 0;
        return {
          from: attrBefore.from + leadingWhitespace,
          options: VUE_TEMPLATE_COMPLETIONS,
          validFor: /^(?:v-[\w-]*|[:@][\w:-]*)$/,
        };
      }

      const word = context.matchBefore(/[\w-]*/);
      if (!word || (word.from === word.to && !context.explicit)) return null;
      const options = inTemplate && !inScript
        ? [...VUE_TEMPLATE_COMPLETIONS, ...VUE_COMPONENT_COMPLETIONS]
        : [...VUE_COMPLETIONS, ...VUE_COMPONENT_COMPLETIONS];
      return {
        from: word.from,
        options,
        validFor: /^[\w-]*$/,
      };
    };
  }

  const getBasicSetup = (language?: "javascript" | "vue" | "json" | "html" | "typescript", onDiagnostics?: (diags: Diagnostic[]) => void, enfyraAutocomplete?: boolean | 'vue') => {
    const m = getModules()
    if (!m) return []
    
    const setup: Extension[] = [
      m.lineNumbers(),
      m.highlightActiveLine(),
      m.history(),
      m.foldGutter(),
      m.drawSelection(),
      m.dropCursor(),
      m.rectangularSelection(),
      m.crosshairCursor(),
      m.bracketMatching(),
      m.closeBrackets(),
      m.autocompletion(enfyraAutocomplete === 'vue'
        ? { override: [vueCompletionSource()] }
        : enfyraAutocomplete
          ? { override: [enfyraCompletionSource()] }
          : {}),
      m.highlightSelectionMatches(),
      m.indentUnit.of("  "),
      createLinter(language, onDiagnostics),
      m.lintGutter(),
      m.keymap.of([
        {
          key: "Enter",
          run: (view) => {
            const state = view.state;
            const pos = state.selection.main.head;
            const before = state.doc.sliceString(pos - 1, pos);
            const after = state.doc.sliceString(pos, pos + 1);
            const line = state.doc.lineAt(pos);

            if (language === "json") {
              const beforeCursor = state.doc.sliceString(line.from, pos);
              if (beforeCursor.trimEnd().endsWith(",")) {
                const currentIndent = /^\s*/.exec(line.text)?.[0] || "";
                view.dispatch({
                  changes: {
                    from: pos,
                    to: pos,
                    insert: `\n${currentIndent}`,
                  },
                  selection: { anchor: pos + 1 + currentIndent.length },
                });
                return true;
              }
            }

            const pairs = [
              { open: '{', close: '}' },
              { open: '[', close: ']' },
              { open: '(', close: ')' },
            ];

            for (const pair of pairs) {
              if (before === pair.open && after === pair.close) {
                const currentIndent = /^\s*/.exec(line.text)?.[0] || '';
                const indent = currentIndent + '  '; 

                view.dispatch({
                  changes: {
                    from: pos,
                    to: pos,
                    insert: '\n' + indent + '\n' + currentIndent
                  },
                  selection: { anchor: pos + 1 + indent.length }
                });
                return true;
              }
            }

            return m.insertNewlineAndIndent(view);
          },
        },
        {
          key: "Backspace",
          run: (view) => {
            const state = view.state;
            const pos = state.selection.main.head;
            const line = state.doc.lineAt(pos);

            if (line.text.trim() === '' && line.text.length > 0 && pos === line.to && line.number > 1) {
              const prevLine = state.doc.line(line.number - 1);
              const nextLine = line.number < state.doc.lines ? state.doc.line(line.number + 1) : null;

              if (prevLine && nextLine) {
                const prevTrimmed = prevLine.text.trim();
                const nextTrimmed = nextLine.text.trim();

                if ((prevTrimmed.endsWith('{') && nextTrimmed === '}') ||
                    (prevTrimmed.endsWith('[') && nextTrimmed === ']') ||
                    (prevTrimmed.endsWith('(') && nextTrimmed === ')')) {
                  view.dispatch({
                    changes: { from: prevLine.to, to: nextLine.from, insert: '' }
                  });
                  return true;
                }
              }
            }
            return false;
          },
        },
        m.indentWithTab,
        ...m.closeBracketsKeymap,
        ...m.defaultKeymap,
        ...m.historyKeymap,
        ...m.foldKeymap,
        ...m.completionKeymap,
        ...m.searchKeymap,
      ]),
    ];
    
    if (language === 'vue') {
      const indent = vueIndentService.value
      if (indent) setup.push(indent);
    } else if (language === 'javascript' || language === 'html' || language === 'json') {
      setup.push(m.indentOnInput());
    }
    
    return setup;
  };

  return {
    getLanguageExtension,
    getBasicSetup,
    enfyraSyntaxPlugin,
    get basicSetup() {
      return getBasicSetup("javascript");
    },
  };
}

import type { CodeMirrorModules } from '~/types/code-editor-runtime';

let sharedCodeMirrorModules: CodeMirrorModules | null = null;
let sharedCodeMirrorPromise: Promise<CodeMirrorModules> | null = null;

const wait = (ms: number) => new Promise(resolve => window.setTimeout(resolve, ms));

const loadModules = () => Promise.all([
  import('@codemirror/view'),
  import('@codemirror/state'),
  import('@codemirror/commands'),
  import('@codemirror/autocomplete'),
  import('@codemirror/language'),
  import('@lezer/highlight'),
  import('@codemirror/lint'),
  import('@codemirror/search'),
  import('@codemirror/lang-javascript'),
  import('@codemirror/lang-vue'),
  import('@codemirror/lang-html'),
  import('@uiw/codemirror-theme-vscode'),
]);

const loadModulesWithRetry = async () => {
  try {
    return await loadModules();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const isViteOptimizeRace = message.includes('Failed to fetch dynamically imported module');
    if (!import.meta.dev || !isViteOptimizeRace) {
      throw error;
    }
    await wait(250);
    return await loadModules();
  }
};

async function loadSharedCodeMirrorModules(): Promise<CodeMirrorModules> {
  if (sharedCodeMirrorModules) return sharedCodeMirrorModules;
  if (!sharedCodeMirrorPromise) {
    sharedCodeMirrorPromise = loadModulesWithRetry()
      .then(([
        viewModule,
        stateModule,
        commandsModule,
        autocompleteModule,
        languageModule,
        highlightModule,
        lintModule,
        searchModule,
        langJsModule,
        langVueModule,
        langHtmlModule,
        themeModule,
      ]) => {
        sharedCodeMirrorModules = {
          EditorView: viewModule.EditorView,
          lineNumbers: viewModule.lineNumbers,
          highlightActiveLine: viewModule.highlightActiveLine,
          keymap: viewModule.keymap,
          ViewPlugin: viewModule.ViewPlugin,
          drawSelection: viewModule.drawSelection,
          dropCursor: viewModule.dropCursor,
          rectangularSelection: viewModule.rectangularSelection,
          crosshairCursor: viewModule.crosshairCursor,
          Decoration: viewModule.Decoration,
          EditorState: stateModule.EditorState,
          StateEffect: stateModule.StateEffect,
          StateField: stateModule.StateField,
          Compartment: stateModule.Compartment,
          RangeSetBuilder: stateModule.RangeSetBuilder,
          indentWithTab: commandsModule.indentWithTab,
          history: commandsModule.history,
          defaultKeymap: commandsModule.defaultKeymap,
          historyKeymap: commandsModule.historyKeymap,
          insertNewlineAndIndent: commandsModule.insertNewlineAndIndent,
          closeBrackets: autocompleteModule.closeBrackets,
          closeBracketsKeymap: autocompleteModule.closeBracketsKeymap,
          autocompletion: autocompleteModule.autocompletion,
          completionKeymap: autocompleteModule.completionKeymap,
          CompletionContext: autocompleteModule.CompletionContext,
          completeFromList: autocompleteModule.completeFromList,
          bracketMatching: languageModule.bracketMatching,
          indentUnit: languageModule.indentUnit,
          foldGutter: languageModule.foldGutter,
          foldKeymap: languageModule.foldKeymap,
          indentOnInput: languageModule.indentOnInput,
          indentService: languageModule.indentService,
          forceParsing: languageModule.forceParsing,
          HighlightStyle: languageModule.HighlightStyle,
          defaultHighlightStyle: languageModule.defaultHighlightStyle,
          syntaxHighlighting: languageModule.syntaxHighlighting,
          tags: highlightModule.tags,
          linter: lintModule.linter,
          lintGutter: lintModule.lintGutter,
          searchKeymap: searchModule.searchKeymap,
          highlightSelectionMatches: searchModule.highlightSelectionMatches,
          javascript: langJsModule.javascript,
          vue: langVueModule.vue,
          html: langHtmlModule.html,
          vscodeDark: themeModule.vscodeDark,
          vscodeLight: themeModule.vscodeLight,
        };
        return sharedCodeMirrorModules;
      })
      .catch((error) => {
        sharedCodeMirrorPromise = null;
        throw error;
      });
  }
  return sharedCodeMirrorPromise;
}

export const useCodeMirrorLazy = () => {
  const codeMirrorModules = shallowRef<CodeMirrorModules | null>(sharedCodeMirrorModules);
  const loading = ref(false);

  const initCodeMirror = async () => {
    if (codeMirrorModules.value) {
      return codeMirrorModules.value;
    }

    loading.value = true;

    try {
      codeMirrorModules.value = await loadSharedCodeMirrorModules();
      return codeMirrorModules.value;
    } catch (error) {
      console.error('Failed to load CodeMirror:', error);
      throw error;
    } finally {
      loading.value = false;
    }
  };

  const reset = () => {
    codeMirrorModules.value = null;
    loading.value = false;
  };

  return {
    codeMirrorModules: shallowReadonly(codeMirrorModules),
    loading: readonly(loading),
    initCodeMirror,
    reset,
  };
};

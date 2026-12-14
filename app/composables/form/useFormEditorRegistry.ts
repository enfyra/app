import { markRaw, type ComputedRef } from 'vue';
import type { FormEditorActions, FormEditorRegistryEntry, FormEditorRegistryRef } from '~/types/form-validation';

function useFormEditorRegistryStack() {
  return useState<FormEditorRegistryEntry[]>('__formEditorRegistryStack', () => []);
}

function useFormEditorTopState() {
  return useState<FormEditorActions | null>('__formEditorRegistry', () => null);
}

export function registerFormEditor(actions: FormEditorActions, tableName?: string): () => void {
  const stack = useFormEditorRegistryStack();
  const topState = useFormEditorTopState();
  const id = Symbol();
  const rawActions = markRaw(actions);

  stack.value = [...stack.value, { id, ...(tableName === undefined ? {} : { tableName }), actions: rawActions }];
  topState.value = rawActions;

  return () => {
    const nextStack = stack.value.filter(entry => entry.id !== id);
    stack.value = nextStack;
    topState.value = nextStack[nextStack.length - 1]?.actions ?? null;
  };
}

export function useFormEditorRegistry(): FormEditorRegistryRef;
export function useFormEditorRegistry(tableName?: string): ComputedRef<FormEditorActions | null>;
export function useFormEditorRegistry(tableName?: string) {
  const stack = useFormEditorRegistryStack();
  const topState = useFormEditorTopState();

  if (!tableName) {
    const registryRef = topState as FormEditorRegistryRef;
    registryRef.register = registerFormEditor;
    return registryRef;
  }

  return computed(() => {
    for (let i = stack.value.length - 1; i >= 0; i -= 1) {
      const entry = stack.value[i];
      if (entry && entry.tableName === tableName) {
        return entry.actions;
      }
    }
    return stack.value[stack.value.length - 1]?.actions ?? topState.value;
  });
}

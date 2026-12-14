import type { Ref } from 'vue';

export interface FormEditorActions {
  validateAllUniqueFields: () => Promise<boolean>;
  confirmChanges: () => void;
  getUniqueFieldsNeedingCheck: () => string[];
  getDraftErrors?: () => Record<string, string>;
}

export type FormEditorLazyActions = Omit<FormEditorActions, 'validateAllUniqueFields'> & {
  validateAllUniqueFields: () => Promise<boolean> | undefined;
};

export interface FormEditorRegistryEntry {
  id: symbol;
  tableName?: string;
  actions: FormEditorActions;
}

export type FormEditorRegistryRef = Ref<FormEditorActions | null> & {
  register?: (actions: FormEditorActions, tableName?: string) => () => void;
};

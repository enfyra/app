<script setup lang="ts">
const { register: registerHeaderActions } = useHeaderActionRegistry();
import { buildSharedHelperFieldMap } from '~/utils/form/shared-helper';
import { buildRecordEditQuery, changedRecordFields } from '~/utils/form/record-update';
import type { FormApiListResponse } from '~/types/form-api';
import {
  applyMethodColorSuggestion,
  buildMethodDefinitionFieldMap,
  normalizeMethodDefinitionRecord,
} from '~/utils/form/method-definition';

const route = useRoute();

const notify = useNotify();
const tableName = route.params.table as string;
const { schemas, definition, ensureSchema, useFormChanges } = useSchema(tableName);
const { validateForm } = useFormValidation(tableName);
const { getId, getIdFieldName } = useDatabase();
const updateErrors = ref<Record<string, string>>({});

const schema = computed(() => schemas.value[tableName]);
const isSingleRecord = computed(() => schema.value?.isSingleRecord === true);

const { confirm } = useConfirm();

const hasFormChanges = ref(false);
const formEditorRegistry = useFormEditorRegistry(tableName);
const formChanges = useFormChanges();

const { getRouteForTableName, ensureRoutesLoaded } = useRoutes();

const currentRecord = ref<Record<string, any>>({});

const recordTitle = computed(() => {
  const id = getId(currentRecord.value);
  return id ? `${tableName}: ${id}` : tableName;
});
const fieldMap = computed(() =>
  tableName === 'enfyra_method' ? buildMethodDefinitionFieldMap()
    : tableName === 'enfyra_helper' ? buildSharedHelperFieldMap() : {},
);

const currentRecordRouteId = computed(() => {
  const p = route.params.id;
  if (Array.isArray(p)) return p[0] ?? null;
  return p ?? null;
});

watch(() => [route.params.table, route.params.id], ([newTable, newId], [oldTable, oldId]) => {
  if (newTable !== oldTable || newId !== oldId) {
    updateErrors.value = {};
    hasFormChanges.value = false;
    void initializeForm();
  }
});

onMounted(async () => {
  await ensureRoutesLoaded();
  await initializeForm();
});

const {
  data: apiData,
  pending: loading,
  execute: fetchRecord,
} = useApi<FormApiListResponse<Record<string, unknown>>>(() => getRouteForTableName(tableName), {
  query: computed(() => ({
    ...buildRecordEditQuery(definition.value, getIdFieldName()),
    filter: {
      [getIdFieldName()]: {
        _eq: route.params.id,
      },
    },
  })),
  errorContext: "Fetch Record",
});

async function initializeForm() {
  await ensureSchema();
  await fetchRecord();
  const data = apiData.value?.data?.[0];
  if (data) {
    currentRecord.value = { ...data };
    if (tableName === 'enfyra_method') {
      applyMethodColorSuggestion(currentRecord.value);
    }
    formChanges.update(data);
  }
}

async function handleUpdate() {
  if (tableName === 'enfyra_method') {
    normalizeMethodDefinitionRecord(currentRecord.value);
  }
  if (!await validateForm(currentRecord.value, updateErrors)) return;

  await updateRecord({
    id: route.params.id as string,
    body: changedRecordFields(formChanges.originalData.value, currentRecord.value),
  });

  if (updateError.value) {
    return;
  }

  await fetchRecord();
  const data = apiData.value?.data?.[0];
  if (data) {
    currentRecord.value = { ...data };
    formChanges.update(data);
    hasFormChanges.value = false;
    formEditorRegistry.value?.confirmChanges();
  }

  notify.success("Success", "Record updated!");
  updateErrors.value = {};
}

const {
  pending: updateLoading,
  execute: updateRecord,
  error: updateError,
} = useApi(() => getRouteForTableName(tableName), {
  method: "patch",
  errorContext: "Update Record",
});

const {
  error: deleteError,
  execute: executeDeleteRecord,
  pending: deleteLoading,
} = useApi(() => getRouteForTableName(tableName), {
  method: "delete",
  errorContext: "Delete Record",
});

async function deleteRecord() {
  const ok = await confirm({
    title: "Delete Record",
    content: `Are you sure you want to delete this ${tableName} record? This action cannot be undone.`,
    confirmText: "Delete",
    cancelText: "Cancel",
  });
  if (!ok) return;

  await executeDeleteRecord({ id: route.params.id as string });

  if (deleteError.value) {
    return;
  }

  hasFormChanges.value = false;
  notify.success("Record deleted");
  await navigateTo(`/data/${route.params.table}`);
}

async function handleReset() {
  const ok = await confirm({
    title: "Reset Changes",
    content: "Are you sure you want to discard all changes? All modifications will be lost.",
  });
  if (!ok) {
    return;
  }

  if (formChanges.originalData.value) {
    currentRecord.value = formChanges.discardChanges(currentRecord.value);
    updateErrors.value = {};
    hasFormChanges.value = false;
    formEditorRegistry.value?.confirmChanges();
    
    notify.success("Reset Complete", "All changes have been discarded.");
  }
}

useUnsavedChangesGuard(() => hasFormChanges.value);

const recordSections = computed(() => [{
  value: 'record',
  actions: [
    useReloadAction({
      reload: async () => {
        await initializeForm();
        formEditorRegistry.value?.confirmChanges();
        hasFormChanges.value = false;
      },
      loading: computed(() => loading.value),
      hasUnsavedChanges: () => hasFormChanges.value,
    }),
  ],
}]);

registerHeaderActions([
  {
    id: "reset-data-entry",
    label: "Reset",
    icon: "lucide:rotate-ccw",
    variant: "outline",
    color: "warning",
    order: 1,
    disabled: computed(() => !hasFormChanges.value),
    onClick: handleReset,
    show: computed(() => hasFormChanges.value),
  },
  {
    id: "delete-data-entry",
    label: "Delete",
    icon: "lucide:trash",
    variant: "solid",
    color: "error",
    size: "md",
    order: 2,
    loading: computed(() => deleteLoading.value),
    onClick: deleteRecord,
    show: computed(() => !isSingleRecord.value),
    permission: {
      and: [
        {
          route: getRouteForTableName(tableName),
          methods: ["DELETE"],
        },
      ],
    },
  },
  {
    id: "save-data-entry",
    label: "Save",
    icon: "lucide:save",
    variant: "solid",
    color: "primary",
    size: "md",
    order: 999,
    loading: computed(() => updateLoading.value),
    disabled: computed(() => !hasFormChanges.value),
    submit: handleUpdate,
    permission: {
      and: [
        {
          route: getRouteForTableName(tableName),
          methods: ["PATCH"],
        },
      ],
    },
  },
]);
</script>

<template>
  <div class="space-y-6">
    
    <div class="eapp-page-constrained">
      <CommonPanel :sections="recordSections">
        <template #record-header><CommonFormHeader :title="recordTitle" /></template>
        <template #record>
      <CommonFormCard>
        <UForm :state="currentRecord" @submit="handleUpdate">
          <FormEditorLazy
            :table-name="(route.params.table as string)"
            mode="update"
            v-model="currentRecord"
            v-model:errors="updateErrors"
            :field-map="fieldMap"
            @has-changed="(hasChanged) => hasFormChanges = hasChanged"
            :loading="loading"
            :current-record-id="currentRecordRouteId"
          />
        </UForm>
      </CommonFormCard>
        </template>
      </CommonPanel>
    </div>
  </div>
</template>

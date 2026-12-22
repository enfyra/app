<template>
  <div class="space-y-6">
    <div v-if="loading || configData?.data?.[0]" class="eapp-page-constrained">
      <CommonPanel :sections="storageSections">
        <template #storage-header><CommonFormHeader :title="configData?.data?.[0]?.name ? `Storage: ${configData.data[0].name}` : 'Storage'" /></template>
        <template #storage>
<CommonFormCard>
        <UForm :state="form" @submit="updateConfig">
          <FormEditorLazy
            ref="formEditorRef"
            v-model="form"
            v-model:errors="errors"
            @has-changed="(hasChanged) => hasFormChanges = hasChanged"
            :table-name="tableName"
            :excluded="excludedFields"
            v-bind="includedFields.length > 0 ? { includes: includedFields } : {}"
            :field-map="typeMap"
            :loading="loading"
          />
        </UForm>
      </CommonFormCard>
        </template>
      </CommonPanel>
    </div>
    <CommonEmptyState
      v-else
      title="Storage configuration not found"
      description="The requested storage configuration could not be loaded"
      icon="lucide:hard-drive"
      size="sm"
    />
  </div>
</template>

<script setup lang="ts">
import type { FeatureCollection, FeatureStorageConfig } from '~/types/feature-api';
const { register: registerHeaderActions } = useHeaderActionRegistry();
definePageMeta({
  layout: "default",
  title: "Storage Configuration Detail",
});

const route = useRoute();
const notify = useNotify();
const { confirm } = useConfirm();
const { me } = useAuth();
const { getIdFieldName } = useDatabase();
const { fetchStorageConfigs: fetchGlobalStorageConfigs } = useGlobalState();

const tableName = "enfyra_storage_config";

const { getIncludeFields } = useSchema(tableName);
const { validateForm } = useFormValidation(tableName);

const hasFormChanges = ref(false);
const formEditorRef = ref();
const { useFormChanges } = useSchema();
const formChanges = useFormChanges();
const form = ref<Record<string, any>>({});
const errors = ref<Record<string, string>>({});

const excludedFields = computed(() => {
  const baseExcluded = ['createdAt', 'updatedAt', 'createdBy', 'updatedBy', 'isEnabled'];
  const selectedType = form.value.type;
  
  if (!selectedType) {
    return baseExcluded;
  }
  
  const typeFieldMap: Record<string, string[]> = {
    'Google Cloud Storage': ['accessKeyId', 'secretAccessKey', 'accountId', 'region'],
    'Cloudflare R2': ['credentials', 'region'],
    'Amazon S3': ['credentials', 'accountId'],
    'Local Storage': ['accessKeyId', 'secretAccessKey', 'accountId', 'region', 'credentials', 'bucket'],
  };
  
  const fieldsToExclude = typeFieldMap[selectedType] || [];
  return [...baseExcluded, ...fieldsToExclude];
});

const includedFields = computed(() => {
  const selectedType = form.value.type;
  if (!selectedType) {
    return ['name', 'bucket', 'description', 'type'];
  }
  return [];
});

const typeMap = computed(() => ({
  type: {
    disabled: true,
  },
}));

async function handleReset() {
  const ok = await confirm({
    title: "Reset Changes",
    content: "Are you sure you want to discard all changes? All modifications will be lost.",
  });
  if (!ok) {
    return;
  }

  if (formChanges.originalData.value) {
    form.value = formChanges.discardChanges(form.value);
    errors.value = {};
    hasFormChanges.value = false;
    formEditorRef.value?.confirmChanges();

    notify.success("Reset Complete", "All changes have been discarded.");
  }
}

useUnsavedChangesGuard(() => hasFormChanges.value);

registerHeaderActions([
  {
    id: "reset-config",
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
    id: "delete-config",
    label: "Delete",
    icon: "lucide:trash",
    variant: "solid",
    color: "error",
    size: "md",
    order: 2,
    onClick: deleteConfig,
    show: computed(() => !configData.value?.data?.[0]?.isSystem),
    disabled: computed(() => Boolean(configData.value?.data?.[0]?.isSystem)),
    loading: computed(() => deleteLoading.value),
    permission: {
      and: [
        {
          route: "/enfyra_storage_config",
          methods: ["DELETE"],
        },
      ],
    },
  },
  {
    id: "save-config",
    label: "Save",
    icon: "lucide:save",
    variant: "solid",
    color: "primary",
    size: "md",
    order: 999,
    submit: updateConfig,
    loading: computed(() => updateLoading.value),
    disabled: computed(() => !hasFormChanges.value),
    permission: {
      and: [
        {
          route: "/enfyra_storage_config",
          methods: ["PATCH"],
        },
      ],
    },
  },
]);

const {
  data: configData,
  pending: loading,
  execute: executeGetConfig,
} = useApi<FeatureCollection<FeatureStorageConfig>>(() => `/${tableName}`, {
  query: computed(() => {
    const idField = getIdFieldName();
    return {
    fields: getIncludeFields(),
      filter: { [idField]: { _eq: route.params.id } },
    };
  }),
  errorContext: "Fetch Storage Configuration",
});

const {
  error: updateError,
  execute: executeUpdateConfig,
  pending: updateLoading,
} = useApi(() => `/${tableName}`, {
  method: "patch",
  errorContext: "Update Storage Configuration",
});

const {
  error: deleteError,
  execute: executeDeleteConfig,
  pending: deleteLoading,
} = useApi(() => `/${tableName}`, {
  method: "delete",
  errorContext: "Delete Storage Configuration",
});

async function updateConfig() {
  if (!form.value) return;

  if (!await validateForm(form.value, errors)) return;

  const idField = getIdFieldName();
  const body = {
    ...form.value,
    updatedBy: { [idField]: (me.value as any)?.[idField] }
  };

  await executeUpdateConfig({
    id: route.params.id as string,
    body,
  });

  if (updateError.value) {
    return;
  }

  await executeGetConfig();
  const data = configData.value?.data?.[0];
  if (data) {
    form.value = { ...data };
    formChanges.update(data);
    hasFormChanges.value = false;
    formEditorRef.value?.confirmChanges();
  }

  await fetchGlobalStorageConfigs();

  notify.success("Success", "Storage configuration updated!");
  errors.value = {};
}

async function deleteConfig() {
  const configName = configData.value?.data?.[0]?.name || "this storage configuration";
  const ok = await confirm({
    title: "Delete Storage Configuration",
    content: `Are you sure you want to delete storage configuration "${configName}"? This action cannot be undone.`,
    confirmText: "Delete",
    cancelText: "Cancel",
  });
  if (!ok) return;

  await executeDeleteConfig({ id: route.params.id as string });

  if (deleteError.value) {
    return;
  }

  await fetchGlobalStorageConfigs();

  hasFormChanges.value = false;
  notify.success("Success", "Storage configuration deleted successfully");
  await navigateTo("/storage/config");
}

async function initializeForm() {
  await executeGetConfig();
  const data = configData.value?.data?.[0];
  if (data) {
    form.value = { ...data };
    formChanges.update(data);
  }
}

const storageSections = computed(() => [{
  value: 'storage',
  actions: [
    useReloadAction({
      reload: async () => { await initializeForm(); formEditorRef.value?.confirmChanges(); hasFormChanges.value = false; },
      loading: computed(() => loading.value),
      hasUnsavedChanges: () => hasFormChanges.value,
    }),
  ],
}]);

onMounted(() => {
  initializeForm();
});
</script>

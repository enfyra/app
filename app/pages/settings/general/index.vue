<script setup lang="ts">
import { SettingsDefaultPageSelect } from '#components';
import { defaultPageId } from '~/utils/default-page';
import type { ShellSettingsResponse } from '~/types/shell-api';
const notify = useNotify();
const { register: registerHeaderActions } = useHeaderActionRegistry();
const { confirm } = useConfirm();
const { checkPermissionCondition } = usePermissions();
const { getId, getIdFieldName } = useDatabase();
const { settings: globalSettings } = useGlobalState();
const errors = ref<Record<string, string>>({});
const route = useRoute();
const router = useRouter();
const activeTab = computed({
  get: () => route.query.tab === 'cors' ? 'cors' : 'general',
  set: (value: string | number) => {
    void router.push({ query: { ...route.query, tab: value === 'cors' ? 'cors' : 'general' } });
  },
});

const { validateForm } = useFormValidation("enfyra_setting");

const hasFormChanges = ref(false);
const formEditorRef = ref();
const corsOriginListRef = ref<{ refresh?: () => Promise<unknown>; loading?: boolean } | null>(null);
const { useFormChanges } = useSchema();
const formChanges = useFormChanges();

async function handleReset() {
  const ok = await confirm({
    title: "Reset Changes",
    content: "Are you sure you want to discard all changes? All modifications will be lost.",
  });
  if (!ok) {
    return;
  }

  if (formChanges.originalData.value) {
    setting.value = formChanges.discardChanges(setting.value);
    errors.value = {};
    hasFormChanges.value = false;
    formEditorRef.value?.confirmChanges();
    
    notify.success("Reset Complete", "All changes have been discarded.");
  }
}

useUnsavedChangesGuard(() => hasFormChanges.value);

const canUpdateSetting = computed(() =>
  checkPermissionCondition({
    and: [{ route: "/enfyra_setting", methods: ["PATCH"] }],
  })
);

const {
  data: apiData,
  pending: loading,
  execute: loadSetting,
} = useApi<ShellSettingsResponse>(() => `/enfyra_setting`, {
  query: {
    fields: "*,defaultPage.*",
    limit: 1,
  },
  errorContext: "Load Settings",
});

const setting = ref<Record<string, any>>({});

const generalFormSections = [
  {
    id: "project",
    class: "border-b border-[var(--border-subtle)] pb-4 md:pb-6",
    fields: ["projectName", "projectFavicon", "projectDescription", "defaultPage", "isInit"],

  },
  {
    id: "limits",
    fields: ["maxQueryDepth", "maxUploadFileSize", "maxRequestBodySize"],
  },
];

const fieldMap = computed(() => {
  const disabled = !canUpdateSetting.value;
  return {
    defaultPage: {
      label: 'Default page',
      disabled,
      component: markRaw(SettingsDefaultPageSelect),
      componentProps: { disabled },
      fieldProps: { class: 'md:col-span-2 w-full min-w-0' },
    },
    isInit: {
      disabled,
      fieldProps: { class: "md:col-span-1 w-full min-w-0" },
    },
    projectName: {
      disabled,
      fieldProps: { class: "md:col-span-1 w-full min-w-0" },
    },
    projectDescription: {
      disabled,
      fieldProps: { class: "md:col-span-1 w-full min-w-0" },
    },
    projectFavicon: {
      disabled,
      fieldProps: { class: "md:col-span-1 w-full min-w-0" },
    },
    maxQueryDepth: {
      disabled,
      fieldProps: { class: "md:col-span-1" },
    },
    maxUploadFileSize: {
      disabled,
      fieldProps: { class: "md:col-span-1" },
    },
    maxRequestBodySize: {
      disabled,
      fieldProps: { class: "md:col-span-1" },
    },
  };
});

async function initializeForm() {
  await loadSetting();
  const data = apiData.value?.data?.[0];
  setting.value = data ? { ...data, defaultPage: defaultPageId(data.defaultPage) } : {};
  if (data) {
    formChanges.update(setting.value);
  }
}

const {
  execute: saveSetting,
  pending: saveLoading,
  error: saveError,
} = useApi(() => `/enfyra_setting/${getId(setting.value)}`, {
  method: "patch",
  errorContext: "Save Settings",
});

async function handleSaveSetting() {
  if (!setting.value) return;

  if (!await validateForm(setting.value, errors)) return;

  const payload = { ...setting.value };
  delete payload.defaultPageId;
  await saveSetting({ body: payload });

  if (saveError.value) {
    return;
  }

  notify.success("Success", "Configuration saved successfully");
  errors.value = {};
  hasFormChanges.value = false;

  await loadSetting();
  const freshData = apiData.value?.data?.[0];
  if (freshData) {
    setting.value = { ...freshData, defaultPage: defaultPageId(freshData.defaultPage) };
    globalSettings.value = freshData;
    formChanges.update(setting.value);
  }

  formEditorRef.value?.confirmChanges();
}

registerHeaderActions([
  {
    id: 'reset-general-settings', label: 'Reset', icon: 'lucide:rotate-ccw', variant: 'outline', color: 'warning', order: 1,
    show: computed(() => activeTab.value === 'general' && hasFormChanges.value),
    disabled: computed(() => loading.value || saveLoading.value),
    onClick: handleReset,
  },
  {
    id: 'save-general-settings', label: 'Save', icon: 'lucide:save', variant: 'solid', color: 'primary', order: 999,
    show: computed(() => activeTab.value === 'general' && canUpdateSetting.value),
    loading: saveLoading,
    disabled: computed(() => loading.value || saveLoading.value || !hasFormChanges.value),
    onClick: handleSaveSetting,
  },
]);

const reloadSettingAction = useReloadAction({
  reload: async () => { await initializeForm(); formEditorRef.value?.confirmChanges(); hasFormChanges.value = false; },
  loading: computed(() => loading.value),
  hasUnsavedChanges: () => hasFormChanges.value,
});

const reloadCorsAction = useReloadAction({
  reload: async () => { await corsOriginListRef.value?.refresh?.(); },
  loading: computed(() => Boolean(corsOriginListRef.value?.loading)),
});

const settingsSections = computed(() => [
  {
    label: 'General',
    value: 'general',
    icon: 'lucide:settings-2',
    title: 'General Settings',
    description: 'Configure system-wide settings and preferences',
    actions: [reloadSettingAction],
  },
  {
    label: 'CORS',
    value: 'cors',
    icon: 'lucide:globe',
    title: 'CORS Origins',
    description: 'Configure allowed cross-origin request domains',
    actions: [reloadCorsAction],
  },
]);

onMounted(() => {
  initializeForm();
});
</script>

<template>
  <div class="general-settings-page eapp-page-constrained">
    <CommonPanel v-model="activeTab" :sections="settingsSections">
      <template #general>
        <CommonFormCard class="general-settings-section-inner">
          <CommonLoadingState
            v-if="loading"
            title="Loading settings…"
            description="Fetching configuration from the server"
            size="sm"
            type="form"
            context="inline"
            class="min-h-[12rem]"
          />
          <UForm v-else @submit="handleSaveSetting" :state="setting">
            <FormEditorLazy
              ref="formEditorRef"
              table-name="enfyra_setting"
              mode="update"
              layout="grid"
              v-model="setting"
              v-model:errors="errors"
              @has-changed="(hasChanged) => (hasFormChanges = hasChanged)"
              :loading="false"
              :excluded="[getIdFieldName(), 'createdAt', 'updatedAt']"
              :sections="generalFormSections"
              :field-map="fieldMap"
            />

          </UForm>
        </CommonFormCard>
      </template>
      <template #cors>
        <CommonFormCard class="general-settings-section-inner">
          <p class="mb-4 text-sm text-muted">Changes take effect immediately.</p>
          <CommonCorsOriginList ref="corsOriginListRef" />
        </CommonFormCard>
      </template>
    </CommonPanel>
  </div>
</template>

<style scoped>
.general-settings-page {
  display: grid;
  gap: 24px;
}

.general-settings-section-inner {
  position: relative;
}

</style>

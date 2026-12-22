<template>
  <CommonModal
    v-model:open="isOpen"
    class="max-w-7xl"
  >
    <template #header>
      <div class="flex items-center gap-2">
        <UIcon name="lucide:eye" class="w-5 h-5 text-primary-500" />
        <span class="font-semibold">Extension Preview</span>
      </div>
    </template>

    <template #body>
      <div v-if="previewLoading" class="flex items-center justify-center h-[70vh]">
        <div class="text-center">
          <UIcon name="lucide:loader-2" class="w-10 h-10 animate-spin mx-auto mb-4 text-primary-500" />
          <p class="text-sm text-[var(--text-tertiary)] font-medium">
            {{ previewLoadingMessage }}
          </p>
        </div>
      </div>

      <div v-else-if="previewError" class="flex items-center justify-center h-[70vh]">
        <div class="text-center max-w-md">
          <div class="w-16 h-16 mx-auto mb-4 rounded-full bg-[var(--state-danger-soft-bg)] flex items-center justify-center">
            <UIcon name="lucide:triangle-alert" class="w-8 h-8 text-[var(--md-error)]" />
          </div>
          <h4 class="text-lg font-semibold mb-3 text-[var(--text-primary)]">Compilation Error</h4>
          <div class="bg-[var(--state-danger-soft-bg)] border border-[var(--state-danger-outline-border)] rounded-lg p-4">
            <p class="text-sm text-[var(--state-danger-soft-text)] whitespace-pre-wrap text-left">{{ previewError }}</p>
          </div>
        </div>
      </div>

      <div v-else-if="previewComponent && isValidComponent" class="extension-preview-container flex min-w-0 flex-col gap-4">
        <UPageHeader
          v-if="previewPageHeader"
          :description="previewPageHeader.description"
          :ui="{
            root: 'border-0 p-0',
            title: 'text-lg leading-6 lg:text-2xl lg:leading-8',
            description: `mt-1 max-w-3xl text-sm leading-5 ${previewHeaderIcon ? 'pl-9' : ''}`,
          }"
        >
          <template #title>
            <span class="flex min-w-0 items-start gap-3">
              <UIcon
                v-if="previewHeaderIcon"
                :name="previewHeaderIcon"
                class="size-6 shrink-0 text-primary lg:mt-1"
                aria-hidden="true"
              />
              <span class="min-w-0 flex-1 line-clamp-2 [overflow-wrap:anywhere]">{{ previewPageHeader.title }}</span>
            </span>
          </template>
          <template v-if="visiblePreviewHeaderActions.length > 0" #links>
            <div class="flex flex-wrap items-center justify-end gap-2">
              <UButton
                v-for="action in visiblePreviewHeaderActions"
                :key="action.id"
                :label="unref(action.label)"
                :icon="unref(action.icon)"
                :variant="unref(action.variant) || 'solid'"
                :color="unref(action.color) || 'primary'"
                :disabled="Boolean(unref(action.disabled))"
                :loading="Boolean(unref(action.loading))"
                @click="handlePreviewHeaderActionClick(action)"
              />
            </div>
          </template>
        </UPageHeader>

        <div v-if="visiblePreviewHeaderActions.length > 0 && !previewPageHeader" class="flex flex-wrap items-center justify-end gap-2">
          <UButton
            v-for="action in visiblePreviewHeaderActions"
            :key="action.id"
            :label="unref(action.label)"
            :icon="unref(action.icon)"
            :variant="unref(action.variant) || 'solid'"
            :color="unref(action.color) || 'primary'"
            :disabled="Boolean(unref(action.disabled))"
            :loading="Boolean(unref(action.loading))"
            @click="handlePreviewHeaderActionClick(action)"
          />
        </div>

        <div v-if="visiblePreviewSubHeaderActions.length > 0" class="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2">
          <div class="flex flex-wrap items-center gap-2">
            <UButton
              v-for="action in visiblePreviewSubHeaderActions"
              :key="action.id"
              :label="unref(action.label)"
              :icon="unref(action.icon)"
              :variant="unref(action.variant) || 'outline'"
              :color="unref(action.color) || 'neutral'"
              size="sm"
              :disabled="Boolean(unref(action.disabled))"
              :loading="Boolean(unref(action.loading))"
              @click="handlePreviewHeaderActionClick(action)"
            />
          </div>
        </div>

        <component :is="previewComponent" v-if="isValidComponent" />
      </div>
      
      <div v-else-if="previewComponent && !isValidComponent" class="flex items-center justify-center h-[70vh]">
        <div class="text-center max-w-md">
          <div class="w-16 h-16 mx-auto mb-4 rounded-full bg-[var(--state-warning-soft-bg)] flex items-center justify-center">
            <UIcon name="lucide:triangle-alert" class="w-8 h-8 text-[var(--st-warning)]" />
          </div>
          <h4 class="text-lg font-semibold mb-3 text-[var(--text-primary)]">Component Render Error</h4>
          <p class="text-sm text-[var(--text-tertiary)]">
            The component compiled successfully, but could not be rendered. Check that any external package dependencies are installed and exported properly.
          </p>
        </div>
      </div>
    </template>
  </CommonModal>
</template>

<script setup lang="ts">
import { markRaw, onBeforeUnmount, ref, unref, watch } from 'vue';
import { useDynamicComponent } from '../../composables/dynamic/useDynamicComponent';
import { useExtensionPerf } from '../../composables/dynamic/useExtensionPerf';

const props = defineProps<{
  modelValue: boolean;
  code: string;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
}>();

const isOpen = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
});

const previewLoading = ref(false);
const previewLoadingPhase = ref<"compiling" | "packages" | "executing">("compiling");
const previewError = ref<string | null>(null);
const previewComponent = ref<any>(null);
const previewHeaderActions = ref<any[]>([]);
const previewSubHeaderActions = ref<any[]>([]);
const previewPageHeader = ref<any>(null);

const previewHeaderIcon = computed(() => {
  const header = previewPageHeader.value;
  if (!header || header.hideLeadingIcon || header.leadingIcon === '') return undefined;
  return header.leadingIcon || 'lucide:blocks';
});

const previewLoadingMessage = computed(() => {
  if (previewLoadingPhase.value === "compiling") return "Compiling extension...";
  if (previewLoadingPhase.value === "packages") return "Loading packages...";
  if (previewLoadingPhase.value === "executing") return "Executing extension...";
  return "Loading...";
});

const isValidComponent = computed(() => {
  if (!previewComponent.value) return false;
  return typeof previewComponent.value === 'object' &&
         (previewComponent.value.__v_isVNode !== undefined || 
          previewComponent.value.setup !== undefined ||
          previewComponent.value.render !== undefined ||
          previewComponent.value.template !== undefined);
});

const visiblePreviewHeaderActions = computed(() =>
  previewHeaderActions.value.filter((action) => unref(action?.show) !== false),
);
const visiblePreviewSubHeaderActions = computed(() =>
  previewSubHeaderActions.value.filter((action) => unref(action?.show) !== false),
);

const { loadExtensionComponentPreview, restoreExtensionGlobals } = useDynamicComponent();
const perf = useExtensionPerf();

const { execute: executePreviewApi, error: previewApiError } = useApi<{
  success: boolean;
  compiledCode: string;
  extensionId?: string;
}>('/enfyra_extension/preview', {
  method: 'post',
  errorContext: 'Extension Preview',
});

function clearPreview() {
  previewLoading.value = false;
  previewLoadingPhase.value = "compiling";
  previewError.value = null;
  previewComponent.value = null;
  previewHeaderActions.value = [];
  previewSubHeaderActions.value = [];
  previewPageHeader.value = null;
  void restoreExtensionGlobals?.();
}

onBeforeUnmount(() => {
  void restoreExtensionGlobals?.();
});

function handlePreviewHeaderActionClick(action: any) {
  action.onClick?.();
}

watch(() => props.modelValue, async (open) => {
  if (!open) {
    clearPreview();
    return;
  }
  if (open && props.code && !previewLoading.value) {
    await compileAndPreview();
  }
});

async function compileAndPreview() {
  previewLoading.value = true;
  previewLoadingPhase.value = "compiling";
  previewError.value = null;
  previewComponent.value = null;
  const totalStart = performance.now();

  try {
    const response = await perf.time('Preview: Compile API', () =>
      executePreviewApi({ body: { code: props.code } })
    ) as { success: boolean; compiledCode: string; extensionId?: string } | null;

    if (response?.success && response?.compiledCode) {
      const extensionId = response.extensionId || `preview_${Date.now()}`;
      try {
        const component = await perf.time('Preview: Load & Execute', () =>
          loadExtensionComponentPreview(
          response.compiledCode,
          extensionId,
          {
            headerActions: previewHeaderActions,
            subHeaderActions: previewSubHeaderActions,
            pageHeader: previewPageHeader,
          },
          props.code,
          {
            onLoadingPhase: (phase) => {
              previewLoadingPhase.value = phase;
            },
          }
          )
        );

        if (!component) {
          throw new Error('Component is null or undefined after loading');
        }
        if (typeof component !== 'object') {
          throw new Error(`Component is not an object: ${typeof component}`);
        }
        if (!component.render && !component.setup && !component.template) {
          console.warn('Invalid Vue component:', component);
        }
        previewComponent.value = markRaw(component);
        if (perf.enabled && import.meta.dev) {
          console.log(
            `[Extension Perf] Preview total: ${(performance.now() - totalStart).toFixed(1)}ms`
          );
        }
      } catch (loadError: any) {
        throw new Error(`Failed to load component: ${loadError?.message || loadError}`);
      }
    } else {
      throw new Error(previewApiError.value?.message || 'Failed to compile extension');
    }
  } catch (error: any) {
    previewError.value = error?.data?.message || error?.response?.data?.message || error?.message || 'Failed to compile extension';
    console.error('Preview error:', error);
  } finally {
    previewLoading.value = false;
  }
}
</script>

<style scoped>
.extension-preview-container {
  isolation: isolate;
}
</style>

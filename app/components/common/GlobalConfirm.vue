<script setup lang="ts">
import type { DialogFooterAction } from '~/types/ui';

const { isVisible, options, onCancel, onConfirm } = useConfirm();

watch(
  () => isVisible.value,
  (newVal) => {
    if (!newVal) onCancel();
  }
);

const resolvedTone = computed(() => {
  if (options.value.tone) {
    return options.value.tone;
  }
  const text = options.value.confirmText?.toLowerCase() || '';
  if (text.includes('delete') || text.includes('remove') || text.includes('destroy')) {
    return 'danger';
  }
  return 'primary';
});

const isUnsavedChanges = computed(() => {
  if (options.value.variant === 'unsaved') {
    return true;
  }
  if (options.value.variant === 'default') {
    return false;
  }
  const title = options.value.title?.toLowerCase() || '';
  const content = options.value.content?.toLowerCase() || '';
  const confirmText = options.value.confirmText?.toLowerCase() || '';
  return (
    title.includes('unsaved') ||
    title.includes('discard') ||
    (content.includes('unsaved') && confirmText.includes('discard'))
  );
});

const cancelAction = computed<DialogFooterAction>(() => ({
  label: options.value.cancelText,
  ...(options.value.cancelText?.toLowerCase() === 'keep editing' ? { tone: 'primary' as const } : {}),
  onClick: onCancel,
}));

const handleKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Enter' && isVisible.value) {
    const active = document.activeElement;
    if (
      active instanceof HTMLElement &&
      (active.tagName === 'BUTTON' || active.tagName === 'A' || active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')
    ) {
      return;
    }
    e.preventDefault();
    onConfirm();
  }
};

onMounted(() => {
  window.addEventListener('keydown', handleKeydown);
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown);
});
</script>

<template>
  <CommonUnsavedChangesModal
    v-if="isUnsavedChanges"
    v-model="isVisible"
    :title="options.title"
    :content="options.content"
    :cancel-label="options.cancelText"
    :discard-label="options.confirmText"
    @discard="onConfirm"
  />
  <CommonModal
    v-else
    v-model:open="isVisible"
    :ui="{
      overlay: 'z-[150]',
      content: 'z-[150]',
    }"
    :cancel-action="cancelAction"
    :primary-action="{
      label: options.confirmText,
      tone: resolvedTone,
      onClick: onConfirm,
    }"
  >
      <template #header>
        <div class="flex items-center justify-between w-full">
          <div class="text-lg font-semibold">{{ options.title }}</div>
        </div>
      </template>
      <template #body>
        <div class="space-y-4 min-w-0">
          <p class="text-sm text-[var(--text-secondary)] text-center break-words min-w-0" :title="options.content">
            {{ options.content }}
          </p>
        </div>
      </template>
    </CommonModal>
</template>

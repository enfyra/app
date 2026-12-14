<script setup lang="ts">
const props = defineProps<{
  count: number;
  onDelete: () => unknown;
  onClear?: () => void;
  label?: string;
  loading?: boolean;
}>();

const pending = ref(false);

async function deleteSelected() {
  if (pending.value || props.loading || props.count < 1) return;
  pending.value = true;
  try {
    await props.onDelete();
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <div class="flex shrink-0 items-center gap-1.5" role="group" aria-label="Selected row actions">
    <UBadge
      v-if="count > 0"
      color="neutral"
      variant="soft"
      size="sm"
      :label="`${count} selected`"
      class="shrink-0 tabular-nums"
    />
    <UButton
      icon="lucide:trash-2"
      color="error"
      variant="outline"
      size="sm"
      square
      :aria-label="label || 'Delete selected records'"
      :loading="pending || loading"
      :disabled="pending || loading || count < 1"
      @click="deleteSelected"
    />
    <UButton
      v-if="onClear"
      type="button"
      icon="lucide:x"
      color="neutral"
      variant="ghost"
      size="sm"
      square
      aria-label="Clear selection"
      :disabled="pending || loading || count < 1"
      @click="onClear"
    />
  </div>
</template>

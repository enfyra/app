<template>
  <div class="flex items-center gap-2">
    <UInput
      :model-value="modelValue || ''"
      v-bind="placeholder === undefined ? {} : { placeholder }"
      :disabled="disabled"
      class="flex-1 font-mono text-sm"
      readonly
    />
    <UButton
      v-if="!isPrimary"
      type="button"
      icon="lucide:refresh-cw"
      color="primary"
      variant="solid"
      size="lg"
      :disabled="disabled"
      @click="generateNewUuid"
      title="Generate new UUID"
    />
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    modelValue?: string;
    placeholder?: string;
    disabled?: boolean;
    isPrimary?: boolean;
  }>(),
  {
    disabled: false,
    isPrimary: false,
  }
);

const emit = defineEmits<{
  "update:modelValue": [value: string];
}>();

function createRandomUuidV4(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function generateNewUuid() {
  if (props.disabled) return;
  emit("update:modelValue", createRandomUuidV4());
}
</script>

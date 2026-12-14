<template>
  <UInput
    :model-value="rawInput"
    :placeholder="placeholder"
    class="w-full min-w-0 min-h-8"
    @update:model-value="handleArrayInput"
    @focus="isFocused = true"
    @blur="handleBlur"
  />
</template>

<script setup lang="ts">
import { parseArrayValue, getArrayPlaceholder } from '~/utils/common/filter/filter-helpers';

const props = defineProps<{
  modelValue: any[];
  fieldType: string;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: any[]];
}>();

const isFocused = ref(false);
const rawInput = ref('');

function formatModelValue(value: unknown): string {
  return Array.isArray(value) ? value.join(', ') : '';
}

watch(
  () => props.modelValue,
  (nextValue) => {
    if (!isFocused.value) {
      rawInput.value = formatModelValue(nextValue);
    }
  },
  { immediate: true, deep: true },
);

const placeholder = computed(() => {
  return getArrayPlaceholder(props.fieldType);
});

function handleArrayInput(value: string) {
  rawInput.value = value;
  const parsedValues = parseArrayValue(value, props.fieldType);
  emit('update:modelValue', parsedValues);
}

function handleBlur() {
  isFocused.value = false;
  rawInput.value = formatModelValue(props.modelValue);
}
</script>

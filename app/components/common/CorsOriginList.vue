<template>
  <CommonOriginList ref="originListRef" kind="cors" />
</template>

<script setup lang="ts">
const originListRef = ref<{ refresh?: () => Promise<unknown>; loading?: boolean } | null>(null);

defineExpose({
  refresh: () => originListRef.value?.refresh?.(),
  loading: computed(() => Boolean(originListRef.value?.loading)),
});
</script>

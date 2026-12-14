<template>
  <div class="flex min-w-0 items-center justify-between w-full">
    <div class="flex items-center gap-1.5 md:gap-3 min-w-0 flex-1">
      <template v-for="action in leftActions" :key="action.key || action.id">
        <PermissionGate v-bind="action.permission === undefined ? {} : { condition: action.permission }">
          <component
            v-if="action.component"
            :is="action.component"
            v-bind="action.props"
          />

          <UButton
            v-else
            v-bind="{ ...getHeaderActionButtonProps(action), ...getHeaderActionLinkProps(action) }"
            :variant="resolveHeaderActionVariant(action, { fallback: 'soft', shaped: !isDesktop })"
            :color="
              (isRef(action.color) ? unref(action.color) : action.color) ||
              'neutral'
            "
            :size="action.size || (isMobile ? 'sm' : 'md')"
            :loading-auto="true"
            :square="isHeaderActionIconOnly(action)"
            @click="handleHeaderActionClick(action)"
            :class="getHeaderActionButtonClass(action)"
            :aria-label="action.ariaLabel || (isRef(action.label) ? unref(action.label) : action.label) || action.id"
          />
        </PermissionGate>
      </template>
    </div>

    <LayoutHeaderActions />
  </div>
</template>

<script setup lang="ts">
import type { HeaderAction } from "~/types/ui";

const route = useRoute();
const { isMobile, isDesktop } = useScreen();
const { headerActions } = useHeaderActionRegistry();

const leftActions = computed(() => {
  const currentPath = route.path;
  return headerActions.value.filter((a) => {
    if (!a || a.side !== 'left') return false;
    if (a.hideOn?.some((path) => currentPath.startsWith(path))) return false;
    if (a.showOn && !a.showOn.some((path) => currentPath.startsWith(path))) return false;
    const showValue =
      a.show === undefined
        ? true
        : isRef(a.show)
        ? unref(a.show)
        : a.show;
    return Boolean(showValue);
  });
});

function handleHeaderActionClick(action: HeaderAction) {
  if (action.submit) {
    return action.submit();
  }
  return action.onClick?.();
}
</script>

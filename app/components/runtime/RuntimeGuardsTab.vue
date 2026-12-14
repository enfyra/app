<script setup lang="ts">
import { h } from 'vue';
import type { ColumnDef } from '@tanstack/vue-table';

type GuardAlert = {
  id: number;
  scope: 'ip' | 'user' | 'route';
  scopeKey: string;
  routePath: string;
  method: string;
  errorCode: string;
  guardName: string;
  createdAt: string;
};

type RuntimeMetricsViewModel = ReturnType<typeof useRuntimeMetrics>;

const props = withDefaults(defineProps<{ runtime: RuntimeMetricsViewModel; active?: boolean }>(), {
  active: true,
});
const hasLoaded = ref(false);

const { data, pending, execute } = useApi<{ data: GuardAlert[] }>(
  () => '/enfyra_guard_alert',
  {
    query: () => ({
      fields: ['id', 'scope', 'scopeKey', 'routePath', 'method', 'errorCode', 'guardName', 'createdAt'],
      sort: '-createdAt',
      limit: 50,
    }),
    disableErrorPage: true,
  },
);

const alerts = computed<GuardAlert[]>(() => data.value?.data ?? []);

const grouped = computed(() => {
  const map = new Map<string, { scopeKey: string; scope: string; count: number; latest: GuardAlert }>();
  for (const alert of alerts.value) {
    const key = `${alert.scope}:${alert.scopeKey}`;
    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      map.set(key, { scopeKey: alert.scopeKey, scope: alert.scope, count: 1, latest: alert });
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count);
});

const scopeColor: Record<string, string> = {
  ip: 'text-[var(--state-warning-soft-text)]',
  user: 'text-[var(--state-info-soft-text)]',
  route: 'text-[var(--state-primary-soft-text)]',
};

const errorCodeBadge: Record<string, string> = {
  RATE_LIMIT_EXCEEDED: 'bg-[var(--badge-warning-soft-bg)] text-[var(--badge-warning-soft-text)] ring-1 ring-inset ring-[var(--badge-warning-soft-border)]',
  IP_NOT_ALLOWED: 'bg-[var(--badge-danger-soft-bg)] text-[var(--badge-danger-soft-text)] ring-1 ring-inset ring-[var(--badge-danger-soft-border)]',
  IP_BLOCKED: 'bg-[var(--badge-danger-soft-bg)] text-[var(--badge-danger-soft-text)] ring-1 ring-inset ring-[var(--badge-danger-soft-border)]',
};

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ago`;
}

const columns: ColumnDef<GuardAlert>[] = [
  { id: 'time', header: 'Time', cell: ({ row }) => h('span', { class: 'whitespace-nowrap text-[var(--text-tertiary)]' }, timeAgo(row.original.createdAt)) },
  { id: 'scope', header: 'Scope', cell: ({ row }) => h('span', { class: ['font-medium', scopeColor[row.original.scope]] }, row.original.scope) },
  { id: 'subject', header: 'Subject', cell: ({ row }) => h('span', { class: 'font-mono text-xs' }, row.original.scopeKey) },
  { id: 'route', header: 'Route', cell: ({ row }) => h('span', { class: 'text-xs' }, row.original.routePath) },
  { id: 'method', header: 'Method', cell: ({ row }) => h('span', { class: 'rounded bg-[var(--surface-nested)] px-1.5 py-0.5 text-xs font-medium' }, row.original.method) },
  { id: 'error', header: 'Error', cell: ({ row }) => h('span', { class: ['rounded-full px-2 py-0.5 text-xs font-medium', errorCodeBadge[row.original.errorCode] ?? 'bg-[var(--badge-neutral-soft-bg)] text-[var(--badge-neutral-soft-text)] ring-1 ring-inset ring-[var(--badge-neutral-soft-border)]'] }, row.original.errorCode) },
  { id: 'guard', header: 'Guard', cell: ({ row }) => h('span', { class: 'text-xs text-[var(--text-secondary)]' }, row.original.guardName) },
];

watch(
  () => props.active,
  (isActive) => {
    if (isActive && !hasLoaded.value) {
      hasLoaded.value = true;
      void execute();
    }
  },
  { immediate: true },
);
</script>

<template>
  <CommonAnimatedGrid grid-class="grid gap-4">
    <!-- Repeated offenders summary -->
    <section v-if="grouped.length > 0" class="surface-card rounded-lg p-4">
      <div class="mb-3 flex items-center justify-between">
        <div class="font-medium text-[var(--text-primary)]">Repeated Offenders</div>
        <span class="text-xs text-[var(--text-tertiary)]">grouped by scope + subject</span>
      </div>
      <div class="space-y-2">
        <div
          v-for="entry in grouped.filter(g => g.count > 1)"
          :key="`${entry.scope}:${entry.scopeKey}`"
          class="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-default)] px-3 py-2"
        >
          <div class="flex items-center gap-2">
            <span class="text-sm font-mono" :class="scopeColor[entry.scope]">{{ entry.scopeKey }}</span>
            <span class="text-xs text-[var(--text-tertiary)]">{{ entry.latest.guardName }}</span>
          </div>
          <span class="rounded-full bg-[var(--badge-danger-soft-bg)] px-2 py-0.5 text-xs font-medium text-[var(--badge-danger-soft-text)] ring-1 ring-inset ring-[var(--badge-danger-soft-border)]">
            {{ entry.count }} hits
          </span>
        </div>
        <div v-if="grouped.filter(g => g.count > 1).length === 0" class="text-sm text-[var(--text-tertiary)]">
          No repeated offenders in current window
        </div>
      </div>
    </section>

    <!-- Recent alerts table -->
    <DataTable
      header-name="Recent rejections"
      :data="alerts"
      :columns="columns"
      :loading="pending"
      :reload="() => execute()"
      :reload-loading="pending"
    >
      <template #empty><CommonEmptyState variant="naked" title="No guard rejections recorded" icon="lucide:shield" size="sm" /></template>
    </DataTable>
  </CommonAnimatedGrid>
</template>

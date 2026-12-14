import { io, type Socket } from 'socket.io-client';

import { ENFYRA_SOCKET_AUTH_ERROR } from '~/constants/enfyra';
import { invalidatePackageVersionCache } from '~/composables/dynamic/packages';
import type {
  RedisAdminKeyFilter,
  RedisAdminKeyDetail,
  RedisAdminKeysResponse,
  RedisAdminOverview,
  RuntimeMetricsClusterPayload,
} from '~/types/runtime-monitor';
import { runtimeCacheFlowLabel } from '~/utils/runtime-monitor/cache';

type ReloadPayload = {
  flow: string;
  status: 'pending' | 'done' | 'failed';
  steps?: string[];
  reloadId?: string;
  instanceId?: string;
};

type ActiveReload = {
  key: string;
  flow: string;
  steps: string[];
  startedAt: number;
  instanceId?: string;
};

type RedisSocketResponse<T> = {
  success: boolean;
  data?: T;
  error?: { message?: string };
};

let socket: Socket | null = null;
let runtimeMonitorConsumers = 0;

export const activeReloads = ref<ActiveReload[]>([]);
export const reloadDoneCountdown = ref(0);
export const reloadFailureMessage = ref<string | null>(null);
export const reloadTimeoutMessage = ref<string | null>(null);
export const redisAdminOverview = ref<RedisAdminOverview | null>(null);
export const redisAdminOverviewUpdatedAt = ref<number | null>(null);
export const redisAdminKeyChange = ref<any | null>(null);

const isReloadingRef = computed(() => activeReloads.value.length > 0);
const showReloadBannerRef = computed(
  () =>
    activeReloads.value.length > 0 ||
    reloadDoneCountdown.value > 0 ||
    reloadFailureMessage.value !== null ||
    reloadTimeoutMessage.value !== null,
);
const reloadLabelsRef = computed(() =>
  activeReloads.value.map((r) => runtimeCacheFlowLabel(r.flow)),
);

export const isReloading = isReloadingRef;
export const showReloadBanner = showReloadBannerRef;
export const reloadLabels = reloadLabelsRef;

let reloadDoneTimer: ReturnType<typeof setTimeout> | null = null;
let countdownInterval: ReturnType<typeof setInterval> | null = null;
let staleReloadInterval: ReturnType<typeof setInterval> | null = null;

const RELOAD_STALE_MS = 45_000;

export function stopAdminSocketReconnectOnAuthError(
  currentSocket: Socket | null,
  err: Error,
) {
  if (err?.message !== ENFYRA_SOCKET_AUTH_ERROR || !currentSocket) {
    return false;
  }

  const manager = currentSocket.io as any;
  if (typeof manager?.reconnection === 'function') {
    manager.reconnection(false);
  } else if (manager?.opts) {
    manager.opts.reconnection = false;
  }
  currentSocket.disconnect();
  return true;
}

function clearReloadTimers() {
  if (reloadDoneTimer) {
    clearTimeout(reloadDoneTimer);
    reloadDoneTimer = null;
  }
  if (countdownInterval) {
    clearInterval(countdownInterval);
    countdownInterval = null;
  }
}

function stopStaleReloadPruner() {
  if (staleReloadInterval) {
    clearInterval(staleReloadInterval);
    staleReloadInterval = null;
  }
}

function pruneStaleReloads() {
  const now = Date.now();
  const before = activeReloads.value.length;
  activeReloads.value = activeReloads.value.filter(
    (reload) => now - reload.startedAt < RELOAD_STALE_MS,
  );
  if (activeReloads.value.length === 0) {
    stopStaleReloadPruner();
    if (before > 0) {
      reloadDoneCountdown.value = 0;
      clearReloadTimers();
      reloadTimeoutMessage.value =
        'Reload timed out. Check Admin Logs or refresh the page.';
    }
  }
}

function ensureStaleReloadPruner() {
  if (staleReloadInterval) return;
  staleReloadInterval = setInterval(pruneStaleReloads, 5_000);
}

export function dismissReloadBanner() {
  activeReloads.value = [];
  reloadDoneCountdown.value = 0;
  reloadFailureMessage.value = null;
  reloadTimeoutMessage.value = null;
  clearReloadTimers();
  stopStaleReloadPruner();
}

export function markReloadFailed(key: string) {
  activeReloads.value = activeReloads.value.filter((reload) => reload.key !== key);
  if (activeReloads.value.length === 0) {
    stopStaleReloadPruner();
  }
  reloadDoneCountdown.value = 0;
  reloadTimeoutMessage.value = null;
  clearReloadTimers();
  reloadFailureMessage.value =
    'The saved configuration was not activated. Check Admin Logs before continuing.';
}

function startDoneCountdown() {
  clearReloadTimers();
  reloadDoneCountdown.value = 5;
  countdownInterval = setInterval(() => {
    reloadDoneCountdown.value--;
    if (reloadDoneCountdown.value <= 0) {
      if (countdownInterval) {
        clearInterval(countdownInterval);
        countdownInterval = null;
      }
    }
  }, 1000);
  reloadDoneTimer = setTimeout(() => {
    reloadDoneCountdown.value = 0;
    reloadDoneTimer = null;
  }, 5000);
}

export function useAdminSocket() {
  if (!socket) {
    const notify = useNotify();
    const schema = useSchema();
    const tableCatalog = useTableCatalog();
    const routes = useRoutes();
    const menuApi = useMenuApi();
    const dynamicComponent = useDynamicComponent();
    const { loadGlobalExtensions } = useGlobalExtensions();

    socket = io('/ws/enfyra-admin', {
      path: '/ws/socket.io',
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 2000,
      reconnectionDelayMax: 30_000,
    });

    socket.on('connect', () => {
      if (runtimeMonitorConsumers > 0) socket?.emit('$system:runtime:subscribe', {});
    });

    const shouldToastConnection = () => {
      if (typeof document === 'undefined') return true;
      if (document.visibilityState !== 'visible') return false;
      if (typeof document.hasFocus === 'function' && !document.hasFocus()) return false;
      return true;
    };

    socket.on('connect_error', (err: Error) => {
      if (stopAdminSocketReconnectOnAuthError(socket, err)) {
        socket = null;
        return;
      }
      if (!shouldToastConnection()) return;
      console.error('Connection error:', err);
    });

    socket.on('$system:reload', async (data: ReloadPayload) => {
      const flow = data?.flow;
      if (!flow) return;
      const key = data.reloadId || `${data.instanceId || 'default'}:${flow}`;

      if (data.status === 'pending') {
        reloadDoneCountdown.value = 0;
        reloadTimeoutMessage.value = null;
        clearReloadTimers();
        if (!activeReloads.value.some((r) => r.key === key)) {
          activeReloads.value = [
            ...activeReloads.value,
            {
              key,
              flow,
              steps: data.steps ?? [flow],
              startedAt: Date.now(),
              ...(data.instanceId === undefined ? {} : { instanceId: data.instanceId }),
            },
          ];
        }
        ensureStaleReloadPruner();
        return;
      }

      if (data.status === 'failed') {
        markReloadFailed(key);
        notify.error(
          'Runtime cache reload failed',
          reloadFailureMessage.value ?? undefined,
        );
        return;
      }

      if (data.status === 'done') {
        const entry = activeReloads.value.find((r) => r.key === key);
        const steps = entry?.steps ?? data.steps ?? [flow];

        const needsSchema = steps.includes('metadata') || steps.includes('graphql');
        const needsRoutes = steps.includes('metadata') || steps.includes('route');
        const needsMenus = steps.includes('metadata') || steps.includes('menu');
        const needsExtensions = steps.includes('extension') || steps.includes('menu');
        const needsStorageConfigs = steps.includes('storage') || steps.includes('storage_config') || steps.includes('enfyra_storage_config');

        if (needsSchema) {
          schema.invalidateSchemas();
          tableCatalog.invalidateTableCatalog();
        }
        if (needsStorageConfigs) useGlobalState().invalidateStorageConfigs();
        if (needsExtensions) {
          invalidatePackageVersionCache();
          dynamicComponent.invalidateExtensionCache({ reason: 'updated' });
        }

        const tasks: Array<Promise<unknown>> = [];
        if (needsRoutes) tasks.push(routes.loadRoutes());
        if (needsMenus) {
          tasks.push(
            menuApi.fetchMenuDefinitions().then(() => useMenuInit({ reset: true })),
          );
        }
        if (needsExtensions) {
          tasks.push(loadGlobalExtensions({ forceReload: true }));
        }
        if (tasks.length > 0) {
          await Promise.all(tasks);
        }

        activeReloads.value = activeReloads.value.filter((r) => r.key !== key);

        if (activeReloads.value.length === 0) {
          stopStaleReloadPruner();
          reloadTimeoutMessage.value = null;
          startDoneCountdown();
        }
      }
    });

    socket.on('$system:redis:overview', (data: RedisAdminOverview) => {
      redisAdminOverview.value = data;
      redisAdminOverviewUpdatedAt.value = Date.now();
    });

    socket.on('$system:redis:key:changed', (data: any) => {
      redisAdminKeyChange.value = {
        ...data,
        receivedAt: Date.now(),
      };
    });

    socket.on('$system:redis:error', (data: { message?: string }) => {
      notify.error('Redis read failed', data?.message || 'Redis admin socket request failed');
    });

  }

  function redisRequest<T>(event: string, payload: Record<string, any> = {}) {
    return new Promise<T>((resolve, reject) => {
      if (!socket) {
        reject(new Error('Admin socket is not connected'));
        return;
      }
      const timer = setTimeout(() => {
        reject(new Error('Redis admin socket request timed out'));
      }, 30000);
      socket.emit(event, payload, (response: RedisSocketResponse<T>) => {
        clearTimeout(timer);
        if (!response?.success) {
          reject(new Error(response?.error?.message || 'Redis admin socket request failed'));
          return;
        }
        resolve(response.data as T);
      });
    });
  }

  async function loadRedisOverview() {
    const overview = await redisRequest<RedisAdminOverview>('$system:redis:overview:get');
    redisAdminOverview.value = overview;
    redisAdminOverviewUpdatedAt.value = Date.now();
    return overview;
  }

  function loadRedisKeys(payload: { sessionId?: string; page?: number; cursor?: string; pattern?: string; count?: number; filter?: RedisAdminKeyFilter }) {
    return redisRequest<RedisAdminKeysResponse>('$system:redis:keys:list', payload);
  }

  function loadRedisKey(payload: { key: string; limit?: number }) {
    return redisRequest<RedisAdminKeyDetail>('$system:redis:key:get', payload);
  }

  function subscribeRuntimeMonitor() {
    runtimeMonitorConsumers++;
    if (runtimeMonitorConsumers === 1 && socket?.connected) {
      socket.emit('$system:runtime:subscribe', {});
    }
    let stopped = false;
    return () => {
      if (stopped) return;
      stopped = true;
      runtimeMonitorConsumers--;
      if (runtimeMonitorConsumers === 0 && socket?.connected) {
        socket.emit('$system:runtime:unsubscribe', {});
      }
    };
  }

  function loadRuntimeMetrics(signal: AbortSignal) {
    return new Promise<RuntimeMetricsClusterPayload>((resolve, reject) => {
      if (!socket?.connected || signal.aborted) {
        reject(new Error('Admin socket is not connected'));
        return;
      }
      let settled = false;
      const finish = (error?: Error, data?: RuntimeMetricsClusterPayload) => {
        if (settled) return;
        settled = true;
        signal.removeEventListener('abort', abort);
        if (error) reject(error);
        else resolve(data!);
      };
      const abort = () => finish(new Error('Runtime metrics request cancelled'));
      signal.addEventListener('abort', abort, { once: true });
      socket.timeout(10000).volatile.emit('$system:runtime:metrics:get', {}, (error: Error | null, response?: RedisSocketResponse<RuntimeMetricsClusterPayload>) => {
        if (error) {
          finish(new Error('Runtime metrics request timed out'));
          return;
        }
        if (!response?.success || !response.data || !Array.isArray(response.data.instances)) {
          finish(new Error(response?.error?.message || 'Runtime metrics request failed'));
          return;
        }
        finish(undefined, response.data);
      });
    });
  }

  return {
    adminSocket: socket,
    activeReloads,
    isReloading,
    showReloadBanner,
    loadRuntimeMetrics,
    subscribeRuntimeMonitor,
    redisAdminOverview,
    redisAdminOverviewUpdatedAt,
    redisAdminKeyChange,
    loadRedisOverview,
    loadRedisKeys,
    loadRedisKey,
  };
}

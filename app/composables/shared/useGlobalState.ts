import type { ApiError } from '~/types/api';
import type { GlobalAppPackage, GlobalSettings, GlobalStorageConfig, RecordListResponse } from '~/types/global-state';
import { invalidatePackageVersionCache } from '~/composables/dynamic/packages';

const ROUTE_LOADING_DELAY_MS = 180;
let routeLoadingDelayTimer: ReturnType<typeof setTimeout> | null = null;

export const useGlobalState = () => {
  const settings = useState<GlobalSettings>("global:settings", () => ({}));
  const storageConfigs = useState<GlobalStorageConfig[]>("global:storage:configs", () => []);
  const storageConfigsFetched = useState<boolean>("global:storage:configs:fetched", () => false);
  const storageConfigsPending = useState<boolean>("global:storage:configs:pending", () => false);
  const storageConfigsError = useState<ApiError | null>("global:storage:configs:error", () => null);
  const appPackages = useState<GlobalAppPackage[]>("global:app:packages", () => []);
  const packageCacheState = useState<Map<string, unknown>>("global:app:packages:cache", () => new Map());
  const packageCacheTimestamp = useState<number>("global:app:packages:cache:timestamp", () => 0);

  const sidebarVisible = useState<boolean>(
    "global:sidebar:visible",
    () => true
  );
  const sidebarCollapsed = useState<boolean>(
    "global:sidebar:collapsed",
    () => false
  );
  const routeLoading = useState<boolean>("global:route:loading", () => false);
  const routeLoadingGeneration = useState<number>("global:route:loading:generation", () => 0);
  const routeLoadingVisible = useState<boolean>("global:route:loading:visible", () => false);

  const fileUpdateTimestamp = useState<Record<string, number>>(
    "global:file:update:timestamp",
    () => ({})
  );
  const GLOBAL_STORAGE_CONFIG_FIELDS = [
    "id",
    "name",
    "type",
    "isEnabled",
    "isDefault",
  ].join(",");
  const GLOBAL_APP_PACKAGE_FIELDS = [
    "id",
    "name",
    "version",
    "isEnabled",
    "type",
  ].join(",");

  let settingsApi: ReturnType<typeof useApi<RecordListResponse<GlobalSettings>>> | null = null;
  let storageConfigsApi: ReturnType<typeof useApi<RecordListResponse<GlobalStorageConfig>>> | null = null;
  let appPackagesApi: ReturnType<typeof useApi<RecordListResponse<GlobalAppPackage>>> | null = null;

  function getSettingsApi() {
    settingsApi ??= useApi<RecordListResponse<GlobalSettings>>(() => "/enfyra_setting", {
      query: {
        fields: "*,defaultPage.*",
        limit: 0,
      },
      errorContext: "Fetch Settings",
    });
    return settingsApi;
  }

  function getStorageConfigsApi() {
    storageConfigsApi ??= useApi<RecordListResponse<GlobalStorageConfig>>(() => "/enfyra_storage_config", {
      query: {
        fields: GLOBAL_STORAGE_CONFIG_FIELDS,
        limit: 0,
        sort: "-createdAt",
        filter: {
          isEnabled: {
            _eq: true,
          },
        }
      },
      errorContext: "Fetch Storage Configs",
    });
    return storageConfigsApi;
  }

  function getAppPackagesApi() {
    appPackagesApi ??= useApi<RecordListResponse<GlobalAppPackage>>(() => "/enfyra_package", {
      query: {
        fields: GLOBAL_APP_PACKAGE_FIELDS,
        limit: 0,
        filter: {
          type: {
            _eq: "App",
          },
        }
      },
      errorContext: "Fetch App Packages",
    });
    return appPackagesApi;
  }

  async function fetchSetting() {
    const api = getSettingsApi();
    const response = await api.execute();
    if (!response) return null;
    settings.value = api.data.value?.data[0] || {};
    return response;
  }

  async function fetchStorageConfigs() {
    const api = getStorageConfigsApi();
    storageConfigsPending.value = true;
    storageConfigsError.value = null;
    try {
      const response = await api.execute();
      storageConfigsError.value = api.error.value;
      if (!response) {
        storageConfigsFetched.value = false;
        return null;
      }
      storageConfigs.value = api.data.value?.data || [];
      storageConfigsFetched.value = true;
      return response;
    } finally {
      storageConfigsPending.value = false;
    }
  }

  function invalidateStorageConfigs() {
    storageConfigsFetched.value = false;
  }

  async function fetchAppPackages() {
    const api = getAppPackagesApi();
    await api.execute();
    appPackages.value = api.data.value?.data || [];
    packageCacheState.value.clear();
    packageCacheTimestamp.value = Date.now();
    invalidatePackageVersionCache();
  }

  function clearPackageCache() {
    packageCacheState.value.clear();
    packageCacheTimestamp.value = Date.now();
    invalidatePackageVersionCache();
  }

  function toggleSidebar() {
    sidebarVisible.value = !sidebarVisible.value;
  }

  function setSidebarVisible(visible: boolean) {
    sidebarVisible.value = visible;
  }

  function toggleSidebarCollapsed() {
    sidebarCollapsed.value = !sidebarCollapsed.value;
  }

  function setSidebarCollapsed(collapsed: boolean) {
    sidebarCollapsed.value = collapsed;
  }

  function cancelRouteLoadingDelay() {
    if (routeLoadingDelayTimer) {
      clearTimeout(routeLoadingDelayTimer);
      routeLoadingDelayTimer = null;
    }
  }

  function scheduleRouteLoadingVisible() {
    if (routeLoadingVisible.value || routeLoadingDelayTimer) return;
    routeLoadingDelayTimer = setTimeout(() => {
      routeLoadingDelayTimer = null;
      if (routeLoading.value) {
        routeLoadingVisible.value = true;
      }
    }, ROUTE_LOADING_DELAY_MS);
  }

  function setRouteLoading(loading: boolean) {
    routeLoadingGeneration.value += 1;
    routeLoading.value = loading;
    if (loading) {
      scheduleRouteLoadingVisible();
    } else {
      cancelRouteLoadingDelay();
      routeLoadingVisible.value = false;
    }
  }

  function beginRouteLoading() {
    const generation = routeLoadingGeneration.value + 1;
    routeLoadingGeneration.value = generation;
    routeLoading.value = true;
    scheduleRouteLoadingVisible();

    return () => {
      if (routeLoadingGeneration.value !== generation) return;
      routeLoading.value = false;
      cancelRouteLoadingDelay();
      routeLoadingVisible.value = false;
    };
  }
  
  const MAX_FILE_TIMESTAMPS = 100;

  function updateFileTimestamp(fileId: string) {
    const current = { ...fileUpdateTimestamp.value, [fileId]: Date.now() };
    const keys = Object.keys(current);
    if (keys.length > MAX_FILE_TIMESTAMPS) {
      keys.slice(0, keys.length - MAX_FILE_TIMESTAMPS).forEach(k => delete current[k]);
    }
    fileUpdateTimestamp.value = current;
  }
  
  function getFileTimestamp(fileId: string): number {
    return fileUpdateTimestamp.value[fileId] || 0;
  }

  return {
    settings,
    fetchSetting,
    storageConfigs,
    storageConfigsFetched,
    storageConfigsPending,
    storageConfigsError,
    fetchStorageConfigs,
    invalidateStorageConfigs,
    appPackages,
    fetchAppPackages,
    packageCacheState,
    packageCacheTimestamp,
    clearPackageCache,
    sidebarVisible,
    sidebarCollapsed,
    routeLoading,
    routeLoadingVisible,
    toggleSidebar,
    setSidebarVisible,
    toggleSidebarCollapsed,
    setSidebarCollapsed,
    setRouteLoading,
    beginRouteLoading,
    fileUpdateTimestamp,
    updateFileTimestamp,
    getFileTimestamp,
  };
};

import { getPackages } from "./packages";

export const EXTENSION_VUE_FUNCTIONS = [
  'ref',
  'reactive',
  'computed',
  'watch',
  'watchEffect',
  'watchDeep',
  'watchSyncEffect',
  'watchPostEffect',
  'onMounted',
  'onUnmounted',
  'onBeforeMount',
  'onBeforeUnmount',
  'onUpdated',
  'onBeforeUpdate',
  'onActivated',
  'onDeactivated',
  'onErrorCaptured',
  'onRenderTracked',
  'onRenderTriggered',
  'onServerPrefetch',
  'hasInjectionContext',
  'nextTick',
  'resolveComponent',
  'resolveDirective',
  'withDirectives',
  'withModifiers',
  'h',
  'createVNode',
  'cloneVNode',
  'mergeProps',
  'isVNode',
  'defineComponent',
  'defineAsyncComponent',
  'defineProps',
  'defineEmits',
  'defineExpose',
  'withDefaults',
  'shallowRef',
  'shallowReactive',
  'shallowReadonly',
  'toRef',
  'toRefs',
  'toValue',
  'unref',
  'isRef',
  'isReactive',
  'isReadonly',
  'isProxy',
  'toRaw',
  'markRaw',
  'triggerRef',
  'customRef',
  'readonly',
  'provide',
  'inject',
  'effectScope',
  'getCurrentScope',
  'onScopeDispose',
  'useSlots',
  'useAttrs',
  'useModel',
  'useTemplateRef',
  'useId',
  'getCurrentInstance',
];

export async function setupVueGlobals(): Promise<void> {
  if (typeof window === "undefined") return;
  if ((window as any).Vue) return;

  (window as any).Vue = await import("vue");
}

export async function getVueRuntime(): Promise<any> {
  return await import("vue");
}

export function exposeVueGlobals(g: any): void {
  const vue = g.Vue || (window as any).Vue;

  EXTENSION_VUE_FUNCTIONS.forEach((fnName) => {
    g[fnName] = vue[fnName];
  });

  g.vueVersion = vue.version;
  g.Transition = vue.Transition;
  g.TransitionGroup = vue.TransitionGroup;
  g.KeepAlive = vue.KeepAlive;
  g.Teleport = vue.Teleport;
  g.Suspense = vue.Suspense;
}

export function getComposablesObject(): Record<string, any> {
  return {
    useState,
    useRoute,
    useRouter,
    useApi,
    useNotify,
    useToast,
    useSchema,
    useScreen,
    useGlobalState,
    usePermissions,
    useFilterQuery,
    useDataTableColumns,
    useAdminSocket,
    useHeaderActionRegistry,
    useSubHeaderActionRegistry,
    useAccountPanelRegistry,
    usePageHeaderRegistry,
    useMenuRegistry,
    useMenuNotificationRegistry,
    useMenuApi,
    useConfirm,
    useAuth,
    useMounted,
    useDatabase,
    useRoutes,
    useHighlight,
    useRuntimeConfig,
    navigateTo,
    useFetch,
    useAsyncData,
    useLazyFetch,
    useHead,
    useSeoMeta,
    useCookie,
    useNuxtApp,
    useColorMode,
  };
}

export function exposeComposables(g: any, composables: Record<string, any>): void {
  Object.entries(composables).forEach(([key, composable]) => {
    if (typeof composable === "function") {
      g[key] = composable;
    }
  });
}

export function exposeExtensionGlobalsToVueApp(
  vueApp: any,
  composables: Record<string, any>,
): void {
  const globalProperties = vueApp?.config?.globalProperties;
  if (!globalProperties) return;

  const g = globalThis as any;
  const vue = g.Vue || (typeof window !== "undefined" ? (window as any).Vue : null);

  EXTENSION_VUE_FUNCTIONS.forEach((fnName) => {
    const value = vue?.[fnName];
    if (typeof value === "function") {
      globalProperties[fnName] = value;
    }
  });

  Object.entries(composables).forEach(([key, composable]) => {
    if (typeof composable === "function") {
      globalProperties[key] = composable;
    }
  });
}

export function setupPackagesGlobal(g: any): void {
  if (!g.packages) {
    g.packages = {};
    if (typeof window !== "undefined") {
      (window as any).packages = g.packages;
    }
  }

  if (!g.getPackages) {
    g.getPackages = (packageNames?: string[]) => getPackages(packageNames);
    if (typeof window !== "undefined") {
      (window as any).getPackages = g.getPackages;
    }
  }
}

export async function executeScriptInWindow(compiledCode: string, extensionName: string): Promise<any> {
  delete (window as any)[extensionName];

  const script = document.createElement("script");
  script.textContent = compiledCode;
  script.type = "text/javascript";

  document.head.appendChild(script);
  const component = (window as any)[extensionName];
  await new Promise((resolve) => setTimeout(resolve, 10));
  document.head.removeChild(script);

  return component;
}

export function findComponentInWindow(extensionName: string): any {
  const component = (window as any)[extensionName];

  if (!component) {
    const availableExtensions = Object.keys(window as any).filter(
      (k) =>
        k.startsWith(extensionName) ||
        k.startsWith(extensionName.toLowerCase())
    );
    throw new Error(
      `Component "${extensionName}" not found. Expected exact match for extension "${extensionName}". Available extensions: ${availableExtensions.join(", ")}`
    );
  }

  return component;
}

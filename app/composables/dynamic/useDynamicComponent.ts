import { markRaw, defineComponent, onMounted, onUnmounted, h } from "vue";

import { useExtensionPerf } from "./useExtensionPerf";
import { getPackages, detectPackages } from "./packages";
import {
  isComponentCached,
  getCachedComponent,
  setCachedComponent,
  clearCache,
  getCacheStats,
  getCachedExtensionMeta,
  setCachedExtensionMeta,
  extensionCacheInvalidation,
  invalidateExtensionCache,
  isExtensionInvalidationMatch,
  incrementCacheHits,
  incrementCacheMisses,
  getExtensionCacheGeneration,
} from "./cache";
import {
  setupVueGlobals,
  getVueRuntime,
  exposeVueGlobals,
  getComposablesObject,
  exposeComposables,
  exposeExtensionGlobalsToVueApp,
  setupPackagesGlobal,
  executeScriptInWindow,
  findComponentInWindow
} from "./runtime";
import type { PreviewState } from "./types";
import type { ExtensionPreparationOptions } from "~/types/extension-loading";

const componentLoadPromises = new Map<string, { promise: Promise<any>; promote: () => void }>();
const extensionStyleRefCounts = new Map<string, number>();
let registryModulePromise: Promise<typeof import("./registry")> | null = null;

function loadExtensionRegistry() {
  registryModulePromise ??= import("./registry");
  return registryModulePromise;
}

function buildComponentLoadKey(extensionName: string, updatedAt?: string | Date): string {
  return `${extensionName}:${updatedAt ? new Date(updatedAt).getTime() : "latest"}`;
}

function wrapWithCssLifecycle(
  component: any,
  extensionName: string,
): any {
  const extensionCss = component.__extensionCss;
  if (!extensionCss) return component;

  delete component.__extensionCss;

  return markRaw(
    defineComponent({
      name: `ExtCss_${extensionName}`,
      components: component.components,
      setup(_props, { attrs, slots }) {
        const styleId = `ext-style-${extensionName}`;
        const scopeValue = `ext-${extensionName}`;

        onMounted(() => {
          const nextCount = (extensionStyleRefCounts.get(styleId) ?? 0) + 1;
          extensionStyleRefCounts.set(styleId, nextCount);
          if (!document.getElementById(styleId)) {
            const s = document.createElement("style");
            s.id = styleId;
            s.textContent = `@layer enfyra-extensions {\n@scope ([data-enfyra-extension-scope="${scopeValue}"]) {\n${extensionCss}\n}\n}`;
            document.head.appendChild(s);
          }
        });

        onUnmounted(() => {
          const nextCount = (extensionStyleRefCounts.get(styleId) ?? 1) - 1;
          if (nextCount <= 0) {
            extensionStyleRefCounts.delete(styleId);
            document.getElementById(styleId)?.remove();
          } else {
            extensionStyleRefCounts.set(styleId, nextCount);
          }
        });

        return () => h(
          "div",
          {
            "data-enfyra-extension-scope": scopeValue,
            style: { display: "contents" },
          },
          [h(component, attrs, slots)],
        );
      },
    })
  );
}

export const useDynamicComponent = () => {
  const perf = useExtensionPerf();
  const nuxtApp = useNuxtApp();
  const loadDynamicComponent = async (
    compiledCode: string,
    extensionName: string,
    updatedAt?: string | Date,
    forceReload = false,
    originalCode?: string,
    options: ExtensionPreparationOptions = {},
  ) => {
    try {
      if (typeof window === "undefined") {
        throw new Error("Extensions can only be loaded on client-side");
      }

      if (isComponentCached(extensionName, updatedAt) && !forceReload) {
        incrementCacheHits();
        return getCachedComponent(extensionName, updatedAt);
      }

      const generation = getExtensionCacheGeneration();
      let promoted = false;
      let resumeForeground!: () => void;
      const promotion = new Promise<void>(resolve => { resumeForeground = resolve; });
      const speculative = () => !promoted && Boolean(options.speculative?.());
      const checkpoint = async () => {
        if (!promoted) await Promise.race([options.checkpoint?.(), promotion]);
        if (generation !== getExtensionCacheGeneration()) {
          throw new DOMException("Extension changed during preparation", "AbortError");
        }
      };
      const loadKey = `${generation}:${buildComponentLoadKey(extensionName, updatedAt)}`;
      const pendingLoad = componentLoadPromises.get(loadKey);
      if (pendingLoad && !forceReload) {
        incrementCacheHits();
        if (!options.speculative?.()) pendingLoad.promote();
        const component = await pendingLoad.promise;
        return component;
      }

      incrementCacheMisses();

      const loadPromise = (async () => {
        await checkpoint();
        const [{ availableComponents }] = await Promise.all([
          loadExtensionRegistry(),
          setupVueGlobals(),
          getVueRuntime(),
        ]);

        const g = globalThis as any;
        const composables = getComposablesObject();
        exposeComposables(g, composables);
        exposeVueGlobals(g);
        exposeExtensionGlobalsToVueApp(nuxtApp.vueApp, composables);

        setupPackagesGlobal(g);

        const requiredPackages = perf.timeSync("loadDynamic: detectPackages", () =>
          detectPackages(originalCode || compiledCode)
        );
        if (requiredPackages.length > 0) {
          await perf.time("loadDynamic: getPackages", () =>
            getPackages(requiredPackages, { checkpoint, speculative })
          );
        }

        await checkpoint();
        const component = await perf.time("loadDynamic: executeScript", () =>
          executeScriptInWindow(compiledCode, extensionName)
        );
        if (generation !== getExtensionCacheGeneration()) {
          if ((window as any)[extensionName] === component) delete (window as any)[extensionName];
          throw new DOMException("Extension changed during preparation", "AbortError");
        }
        findComponentInWindow(extensionName);

        if (!component || typeof component !== "object") {
          throw new Error(`Invalid component: ${component}`);
        }

        const wrappedComponent = markRaw({
          ...component,
          components: availableComponents,
        });

        const finalComponent = wrapWithCssLifecycle(wrappedComponent, extensionName);
        setCachedComponent(extensionName, finalComponent, updatedAt);

        return finalComponent;
      })();

      componentLoadPromises.set(loadKey, {
        promise: loadPromise,
        promote: () => { promoted = true; resumeForeground(); },
      });

      try {
        return await loadPromise;
      } finally {
        if (componentLoadPromises.get(loadKey)?.promise === loadPromise) componentLoadPromises.delete(loadKey);
      }
    } catch (error: any) {
      throw new Error(`Failed to load component: ${error?.message || error}`);
    }
  };

  const restoreExtensionGlobals = () => {
    if (typeof window === "undefined") return;
    const realComposables = getComposablesObject();
    const g = globalThis as any;
    exposeComposables(g, realComposables);
    exposeExtensionGlobalsToVueApp(nuxtApp.vueApp, realComposables);
  };

  const loadExtensionComponentPreview = async (
    compiledCode: string,
    extensionName: string,
    previewState?: PreviewState,
    originalCode?: string,
    options?: { onLoadingPhase?: (phase: "packages" | "executing") => void }
  ) => {
    let previewComposablesInjected = false;
    try {
      if (typeof window === "undefined") {
        throw new Error("Extensions can only be loaded on client-side");
      }

      const [{ availableComponents, getComposablesForPreview }] = await Promise.all([
        loadExtensionRegistry(),
        setupVueGlobals(),
        getVueRuntime(),
      ]);

      const g = globalThis as any;
      exposeVueGlobals(g);
      setupPackagesGlobal(g);

      const codeForDetect = originalCode || compiledCode;
      if (codeForDetect) {
        const requiredPackages = perf.timeSync("preview: detectPackages", () =>
          detectPackages(codeForDetect)
        );
        if (requiredPackages.length > 0) {
          options?.onLoadingPhase?.("packages");
          await perf.time("preview: getPackages", () =>
            getPackages(requiredPackages)
          );
        }
      }

      const composables = getComposablesForPreview(previewState);
      exposeComposables(g, composables);
      exposeExtensionGlobalsToVueApp(nuxtApp.vueApp, composables);
      previewComposablesInjected = true;

      options?.onLoadingPhase?.("executing");
      const component = await perf.time("preview: executeScript", () =>
        executeScriptInWindow(compiledCode, extensionName)
      );
      findComponentInWindow(extensionName);

      if (typeof component !== "object" || component === null) {
        throw new Error(`Invalid component: ${typeof component}. Component must be an object.`);
      }

      const wrappedComponent = markRaw({
        ...component,
        components: availableComponents,
      });

      return wrapWithCssLifecycle(wrappedComponent, extensionName);
    } catch (error: any) {
      if (previewComposablesInjected) {
        restoreExtensionGlobals();
      }
      throw new Error(`Failed to load preview component: ${error?.message || error}`);
    }
  };

  return {
    loadDynamicComponent,
    loadExtensionComponentPreview,
    restoreExtensionGlobals,
    getPackages,
    clearCache,
    getCacheStats,
    isComponentCached,
    getCachedComponent,
    getCachedExtensionMeta,
    setCachedExtensionMeta,
    extensionCacheInvalidation,
    invalidateExtensionCache,
    isExtensionInvalidationMatch,
  };
};

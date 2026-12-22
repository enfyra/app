import {
  assertPackageAliasesAvailable,
  createPackageRegistry,
  deletePackageValue,
  getCanonicalPackage,
  setPackageValue,
} from "~/utils/dynamic-package-registry";

import type { ExtensionPreparationOptions } from "~/types/extension-loading";

const PERF_ENABLED =
  typeof window !== "undefined" &&
  typeof URLSearchParams !== "undefined" &&
  new URLSearchParams(window.location.search).get("perf") === "1";

const loadingPackages = new Map<string, { promise: Promise<any>; promote: () => void }>();
let versionCache: Map<string, string> | null = null;
let versionCachePromise: Promise<Map<string, string>> | null = null;

export function invalidatePackageVersionCache(): void {
  versionCache = null;
  versionCachePromise = null;
}

export function getGlobalNameForPackage(packageName: string): string {
  return packageName
    .replace(/[^a-zA-Z0-9]/g, "_")
    .replace(/^(\d)/, "_$1");
}

function getPackageFromObject(
  packagesObject: Record<string, any>,
  packageName: string,
): any {
  return getCanonicalPackage(packagesObject, packageName);
}

function setPackageOnObject(
  packagesObject: Record<string, any>,
  packageName: string,
  value: any,
): void {
  if (typeof window !== "undefined" && !(window as any).packages) {
    (window as any).packages = packagesObject;
  }
  setPackageValue(packagesObject, packageName, value);
}

function deletePackageFromObject(
  packagesObject: Record<string, any>,
  packageName: string,
): void {
  deletePackageValue(packagesObject, packageName);
}

function getLoadedExternalNames(
  packagesObject: Record<string, any>,
  versionMap: Map<string, string>,
): string[] {
  return [...versionMap.keys()].filter((packageName) => {
    const value = getPackageFromObject(packagesObject, packageName);
    return value !== undefined && value !== null;
  });
}

function normalizePackageToken(token: string): string {
  const [withoutTsAlias] = token.trim().split(/\s+as\s+/);
  const [withoutJsAlias] = (withoutTsAlias || "").split(":");
  return (withoutJsAlias || "")
    .trim()
    .replace(/^\.\.\./, "")
    .replace(/^['"]|['"]$/g, "");
}

async function fetchVersionMap(): Promise<Map<string, string>> {
  if (versionCache) return versionCache;
  if (versionCachePromise) return versionCachePromise;
  let request!: Promise<Map<string, string>>;
  request = (async () => {
    try {
      const filter = JSON.stringify({ type: { _eq: "App" }, isEnabled: { _eq: true } });
      const res = await fetch(`/api/enfyra_package?filter=${encodeURIComponent(filter)}&fields=name,version&limit=0`);
      if (!res.ok) {
        throw new Error(`Package catalog request failed with ${res.status}`);
      }
      const data = await res.json();
      if (!Array.isArray(data?.data)) {
        throw new Error("Package catalog returned an invalid response");
      }
      const map = new Map<string, string>((data.data || []).map((p: any) => [p.name, p.version]));
      if (versionCachePromise === request) {
        versionCache = map;
      }
      return map;
    } catch (error) {
      if (versionCachePromise === request) {
        versionCache = null;
      }
      throw new Error("Unable to load the App package catalog", { cause: error });
    } finally {
      if (versionCachePromise === request) {
        versionCachePromise = null;
      }
    }
  })();
  versionCachePromise = request;
  return request;
}

async function fetchPackageBundleText(
  packageName: string,
  version: string | undefined,
  loadedExternals: string[],
): Promise<string> {
  const versionParam = version ? `&version=${encodeURIComponent(version)}` : "";
  const externalsParam = loadedExternals.length > 0
    ? `&externals=${encodeURIComponent(JSON.stringify(loadedExternals))}`
    : "";

  const response = await fetch(
    `/api/packages?name=${encodeURIComponent(packageName)}${versionParam}${externalsParam}`,
    version ? undefined : { cache: "no-cache" }
  );
  if (!response.ok) {
    throw new Error(`Failed to load package: ${response.statusText}`);
  }
  return await response.text();
}

async function loadSinglePackage(
  packageName: string,
  packagesObject: Record<string, any>,
  loadedExternals: string[] = [],
  options: ExtensionPreparationOptions = {},
  prefetchedCodePromise?: Promise<string>,
): Promise<any> {
  const pending = loadingPackages.get(packageName);
  if (pending) {
    if (!options.speculative?.()) pending.promote();
    return pending.promise;
  }

  const existingPackage = getPackageFromObject(packagesObject, packageName);
  if (existingPackage !== undefined) {
    return Promise.resolve(existingPackage);
  }

  let promoted = false;
  let resumeForeground!: () => void;
  const promotion = new Promise<void>(resolve => { resumeForeground = resolve; });
  const promise = (async () => {
    assertPackageAliasesAvailable(packagesObject, packageName);
    try {
      const code = prefetchedCodePromise
        ? await prefetchedCodePromise
        : await fetchPackageBundleText(
            packageName,
            (await fetchVersionMap()).get(packageName),
            loadedExternals,
          );
      if (!promoted) await Promise.race([options.checkpoint?.(), promotion]);
      const moduleUrl = URL.createObjectURL(
        new Blob([code], { type: "application/javascript" })
      );
      let moduleResult: any;
      try {
        moduleResult = await import(/* @vite-ignore */ moduleUrl);
      } finally {
        URL.revokeObjectURL(moduleUrl);
      }

      const executedResult =
        moduleResult.default !== undefined ? moduleResult.default : moduleResult;

      setPackageOnObject(packagesObject, packageName, executedResult);

      if (typeof window !== "undefined") {
        const globalName = getGlobalNameForPackage(packageName);
        const packageExports = executedResult;
        (globalThis as any)[globalName] = packageExports;
        (window as any)[globalName] = packageExports;
      }

      return executedResult;
    } catch (err) {
      console.error(`[getPackages] Failed to load "${packageName}":`, err);
      deletePackageFromObject(packagesObject, packageName);
      throw new Error(`Failed to load package "${packageName}"`, { cause: err });
    } finally {
      loadingPackages.delete(packageName);
    }
  })();

  loadingPackages.set(packageName, { promise, promote: () => { promoted = true; resumeForeground(); } });
  return promise;
}

export function detectPackages(code: string): string[] {
  const packages: string[] = [];

  const arrayArgPattern = /getPackages\s*\(\s*\[([^\]]*)\]\s*\)/g;
  const arrayArgMatches = [...code.matchAll(arrayArgPattern)];
  for (const match of arrayArgMatches) {
    if (match[1]) {
      const items = match[1]
        .split(",")
        .map(normalizePackageToken)
        .filter(Boolean);
      packages.push(...items);
    }
  }

  const destructuringPattern = /const\s*\{([^}]+)\}\s*=\s*(?:await\s+)?getPackages\(\)/g;
  const destructuringMatches = [...code.matchAll(destructuringPattern)];
  for (const match of destructuringMatches) {
    if (match[1]) {
      const destructured = match[1];
      const items = destructured
        .split(",")
        .map(normalizePackageToken)
        .filter(Boolean);
      packages.push(...items);
    }
  }

  const variablePattern = /(?:const|let|var)\s+(\w+)\s*=\s*(?:await\s+)?getPackages\(\)/g;
  for (const variableMatch of code.matchAll(variablePattern)) {
    const varName = variableMatch[1];
    if (!varName) continue;

    const accessPattern = new RegExp(
      `${varName}\\[(['"])([@\\w./-]+)\\1\\]|${varName}\\.([\\w-]+)`,
      "g"
    );
    const accessMatches = [...code.matchAll(accessPattern)];

    for (const match of accessMatches) {
      const quoted = match[2];
      const dotted = match[3];
      if (quoted) {
        packages.push(quoted);
      } else if (dotted) {
        packages.push(dotted);
      }
    }
  }

  const invalidNames = new Set(["default", "ref", "loading", "value", "key", "vue"]);
  const importPattern =
    /\bimport\s+(?:type\s+)?(?:[\w*\s{},]*\s+from\s+)?["']([^"']+)["']/g;
  for (const match of code.matchAll(importPattern)) {
    if (/^import\s+type\b/.test(match[0].trim())) continue;
    if (match[1]) packages.push(match[1]);
  }
  const dynamicImportPattern = /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g;
  for (const match of code.matchAll(dynamicImportPattern)) {
    if (match[1]) packages.push(match[1]);
  }

  const valid = (name: string) =>
    name.length > 0 &&
    !invalidNames.has(name) &&
    !name.startsWith(".") &&
    !name.startsWith("/") &&
    !name.startsWith("#") &&
    !name.startsWith("~") &&
    !name.startsWith("@/") &&
    !name.startsWith("~/") &&
    /^[@a-z0-9][\w./-]*$/.test(name);

  return [...new Set(packages)].filter(valid);
}

export async function getPackages(packageNames?: string[], options: ExtensionPreparationOptions = {}): Promise<Record<string, any>> {
  if (typeof window === "undefined") {
    throw new Error("Packages can only be loaded on client-side");
  }

  const g = globalThis as any;
  const packagesObject = createPackageRegistry(g.packages);
  g.packages = packagesObject;
  (window as any).packages = packagesObject;

  const versionMap = await fetchVersionMap();
  const requestedPackageNames =
    packageNames && packageNames.length > 0
      ? packageNames
      : [...versionMap.keys()];

  const uniquePackageNames = [...new Set(requestedPackageNames)];
  const packagesToLoad = uniquePackageNames.filter(
    (pkgName: string) =>
      getPackageFromObject(packagesObject, pkgName) === undefined
  );

  if (packagesToLoad.length === 0) {
    return packagesObject;
  }

  const loadStart = performance.now();

  const initialExternals = getLoadedExternalNames(packagesObject, versionMap);
  const prefetchedCodes = new Map<string, Promise<string>>();
  if (packagesToLoad.length > 1) {
    for (const pkgName of packagesToLoad) {
      if (loadingPackages.has(pkgName)) continue;
      const externals = initialExternals.filter((name) => name !== pkgName);
      const codePromise = fetchPackageBundleText(pkgName, versionMap.get(pkgName), externals);
      codePromise.catch(() => {});
      prefetchedCodes.set(pkgName, codePromise);
    }
  }

  for (const pkgName of packagesToLoad) {
    await options.checkpoint?.();
    const loadedExternals = getLoadedExternalNames(packagesObject, versionMap)
      .filter((name) => name !== pkgName);
    await loadSinglePackage(
      pkgName,
      packagesObject,
      loadedExternals,
      options,
      prefetchedCodes.get(pkgName),
    );
  }

  if (PERF_ENABLED && import.meta.dev) {
    console.log(
      `[Extension Perf] getPackages: load ${packagesToLoad.length} pkgs: ${(performance.now() - loadStart).toFixed(1)}ms`
    );
  }

  const failedPackages = packagesToLoad.filter(
    (pkgName) => {
      const value = getPackageFromObject(packagesObject, pkgName);
      return value === undefined;
    }
  );

  if (failedPackages.length > 0) {
    throw new Error(
      `Extension uses package(s) that are not installed: ${failedPackages.join(
        ", "
      )}. Please install these packages first.`
    );
  }

  g.packages = packagesObject;
  (window as any).packages = packagesObject;

  return packagesObject;
}

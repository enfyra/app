import { getCurrentInstance, markRaw, onUnmounted, resolveComponent } from "vue";
import { compareMenuOrder, sortMenuItems } from "~/utils/menu-order";
import { findBestMenuRouteMatch, isDynamicMenuPath } from "~/utils/menu-route-patterns";

function normalizePath(path?: string): string {
  if (!path) return "";
  return path.startsWith("/") ? path : "/" + path;
}

function normalizePathForMatch(path?: string): string {
  const n = normalizePath(path);
  if (n.length > 1 && n.endsWith("/")) {
    return n.slice(0, -1);
  }
  return n;
}

export function useMenuRegistry() {
  const menuItems = useState<MenuItem[]>("menu-items", () => []);
  const menuItemOwners = useState<Record<string, number>>("menu-item-owners", () => ({}));
  const ownerUid = getCurrentInstance()?.uid;
  const ownedMenuIds = new Set<string>();
  const { getId } = useDatabase();

  const menuGroups = computed(() => {
    const items = menuItems.value;
    const childrenByParent = new Map<string, MenuItem[]>();
    const topLevelItems: MenuItem[] = [];

    for (const item of items) {
      if (item.parent) {
        const key = String(item.parent);
        let bucket = childrenByParent.get(key);
        if (!bucket) {
          bucket = [];
          childrenByParent.set(key, bucket);
        }
        bucket.push(item);
      } else if (
        !isDynamicMenuPath(item.route || item.path) &&
        (item.type === 'Dropdown Menu' || item.type === 'Menu')
      ) {
        topLevelItems.push(item);
      }
    }

    function buildMenuTree(item: any): any {
      const directChildren = childrenByParent.get(String(item.id));
      const childSource = directChildren && directChildren.length > 0 ? directChildren : (item.children || []);
      const children = childSource.filter((child: any) => !isDynamicMenuPath(child.route || child.path));

      return {
        ...item,
        icon: item.icon || 'lucide:circle',
        route: normalizePath(item.route || item.path),
        position: (item as any).position || 'top' as const,
        items: sortMenuItems(children.map(buildMenuTree)),
        order: item.order || 0,
      };
    }

    return topLevelItems
      .map(buildMenuTree)
      .sort((a, b) => {
        if (a.position !== b.position) {
          return a.position === 'top' ? -1 : 1;
        }
        return compareMenuOrder(a, b);
      });
  });

  const registerMenuItem = (item: MenuItem) => {
    const processedItem: MenuItem = { ...item };
    const ownerUid = getCurrentInstance()?.uid;

    if (processedItem.component) {
      if (typeof processedItem.component === "string") {
        try {
          const componentName = processedItem.component;
          const resolved = resolveComponent(componentName as any);
          if (resolved && typeof resolved !== "string") {
            (processedItem as any).component = markRaw(resolved);
          }
        } catch (error) {
          console.warn(
            `Failed to resolve menu component: ${String(processedItem.component)}`,
            error
          );
        }
      } else {
        processedItem.component = markRaw(processedItem.component);
      }
    }

    const existingIndex = menuItems.value.findIndex((m) => m.id === item.id);
    if (existingIndex > -1) {
      menuItems.value[existingIndex] = processedItem;
    } else {
      menuItems.value.push(processedItem);
    }
    if (ownerUid !== undefined) {
      menuItemOwners.value = { ...menuItemOwners.value, [item.id]: ownerUid };
      ownedMenuIds.add(item.id);
    }
  };

  const unregisterMenuItem = (id: string) => {
    const index = menuItems.value.findIndex((m) => m.id === id);
    if (index > -1) {
      menuItems.value.splice(index, 1);
    }
    if (id in menuItemOwners.value) {
      const nextOwners = { ...menuItemOwners.value };
      delete nextOwners[id];
      menuItemOwners.value = nextOwners;
    }
    ownedMenuIds.delete(id);
  };

  if (ownerUid !== undefined) {
    onUnmounted(() => {
      for (const id of [...ownedMenuIds]) {
        if (menuItemOwners.value[id] === ownerUid) {
          unregisterMenuItem(id);
        } else {
          ownedMenuIds.delete(id);
        }
      }
    });
  }

  const getMenuItemsBySidebar = (sidebarId: number | string) => {
    const normalizedId = String(sidebarId);
    const items = menuItems.value.filter(
      (item) => String(item.sidebarId) === normalizedId
    );
    return items.sort((a, b) => {
      const orderDiff = (a.order || 0) - (b.order || 0);
      if (orderDiff !== 0) return orderDiff;
      
      const typeOrder: Record<string, number> = { 'Dropdown Menu': 0, 'Menu': 1 };
      const aTypeOrder = a.type ? (typeOrder[a.type] ?? 2) : 2;
      const bTypeOrder = b.type ? (typeOrder[b.type] ?? 2) : 2;
      const typeDiff = aTypeOrder - bTypeOrder;
      if (typeDiff !== 0) return typeDiff;
      
      return compareMenuOrder(a, b);
    });
  };

  const clearAllMenus = () => {
    menuItems.value = [];
    menuItemOwners.value = {};
  };

  const registerAllMenusFromApi = async (menuDefinitions: MenuDefinition[]) => {
    if (!menuDefinitions || menuDefinitions.length === 0) return;

    const allMenus = menuDefinitions
      .filter((item) => item.isEnabled)
      .sort(compareMenuOrder);

    const childrenByParent = new Map<string, MenuDefinition[]>();
    for (const menuItem of allMenus) {
      const menuParentId = getId(menuItem.parent);
      if (!menuParentId) continue;
      const key = String(menuParentId);
      let bucket = childrenByParent.get(key);
      if (!bucket) {
        bucket = [];
        childrenByParent.set(key, bucket);
      }
      bucket.push(menuItem);
    }

    function buildChildren(parentId: string | number): any[] {
      const directChildren = childrenByParent.get(String(parentId)) || [];
      return directChildren.map((child) => {
        const childId = getId(child);
        return {
          ...child,
          id: String(childId),
          route: normalizePath(child.path),
          children: childId ? buildChildren(childId) : [],
        };
      });
    }

    const nextItems = [...menuItems.value];
    const indexById = new Map<string, number>(
      nextItems.map((item, idx) => [item.id, idx]),
    );

    for (const item of allMenus) {
      const itemId = getId(item);
      if (!itemId) continue;
      const id = String(itemId);
      const parentId = getId(item.parent);
      const processed = {
        ...item,
        id,
        route: normalizePath(item.path),
        parent: parentId ? String(parentId) : undefined,
        children: buildChildren(itemId),
      } as any;
      const existingIndex = indexById.get(id);
      if (existingIndex !== undefined) {
        nextItems[existingIndex] = processed;
      } else {
        indexById.set(id, nextItems.length);
        nextItems.push(processed);
      }
    }

    menuItems.value = nextItems;
  };

  const reregisterAllMenus = async (
    fetchMenuDefinitions: () => Promise<{ data: MenuDefinition[] } | null>
  ) => {
    const fixedMenuIds = ['user-info', 'logout'];
    const fixedMenuItems = menuItems.value.filter(item => 
      fixedMenuIds.includes(item.id)
    );

    const menuResponse = await fetchMenuDefinitions();
    if (menuResponse?.data) {
      clearAllMenus();
      await registerAllMenusFromApi(menuResponse.data);
      fixedMenuItems.forEach(item => {
        registerMenuItem(item);
      });
    }
  };

  const findParentMenuIdByPath = (path: string): string | number | null => {
    const parentMenu = menuItems.value.find((m) => m.route === path || m.path === path);

    if (parentMenu) {
      return parentMenu.id;
    }

    return null;
  };

  const registerDataMenuItemsFromRoutes = (routes: readonly any[]) => {
    let dataParentId = menuItems.value.find((m) => m.id === "data")?.id;
    if (!dataParentId) {
      const foundId = findParentMenuIdByPath("/data");
      dataParentId = foundId ? String(foundId) : undefined;
    }

    if (!dataParentId) {
      return;
    }

    const baseItems: MenuItem[] = [];
    const nextOwners = { ...menuItemOwners.value };
    let ownersChanged = false;
    for (const item of menuItems.value) {
      if (item.id.startsWith("data-")) {
        if (item.id in nextOwners) {
          delete nextOwners[item.id];
          ownersChanged = true;
        }
      } else {
        baseItems.push(item);
      }
    }
    if (ownersChanged) {
      menuItemOwners.value = nextOwners;
    }

    if (!routes || routes.length === 0) {
      menuItems.value = baseItems;
      return;
    }

    const dataParent = baseItems.find((item) => item.id === dataParentId);
    const inheritedVisibility = {
      isPublic: dataParent?.isPublic === true,
      ...(dataParent?.menuPermissions === undefined ? {} : { menuPermissions: dataParent.menuPermissions }),
    };

    const indexById = new Map<string, number>(
      baseItems.map((item, idx) => [item.id, idx]),
    );

    for (const route of routes) {
      if (!route.mainTable) continue;
      if (route.isEnabled === false) continue;

      const table = route.mainTable;
      const tableName = table.name;
      if (!tableName || table.isSystem) continue;

      const id = `data-${tableName}`;
      const menuItem: MenuItem = {
        id,
        label: table.alias || tableName,
        route: `/data/${tableName}`,
        icon: table.icon || "lucide:database",
        parent: dataParentId as any,
        type: "Menu",
        ...inheritedVisibility,
      };
      const existingIndex = indexById.get(id);
      if (existingIndex !== undefined) {
        baseItems[existingIndex] = menuItem;
      } else {
        indexById.set(id, baseItems.length);
        baseItems.push(menuItem);
      }
    }

    menuItems.value = baseItems;
  };

  const registerDataMenuItems = async (
    tables: any[],
    getRouteForTableName?: (tableName: string) => string,
    routes?: Ref<any[]> | any[]
  ) => {
    
    let dataParentId = menuItems.value.find((m) => m.id === "data")?.id;
    if (!dataParentId) {
      const foundId = findParentMenuIdByPath("/data");
      dataParentId = foundId ? String(foundId) : undefined;
    }

    if (!dataParentId) {
      return;
    }

    const tableMenuItems = menuItems.value.filter(
      (item) => item.id.startsWith("data-")
    );
    tableMenuItems.forEach((item) => {
      unregisterMenuItem(item.id);
    });

    if (!tables || tables.length === 0) {
      return;
    }

    const getRoute = getRouteForTableName || ((tableName: string) => `/${tableName}`);
    const routesRef = routes || useState<any[]>('routes:all', () => []);
    const routesValue = isRef(routesRef) ? routesRef.value : routesRef;
    const nonSystemTables = tables.filter((table) => !table.isSystem);
    const dataParent = menuItems.value.find((item) => item.id === dataParentId);
    const inheritedVisibility = {
      isPublic: dataParent?.isPublic === true,
      ...(dataParent?.menuPermissions === undefined ? {} : { menuPermissions: dataParent.menuPermissions }),
    };

    nonSystemTables.forEach((table) => {
      const tableName = table.name || table.table_name;
      if (!tableName) return;

      const dynamicRoute = getRoute(tableName);

      const routeExists = routesValue.some((route: any) =>
        route.path === dynamicRoute && route.isEnabled !== false
      );

      if (routeExists) {
        registerMenuItem({
          id: `data-${tableName}`,
          label: table.alias || tableName,
          route: `/data/${tableName}`,
          icon: table.icon || "lucide:database",
          parent: dataParentId as any,
          type: "Menu",
          ...inheritedVisibility,
        });
      }
    });
  };

  const reregisterExtensionMenus = async () => {
    const extensionMenuItems = menuItems.value.filter((item) =>
      item.id.startsWith("extension-")
    );

    extensionMenuItems.forEach((item) => {
      unregisterMenuItem(item.id);
    });
  };

  const findMenuIconForPath = (fullPath: string): string | undefined => {
    const match = findBestMenuMatch(fullPath);
    if (match?.item.icon) return match.item.icon;

    const normalized = normalizePathForMatch(fullPath.split("?")[0]);
    let bestLen = -1;
    let bestIcon: string | undefined;
    for (const item of menuItems.value) {
      const r = normalizePathForMatch(item.route || item.path);
      if (!r || !item.icon) continue;
      if (normalized === r || normalized.startsWith(`${r}/`)) {
        if (r.length > bestLen) {
          bestLen = r.length;
          bestIcon = item.icon;
        }
      }
    }
    return bestIcon;
  };

  const findBestMenuMatch = (fullPath: string) => {
    return findBestMenuRouteMatch(
      menuItems.value,
      fullPath,
      (item) => item.route || item.path
    );
  };

  return {
    menuItems,
    menuGroups,

    registerMenuItem,
    unregisterMenuItem,

    getMenuItemsBySidebar,
    clearAllMenus,
    registerAllMenusFromApi,
    reregisterAllMenus,

    registerDataMenuItems,
    registerDataMenuItemsFromRoutes,
    reregisterExtensionMenus,

    findBestMenuMatch,
    findMenuIconForPath,
  };
}

import { processHeaderAction } from '~/utils/common/action-processor';
import type { HeaderAction } from '~/types/ui';

export function createActionRegistry(
  stateKey: string,
  initialActions?: HeaderAction | HeaderAction[],
) {
  const ownerUid = getCurrentInstance()?.uid;
  const route = ownerUid !== undefined ? useRoute() : null;
  let currentOwnerRoutePath = route?.path ?? '';
  let isDisposed = false;
  const ownedActionIds = new Set<string>();

  const actionsRaw = useState<HeaderAction[]>(stateKey, () => []);
  const actionOwners = useState<Record<string, number>>(`${stateKey}:owners`, () => ({}));
  const actionRoutes = useState<Record<string, string>>(`${stateKey}:routes`, () => ({}));

  const actions = computed<HeaderAction[]>(() => {
    const routes = actionRoutes.value;
    const activePath = route?.path;
    return [...actionsRaw.value]
      .filter((action) => {
        const boundRoute = routes[action.id];
        return boundRoute === undefined || boundRoute === activePath;
      })
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  });

  const unregister = (id: string) => {
    const index = actionsRaw.value.findIndex((a) => a.id === id);
    if (index > -1) actionsRaw.value.splice(index, 1);
    if (id in actionOwners.value) {
      const nextOwners = { ...actionOwners.value };
      delete nextOwners[id];
      actionOwners.value = nextOwners;
    }
    if (id in actionRoutes.value) {
      const nextRoutes = { ...actionRoutes.value };
      delete nextRoutes[id];
      actionRoutes.value = nextRoutes;
    }
  };

  const registerOne = (action: HeaderAction) => {
    if (isDisposed) return;
    if (ownerUid !== undefined && !action.global && route && route.path !== currentOwnerRoutePath) return;

    const processed = processHeaderAction(action);
    const existingIndex = actionsRaw.value.findIndex((a) => a.id === action.id);
    if (existingIndex > -1) {
      actionsRaw.value[existingIndex] = processed;
    } else {
      actionsRaw.value.push(processed);
    }

    if (ownerUid !== undefined) {
      actionOwners.value = { ...actionOwners.value, [action.id]: ownerUid };
      ownedActionIds.add(action.id);
    }

    if (action.global || ownerUid === undefined) {
      if (action.id in actionRoutes.value) {
        const nextRoutes = { ...actionRoutes.value };
        delete nextRoutes[action.id];
        actionRoutes.value = nextRoutes;
      }
    } else {
      actionRoutes.value = { ...actionRoutes.value, [action.id]: currentOwnerRoutePath };
    }
  };

  const register = (input: HeaderAction | HeaderAction[]) => {
    const arr = Array.isArray(input) ? input : [input];
    arr.forEach((action) => registerOne(action));
  };

  const cleanupOwnedActions = (includeGlobal: boolean) => {
    ownedActionIds.forEach((id) => {
      const action = actionsRaw.value.find((item) => item.id === id);
      if (actionOwners.value[id] !== ownerUid) {
        ownedActionIds.delete(id);
        return;
      }
      if (!includeGlobal && action?.global) return;
      unregister(id);
      ownedActionIds.delete(id);
    });
  };

  const clear = () => {
    actionsRaw.value = [];
    actionOwners.value = {};
    actionRoutes.value = {};
  };

  if (initialActions) {
    register(initialActions);
  }

  if (ownerUid !== undefined && route) {
    const stopRouteWatch = watch(
      () => route.path,
      (newPath, oldPath) => {
        if (newPath !== oldPath) {
          cleanupOwnedActions(false);
          currentOwnerRoutePath = newPath;
        }
      },
      { flush: 'sync' },
    );

    onUnmounted(() => {
      isDisposed = true;
      stopRouteWatch();
      cleanupOwnedActions(true);
    });
  }

  return {
    actions,
    register,
    unregister,
    clear,
  };
}

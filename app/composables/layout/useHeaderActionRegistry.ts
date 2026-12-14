import { createActionRegistry } from '~/utils/common/action-registry';
import type { HeaderAction } from '~/types/ui';

export function useHeaderActionRegistry(
  actions?: HeaderAction | HeaderAction[],
) {
  const registry = createActionRegistry('header-actions', actions);

  return {
    headerActions: registry.actions,
    register: registry.register,
    unregister: registry.unregister,
    clear: registry.clear,
  };
}

import { createActionRegistry } from '~/utils/common/action-registry';
import type { HeaderAction } from '~/types/ui';

export function useSubHeaderActionRegistry(
  actions?: HeaderAction | HeaderAction[],
) {
  const registry = createActionRegistry('sub-header-actions', actions);

  return {
    subHeaderActions: registry.actions,
    register: registry.register,
    unregister: registry.unregister,
    clear: registry.clear,
  };
}

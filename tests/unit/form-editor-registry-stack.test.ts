import { mockNuxtImport } from '@nuxt/test-utils/runtime';
import { ref } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const stateMap = new Map<string, ReturnType<typeof ref>>();

mockNuxtImport('useState', () => (key: string, init: () => unknown) => {
  if (!stateMap.has(key)) {
    stateMap.set(key, ref(init()));
  }
  return stateMap.get(key)!;
});

import { registerFormEditor, useFormEditorRegistry } from '~/composables/form/useFormEditorRegistry';

function makeActions(label: string) {
  return {
    validateAllUniqueFields: vi.fn(async () => true),
    confirmChanges: vi.fn(),
    getUniqueFieldsNeedingCheck: () => [label],
    getDraftErrors: () => ({}),
  };
}

describe('useFormEditorRegistry stack', () => {
  beforeEach(() => {
    stateMap.clear();
  });

  it('restores the underlying page editor when a nested modal/drawer editor unmounts', () => {
    const ordersActions = makeActions('orders');
    const itemsActions = makeActions('order_items');

    const topRegistry = useFormEditorRegistry();
    const ordersRegistry = useFormEditorRegistry('orders');
    const itemsRegistry = useFormEditorRegistry('order_items');

    const unregisterOrders = registerFormEditor(ordersActions, 'orders');
    expect(topRegistry.value).toBe(ordersActions);
    expect(ordersRegistry.value).toBe(ordersActions);

    const unregisterItems = registerFormEditor(itemsActions, 'order_items');
    expect(topRegistry.value).toBe(itemsActions);
    expect(itemsRegistry.value).toBe(itemsActions);
    expect(ordersRegistry.value).toBe(ordersActions);

    unregisterItems();
    expect(topRegistry.value).toBe(ordersActions);
    expect(ordersRegistry.value).toBe(ordersActions);

    unregisterOrders();
    expect(topRegistry.value).toBeNull();
    expect(ordersRegistry.value).toBeNull();
  });
});

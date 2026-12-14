import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { defineComponent, h, nextTick, ref } from 'vue';
import { describe, expect, it } from 'vitest';
import CommonGlobalConfirm from '~/components/common/GlobalConfirm.vue';
import DataTable from '~/components/data-table/DataTable.vue';
import { getComposablesObject } from '~/composables/dynamic/runtime';
import { availableComposables } from '~/composables/dynamic/registry';
import { useHeaderActionRegistry } from '~/composables/layout/useHeaderActionRegistry';
import { useConfirm } from '~/composables/shared/useConfirm';

describe('Wave 3 CI, registries, confirm, and DataTable url sync', () => {
  it('keeps runtime getComposablesObject() keys identical to availableComposables', () => {
    expect(new Set(Object.keys(getComposablesObject()))).toEqual(new Set(Object.keys(availableComposables)));
  });

  it('resolves prior confirm() with false on concurrent call and honors explicit tone/variant', async () => {
    const { confirm, isVisible, options, onConfirm, onCancel } = useConfirm();
    if (isVisible.value) onCancel();

    const first = confirm({ title: 'First', confirmText: 'OK', tone: 'warning', variant: 'default' });
    const second = confirm({ title: 'Second', confirmText: 'Continue', tone: 'danger', variant: 'unsaved' });

    expect(await first).toBe(false);
    expect(options.value.tone).toBe('danger');
    expect(options.value.variant).toBe('unsaved');

    onConfirm();
    expect(await second).toBe(true);
  });

  it('renders GlobalConfirm explicit tone without English substring heuristics', async () => {
    const { confirm, isVisible, onCancel } = useConfirm();
    if (isVisible.value) onCancel();

    const host = document.createElement('div');
    document.body.append(host);
    const wrapper = await mountSuspended(CommonGlobalConfirm, { attachTo: host });
    try {
      const pending = confirm({
        title: 'Hành động',
        content: 'Xác nhận thao tác?',
        confirmText: 'Xóa',
        cancelText: 'Hủy',
        tone: 'danger',
        variant: 'default',
      });
      await flushPromises();
      await nextTick();
      expect(document.body.textContent).toContain('Xóa');
      onCancel();
      expect(await pending).toBe(false);
    } finally {
      wrapper.unmount();
      host.remove();
    }
  });

  it('allows reused route component to register actions after path change', async () => {
    const wrapper = await mountSuspended(defineComponent({
      setup() {
        const { headerActions, register } = useHeaderActionRegistry();
        return { headerActions, register };
      },
      render() {
        return h('div');
      },
    }), { route: '/data/orders/1' });

    try {
      wrapper.vm.register({ id: 'save-order', label: 'Save' });
      expect(wrapper.vm.headerActions.some(a => a.id === 'save-order')).toBe(true);
      await navigateTo('/data/orders/2');
      await flushPromises();
      wrapper.vm.register({ id: 'save-order-2', label: 'Save 2' });
      expect(wrapper.vm.headerActions.some(a => a.id === 'save-order-2')).toBe(true);
    } finally {
      wrapper.unmount();
    }
  });

  it('does not rewrite ?page= URL query when syncUrlPage is false on DataTable', async () => {
    const page = ref(1);
    const wrapper = await mountSuspended(DataTable, {
      route: '/settings/runtime?page=3',
      props: {
        headerName: 'Embedded',
        syncUrlPage: false,
        page: page.value,
        data: [],
        columns: [{ accessorKey: 'name', header: 'Name' }],
        paginationConfig: {
          mode: 'offset',
          itemsPerPage: 10,
          total: 50,
          floating: false,
        },
        'onUpdate:page': (v: number) => { page.value = v; },
      },
    });
    try {
      await flushPromises();
      expect(page.value).toBe(1);
      await wrapper.setProps({ page: 2 });
      await flushPromises();
      expect(useRoute().query.page).toBe('3');
    } finally {
      wrapper.unmount();
    }
  });
});

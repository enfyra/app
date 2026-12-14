import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { ref } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import CommonDrawer from '~/components/common/Drawer.vue';
import CommonResourceListItem from '~/components/common/ResourceListItem.vue';
import DataTable from '~/components/data-table/DataTable.vue';
import FilterArrayInput from '~/components/filter/ArrayInput.vue';
import FilterDrawer from '~/components/filter/Drawer.vue';
import FormField from '~/components/form/Field.vue';

mockNuxtImport('usePermissions', () => () => ({ checkPermissionCondition: () => true }));
mockNuxtImport('useScreen', () => () => ({ isMobile: ref(false), isTablet: ref(false) }));
mockNuxtImport('useSchema', () => () => ({
  schemas: ref({
    posts: {
      definition: [
        { name: 'title', fieldType: 'column', type: 'varchar', isNullable: true },
      ],
    },
  }),
}));

describe('Wave 2 contracts', () => {
  it('renders Field.vue description as plain text (no XSS) and honors fieldMap description without column description', async () => {
    const columnMap = new Map<string, any>([
      ['title', { name: 'title', type: 'varchar', fieldType: 'column' }],
    ]);
    const payload = '<img src=x onerror=alert(1)>';
    const wrapper = await mountSuspended(FormField, {
      props: {
        keyName: 'title',
        formData: { title: 'hello' },
        columnMap,
        fieldMap: { title: { description: payload } },
        errors: {},
      },
    });
    try {
      expect(wrapper.find('img').exists()).toBe(false);
      expect(wrapper.text()).toContain(payload);
    } finally {
      wrapper.unmount();
    }
  });

  it('emits ResourceListItem @click strictly once per click', async () => {
    const wrapper = await mountSuspended(CommonResourceListItem, {
      props: {
        title: 'Item',
        description: 'Details',
        clickable: true,
      },
    });
    try {
      await wrapper.trigger('click');
      expect(wrapper.emitted('click')).toHaveLength(1);
    } finally {
      wrapper.unmount();
    }
  });

  it('preserves raw commas and spaces in FilterArrayInput while focused', async () => {
    const wrapper = await mountSuspended(FilterArrayInput, {
      props: {
        modelValue: [],
        fieldType: 'varchar',
      },
    });
    try {
      const input = wrapper.get('input');
      await input.trigger('focus');
      await input.setValue('alpha, ');
      expect((input.element as HTMLInputElement).value).toBe('alpha, ');
      expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([['alpha']]);
    } finally {
      wrapper.unmount();
    }
  });

  it('keeps FilterDrawer Clear All and Apply Filters enabled when clearing active currentFilter', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    const wrapper = await mountSuspended(FilterDrawer, {
      props: {
        modelValue: true,
        tableName: 'posts',
        currentFilter: {
          id: 'root',
          operator: 'and',
          conditions: [{ id: 'cond-1', field: 'title', operator: '_eq', value: 'abc', type: 'varchar' }],
        },
      },
      attachTo: host,
    });
    try {
      await flushPromises();
      const removeCondBtn = Array.from(document.querySelectorAll('button')).find(b => b.getAttribute('aria-label')?.toLowerCase().includes('remove') || b.innerHTML.includes('lucide:trash') || b.innerHTML.includes('lucide-x'));
      if (removeCondBtn) {
        removeCondBtn.click();
        await flushPromises();
      }
      const applyBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.includes('Apply Filters'));
      const clearBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.includes('Clear All'));
      expect(applyBtn?.hasAttribute('disabled')).toBe(false);
      expect(clearBtn?.hasAttribute('disabled')).toBe(false);
    } finally {
      wrapper.unmount();
      host.remove();
    }
  });

  it('executes Drawer runAction onClick and closes when closeOnClick is true, applying props.class', async () => {
    const onClick = vi.fn();
    const host = document.createElement('div');
    document.body.append(host);
    const wrapper = await mountSuspended(CommonDrawer, {
      props: {
        modelValue: true,
        class: 'custom-drawer-width',
        primaryAction: { label: 'Confirm', onClick, closeOnClick: true },
      },
      slots: {
        default: '<p>Default body</p>',
      },
      attachTo: host,
    });
    try {
      await flushPromises();
      const confirmBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.includes('Confirm'));
      expect(document.body.innerHTML).toContain('Default body');
      expect(document.body.innerHTML).toContain('custom-drawer-width');
      confirmBtn?.click();
      await flushPromises();
      expect(onClick).toHaveBeenCalledTimes(1);
      expect(wrapper.emitted('update:modelValue')).toContainEqual([false]);
    } finally {
      wrapper.unmount();
      host.remove();
    }
  });

  it('forwards props.class onto DataTable root', async () => {
    const wrapper = await mountSuspended(DataTable, {
      props: {
        headerName: 'Rows',
        data: [],
        columns: [{ accessorKey: 'name', header: 'Name' }],
        class: 'custom-table-marker',
      },
    });
    try {
      expect(wrapper.get('.eapp-data-table').classes()).toContain('custom-table-marker');
    } finally {
      wrapper.unmount();
    }
  });
});

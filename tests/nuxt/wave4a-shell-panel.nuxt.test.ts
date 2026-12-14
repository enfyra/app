import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { defineComponent, h, nextTick } from 'vue';
import { TooltipProvider } from 'reka-ui';
import { afterEach, describe, expect, it } from 'vitest';
import CommonBreadCrumbs from '~/components/common/BreadCrumbs.vue';
import DataTable from '~/components/data-table/DataTable.vue';
import SettingsTable from '~/components/data-table/SettingsTable.vue';
import LayoutCommandPalette from '~/components/layout/CommandPalette.vue';
import UnifiedSidebar from '~/components/sidebar/UnifiedSidebar.vue';

const mounted: { unmount: () => void }[] = [];
const hosts: HTMLElement[] = [];

afterEach(() => {
  mounted.splice(0).forEach(w => w.unmount());
  hosts.splice(0).forEach(h => h.remove());
  useState<boolean>('command-palette:open').value = false;
});

describe('Wave 4A flush tables & shell UX', () => {
  it('renders flush DataTable without card border, radius, or tinted toolbar header', async () => {
    const wrapper = await mountSuspended(DataTable, {
      props: {
        headerName: 'Embedded Rows',
        bordered: false,
        data: [],
        columns: [{ accessorKey: 'name', header: 'Name' }],
      },
    });
    mounted.push(wrapper);

    const root = wrapper.get('.eapp-data-table');
    expect(root.classes()).toContain('border-0');
    expect(root.classes()).toContain('rounded-none');
    expect(wrapper.get('.eapp-table-toolbar').classes()).toContain('bg-transparent');
  });

  it('defaults DataTable and SettingsTable to framed card mode when bordered is omitted', async () => {
    const dataTable = await mountSuspended(DataTable, {
      props: {
        headerName: 'Standalone Rows',
        data: [],
        columns: [{ accessorKey: 'name', header: 'Name' }],
      },
    });
    mounted.push(dataTable);

    const dataRoot = dataTable.get('.eapp-data-table');
    expect(dataRoot.classes()).toContain('border');
    expect(dataRoot.classes()).toContain('rounded-[var(--radius-card)]');
    expect(dataTable.get('.eapp-table-toolbar').classes()).toContain('bg-[var(--surface-header)]');

    const settingsTable = await mountSuspended(SettingsTable, {
      props: {
        headerName: 'Standalone Settings',
        data: [],
        columns: [{ accessorKey: 'name', header: 'Name' }],
      },
    });
    mounted.push(settingsTable);

    const settingsRoot = settingsTable.get('.eapp-data-table');
    expect(settingsRoot.classes()).toContain('border');
    expect(settingsTable.get('.eapp-table-toolbar').classes()).toContain('bg-[var(--surface-header)]');
  });

  it('keeps non-routable intermediate segments non-clickable and shortens UUIDs in BreadCrumbs', async () => {
    const uuid = '12345678-1234-5678-90ab-1234567890ab';
    const wrapper = await mountSuspended(CommonBreadCrumbs, {
      route: `/storage/management/folder/${uuid}`,
    });
    mounted.push(wrapper);

    expect(wrapper.text()).toContain('12345678…');
    expect(wrapper.find('a[href="/storage"]').exists()).toBe(false);
    expect(wrapper.find('a[href="/storage/management/folder"]').exists()).toBe(false);
  });

  it('opens LayoutCommandPalette on Ctrl+K / Cmd+K and lists permitted menu routes', async () => {
    useState<any[]>('menu-items', () => []).value = [
      { id: 'users', label: 'Users', route: '/settings/users', icon: 'lucide:users', isEnabled: true, isPublic: true },
    ];
    useAuth().me.value = { isRootAdmin: true, roles: [] } as any;

    const host = document.createElement('div');
    document.body.append(host);
    hosts.push(host);
    const wrapper = await mountSuspended(LayoutCommandPalette, { attachTo: host });
    mounted.push(wrapper);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
    await nextTick();
    await flushPromises();

    expect(document.body.textContent).toContain('Users');
    expect(document.body.textContent).toContain('Quick Actions');
  });

  it('keeps brand home NuxtLink and highlights collapsed parent branchActive in UnifiedSidebar', async () => {
    useState<any[]>('menu-items', () => []).value = [
      { id: 'settings', label: 'Settings', route: '/settings', type: 'Dropdown Menu', position: 'top', isPublic: true, isEnabled: true },
      { id: 'users', label: 'Users', route: '/settings/users', parent: 'settings', type: 'Menu', isPublic: true, isEnabled: true },
    ];
    useState('screen:width', () => 1440).value = 1440;
    useState('global:sidebar:visible', () => false).value = false;
    useState('menu-definitions-pending', () => false).value = false;
    useAuth().me.value = { isRootAdmin: true, roles: [] } as any;

    const host = document.createElement('div');
    document.body.append(host);
    hosts.push(host);
    const wrapper = await mountSuspended(defineComponent({
      setup: () => () => h(TooltipProvider, {}, { default: () => h(UnifiedSidebar) }),
    }), { route: '/settings/users', attachTo: host });
    mounted.push(wrapper);
    await flushPromises();

    expect(wrapper.find('a[href="/"]').exists()).toBe(true);
    const settingsBtn = wrapper.get('button[aria-label="Settings"]');
    expect(settingsBtn.classes()).toContain('!bg-[var(--nav-item-hover-bg)]');
  });
});

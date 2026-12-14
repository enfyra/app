import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { defineComponent, h, nextTick } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import CommonSearchField from '~/components/common/SearchField.vue';
import DataTable from '~/components/data-table/DataTable.vue';
import DataTableBulkActions from '~/components/data-table/BulkActions.vue';
import FlowCanvas from '~/components/flow/FlowCanvas.vue';
import FileManager from '~/components/file/FileManager.vue';
import LoginPage from '~/pages/login.vue';

const mounted: { unmount: () => void }[] = [];
const hosts: HTMLElement[] = [];

afterEach(() => {
  mounted.splice(0).forEach(w => w.unmount());
  hosts.splice(0).forEach(h => h.remove());
  useState<any[]>('toasts', () => []).value = [];
  useAuth().me.value = null;
  vi.restoreAllMocks();
});

describe('Wave 4B UX, workflows, and runtime warnings', () => {
  it('runs useNotify outside component setup without emitting Vue inject() warnings', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const notify = await new Promise<ReturnType<typeof useNotify>>((resolve) => {
      setTimeout(() => resolve(useNotify()), 0);
    });

    await notify.success('Background saved');
    expect(notify.toasts.value.some(t => t.title === 'Background saved')).toBe(true);
    expect(warnSpy.mock.calls.flat().join(' ')).not.toContain('inject()');
  });

  it('renders clear button in CommonSearchField and clears query immediately', async () => {
    const wrapper = await mountSuspended(CommonSearchField, {
      props: { modelValue: 'enfyra_user', label: 'Search users' },
    });
    mounted.push(wrapper);

    const clearBtn = wrapper.get('button[aria-label="Clear search"]');
    await clearBtn.trigger('click');
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['']);
    expect(wrapper.emitted('search')?.at(-1)).toEqual(['']);
  });

  it('supports singular record count, column reset/guard, and search-aware empty state in DataTable', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    hosts.push(host);

    const wrapper = await mountSuspended(DataTable, {
      attachTo: host,
      props: {
        headerName: 'Collections',
        data: [{ id: 1, name: 'Users', description: 'Accounts' }],
        columns: [
          { accessorKey: 'name', header: 'Name' },
          { accessorKey: 'description', header: 'Description' },
        ],
        searchable: true,
        search: 'missing',
      },
    });
    mounted.push(wrapper);
    await flushPromises();

    expect(wrapper.get('[aria-live="polite"]').text()).toBe('1 record');

    await wrapper.setProps({ data: [] });
    await flushPromises();
    expect(wrapper.text()).toContain('No matching records');
    await wrapper.get('button:has(svg), button').element;
    const clearBtn = wrapper.findAll('button').find(btn => btn.text().includes('Clear search'));
    expect(clearBtn).toBeDefined();
    await clearBtn!.trigger('click');
    expect(wrapper.emitted('update:search')?.at(-1)).toEqual(['']);
    expect(wrapper.emitted('search')?.at(-1)).toEqual(['']);

    // Guard prevents hiding all columns and exposes Reset columns when a column is hidden
    await wrapper.setProps({ columnVisibility: { name: false } });
    await flushPromises();
    await wrapper.get('button[aria-label="Choose visible columns"]').trigger('click');
    await flushPromises();
    expect(document.body.textContent).toContain('Reset columns');

    const descItem = Array.from(document.body.querySelectorAll('[role="menuitemcheckbox"]'))
      .find(el => el.textContent?.includes('Description'));
    expect(descItem?.getAttribute('aria-disabled')).toBe('true');
  });

  it('displays selection count pill and clear action in DataTableBulkActions', async () => {
    const onDelete = vi.fn();
    const onClear = vi.fn();
    const wrapper = await mountSuspended(DataTableBulkActions, {
      props: { count: 3, onDelete, onClear },
    });
    mounted.push(wrapper);

    expect(wrapper.text()).toContain('3 selected');
    await wrapper.get('button[aria-label="Clear selection"]').trigger('click');
    expect(onClear).toHaveBeenCalledOnce();
  });

  it('lays out nested condition branches without vertical overlap and guards against cycles in FlowCanvas', async () => {
    const VueFlowStub = defineComponent({
      props: ['nodes', 'edges'],
      setup(props) {
        return () => h('pre', { 'data-testid': 'flow-graph' }, JSON.stringify({ nodes: props.nodes, edges: props.edges }));
      },
    });

    const wrapper = await mountSuspended(FlowCanvas, {
      props: {
        flow: { id: 1, name: 'Nested' } as any,
        steps: [
          { _id: 'c1', key: 'outer_cond', type: 'condition', stepOrder: 1, parentId: null } as any,
          { _id: 'c2', key: 'inner_cond', type: 'condition', stepOrder: 1, parentId: 'c1', branch: 'true' } as any,
          { _id: 's_in_true', key: 'inner_true', type: 'script', stepOrder: 1, parentId: 'c2', branch: 'true' } as any,
          { _id: 's_in_false', key: 'inner_false', type: 'script', stepOrder: 1, parentId: 'c2', branch: 'false' } as any,
          { _id: 's_out_false', key: 'outer_false', type: 'script', stepOrder: 1, parentId: 'c1', branch: 'false' } as any,
          // Synthetic cyclic pair should not infinite-loop layout
          { _id: 'cyc_a', key: 'cycle_a', type: 'condition', stepOrder: 1, parentId: 'cyc_b', branch: 'true' } as any,
          { _id: 'cyc_b', key: 'cycle_b', type: 'condition', stepOrder: 1, parentId: 'cyc_a', branch: 'true' } as any,
        ],
      },
      global: {
        stubs: { VueFlow: VueFlowStub, Background: true, Controls: true, MiniMap: true },
      },
    });
    mounted.push(wrapper);
    await flushPromises();

    const graph = JSON.parse(wrapper.get('[data-testid="flow-graph"]').text());
    const byId = new Map<string, any>(graph.nodes.map((n: any) => [n.id, n]));

    expect(byId.has('step-c1')).toBe(true);
    expect(byId.has('step-c2')).toBe(true);
    expect(byId.has('step-s_in_true')).toBe(true);
    expect(byId.has('step-s_in_false')).toBe(true);
    expect(byId.has('step-s_out_false')).toBe(true);

    // Inner false branch (above CENTER_Y) must stay strictly above outer condition trunk (CENTER_Y)
    const outerY = byId.get('step-c1').position.y;
    const innerTrueY = byId.get('step-s_in_true').position.y;
    const innerFalseY = byId.get('step-s_in_false').position.y;
    const outerFalseY = byId.get('step-s_out_false').position.y;
    expect(innerTrueY).toBeLessThan(byId.get('step-c2').position.y);
    expect(byId.get('step-c2').position.y).toBeLessThan(innerFalseY);
    expect(innerFalseY).toBeLessThan(outerY);
    expect(outerY).toBeLessThan(outerFalseY);

    // Cycle pair must never appear and never hang
    expect(byId.has('step-cyc_a')).toBe(false);
    expect(graph.edges.some((e: any) => e.source === 'step-c2' && e.target === 'step-s_in_true' && e.label === 'true')).toBe(true);
  });

  it('promotes New folder action in FileManagerToolbar and shows total counts in FileManager', async () => {
    useAuth().me.value = { isRootAdmin: true, roles: [] } as any;
    const wrapper = await mountSuspended(FileManager, {
      route: '/storage/management',
      props: {
        title: 'File Manager',
        folders: [{ id: 'f1', name: 'Docs' }],
        files: [{ id: 'a1', filename: 'a.txt' }],
        folderTotal: 25,
        fileTotal: 42,
      },
      global: { stubs: { FileManagerActions: true, FileView: true, FolderView: true } },
    });
    mounted.push(wrapper);
    await flushPromises();

    const newFolderBtn = wrapper.get('button[aria-label="New folder"]');
    await newFolderBtn.trigger('click');
    expect(wrapper.emitted('createFolder')).toEqual([[]]);
    expect(wrapper.text()).toContain('25 folders · 42 files');
  });

  it('toggles password visibility and clears stale email errors reactively on Login page', async () => {
    const wrapper = await mountSuspended(LoginPage, { route: '/login' });
    mounted.push(wrapper);
    await flushPromises();

    const passwordInput = wrapper.get('input#password');
    expect(passwordInput.attributes('type')).toBe('password');

    const toggleBtn = wrapper.get('button[aria-label="Show password"]');
    await toggleBtn.trigger('click');
    expect(wrapper.get('input#password').attributes('type')).toBe('text');
    expect(wrapper.find('button[aria-label="Hide password"]').exists()).toBe(true);

    const emailInput = wrapper.get('input#email');
    await emailInput.setValue('bad-email');
    await emailInput.trigger('blur');
    await nextTick();
    expect(wrapper.text()).toContain('Must be valid format!');

    await emailInput.setValue('admin@enfyra.io');
    await nextTick();
    expect(wrapper.text()).not.toContain('Must be valid format!');
  });
});

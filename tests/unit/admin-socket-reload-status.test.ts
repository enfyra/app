import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockNuxtImport } from '@nuxt/test-utils/runtime';

import {
  activeReloads,
  dismissReloadBanner,
  markReloadFailed,
  reloadDoneCountdown,
  reloadFailureMessage,
  reloadTimeoutMessage,
  showReloadBanner,
  useAdminSocket,
} from '../../app/composables/shared/useAdminSocket';

mockNuxtImport('useNotify', () => () => ({ error: vi.fn() }));
mockNuxtImport('useSchema', () => () => ({ invalidateSchemas: vi.fn() }));
mockNuxtImport('useTableCatalog', () => () => ({ invalidateTableCatalog: vi.fn() }));
mockNuxtImport('useRoutes', () => () => ({ loadRoutes: vi.fn() }));
mockNuxtImport('useMenuApi', () => () => ({ fetchMenuDefinitions: vi.fn() }));
mockNuxtImport('useDynamicComponent', () => () => ({ invalidateExtensionCache: vi.fn() }));
mockNuxtImport('useGlobalExtensions', () => () => ({ loadGlobalExtensions: vi.fn() }));

const { socketHandlers, io } = vi.hoisted(() => {
  const socketHandlers = new Map<string, (...args: any[]) => unknown>();
  const socket = {
    on: vi.fn((event: string, cb: (...args: any[]) => unknown) => {
      socketHandlers.set(event, cb);
    }),
    emit: vi.fn(),
    disconnect: vi.fn(),
    io: { reconnection: vi.fn(), on: vi.fn() },
  };
  return { socketHandlers, io: vi.fn(() => socket) };
});

vi.mock('socket.io-client', () => ({ io }));

describe('useAdminSocket reload status', () => {
  beforeEach(() => {
    dismissReloadBanner();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('keeps a visible failure state and clears the matching pending reload', () => {
    activeReloads.value = [
      {
        key: 'instance:route',
        flow: 'route',
        steps: ['route'],
        startedAt: Date.now(),
      },
    ];
    reloadDoneCountdown.value = 5;

    markReloadFailed('instance:route');

    expect(activeReloads.value).toEqual([]);
    expect(reloadDoneCountdown.value).toBe(0);
    expect(reloadFailureMessage.value).toBe(
      'The saved configuration was not activated. Check Admin Logs before continuing.',
    );
    expect(showReloadBanner.value).toBe(true);
  });

  it('surfaces reloadTimeoutMessage instead of Reload complete after 45s timeout', async () => {
    vi.useFakeTimers();
    useAdminSocket();

    const reloadHandler = socketHandlers.get('$system:reload');
    expect(reloadHandler).toBeDefined();
    await reloadHandler?.({ flow: 'route', reloadId: 'stale-check', status: 'pending' });
    expect(activeReloads.value).toHaveLength(1);

    vi.advanceTimersByTime(45_000);
    expect(activeReloads.value).toEqual([]);
    expect(reloadDoneCountdown.value).toBe(0);
    expect(reloadTimeoutMessage.value).toBe('Reload timed out. Check Admin Logs or refresh the page.');
    expect(showReloadBanner.value).toBe(true);
  });
});

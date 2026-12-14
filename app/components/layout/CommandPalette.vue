<script setup lang="ts">
import type { CommandPaletteGroup, CommandPaletteItem } from '@nuxt/ui';
import { isDynamicMenuPath } from '~/utils/menu-route-patterns';

const open = useState<boolean>('command-palette:open', () => false);
const searchTerm = ref('');

const { menuItems } = useMenuRegistry();
const { hasMenuPermission, checkPermissionCondition } = usePermissions();
const colorMode = useColorMode();

const canCreateCollection = computed(() =>
  checkPermissionCondition({ and: [{ route: '/enfyra_table', methods: ['POST'] }] }),
);

function handleKeydown(event: KeyboardEvent) {
  if ((event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    open.value = !open.value;
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown);
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown);
});

watch(open, (isOpen) => {
  if (!isOpen) {
    searchTerm.value = '';
  }
});

function navigateAndClose(target: string) {
  open.value = false;
  void navigateTo(target);
}

const groups = computed<CommandPaletteGroup<CommandPaletteItem>[]>(() => {
  const pageItems: CommandPaletteItem[] = [];
  const dataItems: CommandPaletteItem[] = [];
  const seenRoutes = new Set<string>();

  for (const item of menuItems.value) {
    if (item.isEnabled === false || item.type === 'Dropdown Menu') continue;
    const rawPath = item.route || item.path;
    if (!rawPath || isDynamicMenuPath(rawPath) || /^https?:\/\//i.test(rawPath)) continue;
    if (!hasMenuPermission(item)) continue;
    const normalizedPath = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
    if (seenRoutes.has(normalizedPath)) continue;
    seenRoutes.add(normalizedPath);

    const entry: CommandPaletteItem = {
      label: item.label,
      icon: item.icon || (item.id.startsWith('data-') ? 'lucide:database' : 'lucide:file'),
      suffix: normalizedPath,
      onSelect: () => navigateAndClose(normalizedPath),
    };

    if (item.id.startsWith('data-')) {
      dataItems.push(entry);
    } else {
      pageItems.push(entry);
    }
  }

  const quickActions: CommandPaletteItem[] = [
    ...(canCreateCollection.value
      ? [{
          label: 'Create Collection',
          icon: 'lucide:plus-circle',
          suffix: '/collections/create',
          onSelect: () => navigateAndClose('/collections/create'),
        }]
      : []),
    {
      label: 'Profile & API Tokens',
      icon: 'lucide:user',
      suffix: '/me',
      onSelect: () => navigateAndClose('/me'),
    },
    {
      label: colorMode.value === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode',
      icon: colorMode.value === 'dark' ? 'lucide:sun' : 'lucide:moon',
      onSelect: () => {
        colorMode.preference = colorMode.value === 'dark' ? 'light' : 'dark';
        open.value = false;
      },
    },
  ];

  return [
    ...(pageItems.length ? [{ id: 'navigation', label: 'Pages', items: pageItems }] : []),
    ...(dataItems.length ? [{ id: 'collections', label: 'Data Collections', items: dataItems }] : []),
    { id: 'actions', label: 'Quick Actions', items: quickActions },
  ];
});
</script>

<template>
  <CommonModal v-model:open="open" class="max-w-xl" :ui="{ body: 'p-0 sm:p-0' }">
    <template #body>
      <UCommandPalette
        v-model:search-term="searchTerm"
        :groups="groups"
        :close="false"
        placeholder="Jump to page, collection, or action..."
      />
    </template>
  </CommonModal>
</template>

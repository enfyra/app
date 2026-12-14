<script setup lang="ts">
import { UIcon } from "#components";
import { useFileManagerMoveState } from '~/composables/file-manager/useFileManagerMoveState';

interface Props {
  folders: Record<string, any>[];
  viewMode?: "grid" | "list";
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  isSelectionMode?: boolean;
  selectedItems?: string[];
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  emptyTitle: "No folders",
  emptyDescription: "No folders in this location",
  isSelectionMode: false,
  selectedItems: () => [],
});

const emit = defineEmits<{
  "folder-click": [folder: any];
  "toggle-selection": [folderId: string];
  "refresh-folders": [];
}>();

const { getId } = useDatabase();
const notify = useNotify();
const { checkPermissionCondition } = usePermissions();
const { buildColumn, buildActionsColumn } = useDataTableColumns<Record<string, unknown>>();
const moveState = useFileManagerMoveState();

const canDeleteFolder = checkPermissionCondition({
  and: [{ route: "/enfyra_folder", methods: ["DELETE"] }],
});

const transformedFolders = computed(() =>
  props.folders.map((folder: any) => {
    const fileCount = folder.children?.length || folder.files?.length || 0;
    const totalSize = folder.totalSize || folder.size || 0;
    const iconMeta = getFolderIcon(folder);
    return {
      ...folder,
      displayName: folder.name || "Untitled",
      icon: iconMeta.name,
      iconColor: iconMeta.color,
      fileCount,
      itemCount: `${fileCount} ${fileCount === 1 ? "File" : "Files"}`,
      size: formatFileSize(parseInt(String(totalSize))),
      modifiedAt: formatDate(folder.updatedAt || folder.createdAt || ""),
    };
  }),
);

async function copyFolderUrl(folder: any) {
  const id = getId(folder) ?? folder?.id;
  if (!id) {
    notify.error("Error", "Could not resolve folder URL");
    return;
  }
  try {
    await navigator.clipboard.writeText(`${window.location.origin}/storage/management/folder/${id}`);
    notify.success("Success", "Folder URL copied to clipboard");
  } catch {
    notify.error("Error", "Could not copy folder URL");
  }
}

function handleFolderClick(folder: any) {
  emit("folder-click", folder);
}

function toggleItemSelection(folderId: string) {
  emit("toggle-selection", folderId);
}

function handleSelectionChange(selectedRows: any[]) {
  const selectedIds = new Set(selectedRows.map((row) => String(getId(row))));
  const currentSelections = new Set(props.selectedItems.map(String));

  for (const folder of props.folders) {
    const id = String(getId(folder));
    if (selectedIds.has(id) !== currentSelections.has(id)) {
      emit("toggle-selection", id);
    }
  }
}

function deleteFolderItem(folder: any) {
  const { deleteFolder } = useFileManager();
  deleteFolder(folder, () => emit("refresh-folders"));
}

const folderColumns = computed(() => [
  buildColumn({
    id: "displayName",
    header: "Name",
    cell: ({ row }: any) => {
      const folder = row.original;
      return h("div", { class: "flex items-center gap-2 min-w-0" }, [
        h("div", { class: "w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 bg-[var(--surface-muted)]" }, [
          h(UIcon, { name: folder.icon, class: `w-4 h-4 ${folder.iconColor || ''}` }),
        ]),
        h("p", { class: "min-w-0 flex-1 truncate font-medium text-[var(--text-primary)]" }, String(folder.displayName ?? '')),
      ]);
    },
  }),
  buildColumn({
    id: "itemCount",
    header: "Items",
    cell: ({ getValue }) => String(getValue() || "0 Files"),
  }),
  buildColumn({
    id: "size",
    header: "Size",
    cell: ({ getValue }) => String(getValue() || "0 B"),
  }),
  buildColumn({
    id: "modifiedAt",
    header: "Modified",
    cell: ({ getValue }) => String(getValue() || "-"),
  }),
  buildActionsColumn<Record<string, unknown>>({
    width: 60,
    actions: [
      {
        label: "Open",
        icon: "i-lucide-folder-open",
        onSelect: (folder: Record<string, unknown>) => handleFolderClick(folder),
      },
      {
        label: "Details",
        icon: "i-lucide-info",
        onSelect: (folder: Record<string, unknown>) => {
          const { showFolderDetail } = useFileManager();
          showFolderDetail(folder);
        },
      },
      {
        label: "Copy URL",
        icon: "i-lucide-copy",
        onSelect: (folder: Record<string, unknown>) => void copyFolderUrl(folder),
      },
      ...(canDeleteFolder
        ? [
            {
              label: "Delete",
              icon: "i-lucide-trash-2",
              color: "error" as const,
              onSelect: (folder: Record<string, unknown>) => deleteFolderItem(folder),
            },
          ]
        : []),
    ],
  }),
]);

const debouncedLoading = ref(false);
let loadingTimer: ReturnType<typeof setTimeout> | undefined;
watch(
  () => props.loading,
  (value) => {
    if (loadingTimer) {
      clearTimeout(loadingTimer);
      loadingTimer = undefined;
    }
    if (value) {
      loadingTimer = setTimeout(() => {
        debouncedLoading.value = true;
      }, 180);
    } else {
      debouncedLoading.value = false;
    }
  },
  { immediate: true },
);
onBeforeUnmount(() => {
  if (loadingTimer) clearTimeout(loadingTimer);
});
</script>

<template>
  <div>
    <Transition name="loading-fade" mode="out-in">
      <div
        v-if="debouncedLoading && folders.length === 0"
        class="col-span-full"
      >
        <CommonLoadingState type="card" />
      </div>

      <div v-else-if="folders.length > 0" key="content">
        <FolderGrid
          v-if="viewMode !== 'list'"
          :folders="folders"
          :empty-title="emptyTitle"
          :empty-description="emptyDescription"
          :is-selection-mode="isSelectionMode"
          :selected-items="selectedItems"
          @folder-click="handleFolderClick"
          @toggle-selection="toggleItemSelection"
          @refresh-folders="() => emit('refresh-folders')"
        />

        <DataTableLazy
          v-else
          :bordered="false"
          header-name="Folders"
          :data="transformedFolders"
          :columns="folderColumns"
          :loading="false"
          :enable-row-selection="!moveState.moveMode"
          :selected-row-ids="selectedItems"
          @update:selected-rows="handleSelectionChange"
          @row-click="handleFolderClick"
        />
      </div>

      <div
        v-else-if="!loading && folders.length === 0"
        key="empty"
        class="text-center py-12"
      >
        <UIcon
          :name="getDefaultFolderIcon()"
          class="w-16 h-16 eapp-text-quaternary mx-auto mb-4"
        />
        <p class="text-lg font-medium eapp-text-tertiary">
          {{ emptyTitle }}
        </p>
        <p class="text-sm eapp-text-quaternary mt-1">{{ emptyDescription }}</p>
      </div>
    </Transition>
  </div>
</template>

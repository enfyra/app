<template>
  <div class="space-y-4">
    
    <div
      class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
    >
      
      <div v-if="transformedFolders.length > 0" class="contents">
        <FolderGridCard
          v-for="folder in transformedFolders"
          :key="folder.id"
          :folder="folder"
          :is-selection-mode="isSelectionMode"
          :selected-items="selectedItems"
          :move-mode="moveState.moveMode"
          :is-folder-disabled="isFolderDisabled(folder.id)"
          @folder-click="$emit('folder-click', $event)"
          @toggle-selection="$emit('toggle-selection', $event)"
          @refresh-folders="$emit('refresh-folders')"
          @copy-folder-url="copyFolderUrl"
          @delete-folder="deleteFolder"
        />
      </div>

      <div v-else class="col-span-full text-center py-12">
        <UIcon
          :name="getDefaultFolderIcon()"
          class="w-16 h-16 text-muted-foreground mx-auto mb-4"
        />
        <p class="text-lg font-medium text-muted-foreground">
          {{ emptyTitle }}
        </p>
        <p class="text-sm text-muted-foreground mt-1">
          {{ emptyDescription }}
        </p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useFileManagerMoveState } from '~/composables/file-manager/useFileManagerMoveState';
interface Props {
  folders: any[];
  emptyTitle?: string;
  emptyDescription?: string;
  isSelectionMode?: boolean;
  selectedItems?: string[];
}

const props = withDefaults(defineProps<Props>(), {
  emptyTitle: "No folders",
  emptyDescription: "No folders in this location",
  isSelectionMode: false,
  selectedItems: () => [],
});

const transformedFolders = computed(() => {
  return props.folders.map((folder: any) => {
    const fileCount = folder.children?.length || folder.files?.length || 0;
    const totalSize = folder.totalSize || folder.size || 0;
    return {
    ...folder,
    displayName: folder.name || "Untitled",
    icon: getFolderIcon(folder).name,
    iconColor: getFolderIcon(folder).color,
      fileCount: fileCount,
    modifiedAt: formatDate(folder.createdAt || folder.updatedAt),
      itemCount: `${fileCount} ${fileCount === 1 ? 'File' : 'Files'}`,
      size: formatFileSize(parseInt(totalSize.toString())),
    };
  });
});

const moveState = useFileManagerMoveState();

function isFolderDisabled(folderId: string) {
  return !!(
    moveState.value.moveMode &&
    moveState.value.selectedFolderIds?.includes(folderId)
  );
}

const emit = defineEmits<{
  "folder-click": [folder: any];
  "toggle-selection": [folderId: string];
  "refresh-folders": [];
}>();

const { getId } = useDatabase();
const notify = useNotify();

function deleteFolder(folder: any) {
  const { deleteFolder: deleteFolderFromManager } = useFileManager();
  deleteFolderFromManager(folder, () => emit("refresh-folders"));
}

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
</script>

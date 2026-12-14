<script setup lang="ts">
import { FormTableSelect } from '#components';

const props = defineProps<{
  modelValue: any[];
  tableOptions: { label: string; value: any }[];
  reservedNames?: string[];
  tableId?: number | string;
}>();

const notify = useNotify();
const { confirm } = useConfirm();
const relations = useModel(props, "modelValue");

const isEditing = ref(false);
const isNew = ref(false);
const editingIndex = ref<number | null>(null);
const currentRelation = ref<any>(null);
const relationErrors = ref<Record<number, Record<string, string>>>({});

const { ensureSchema, generateEmptyForm, validate } = useSchema("enfyra_relation");
const { isMobile, isTablet, isDesktop } = useScreen();

const currentTableName = computed(() => {
  if (!props.tableId) return "";
  return props.tableOptions.find(
    (table) => String(table.value) === String(props.tableId),
  )?.label ?? "";
});
const { schema: currentTableMetadata } = useSchema(currentTableName);
const incomingRelationRows = ref<any[]>([]);
const { execute: fetchIncomingRelations } = useApi<any>("/enfyra_relation", {
  query: computed(() => ({
    fields: "*,sourceTable.id,sourceTable.name,targetTable.id,targetTable.name,mappedBy.id,mappedBy.propertyName",
    filter: { targetTable: { _eq: props.tableId } },
    limit: 0,
  })),
  errorContext: "Fetch Incoming Relations",
});

watch(() => props.tableId, async (id) => {
  if (!id) {
    incomingRelationRows.value = [];
    return;
  }
  const response = await fetchIncomingRelations();
  incomingRelationRows.value = response?.data ?? [];
}, { immediate: true });

const showInverseModal = ref(false);
const inverseModalTarget = ref<any>(null);
const inversePropertyNameInput = ref('');
const inverseError = ref('');

const metadataInverseRelIds = computed(() => {
  const ids = new Set<string>();
  if (!currentTableMetadata.value) return ids;
  for (const rel of currentTableMetadata.value.relations || []) {
    if (rel.mappedById) ids.add(String(rel.mappedById));
  }
  return ids;
});

const incomingRelations = computed(() => {
  if (!props.tableId) return [];
  const tableId = String(props.tableId);
  const ownMappedByNames = new Set<string>();
  for (const r of relations.value) {
    if (r.mappedBy && typeof r.mappedBy === 'string') ownMappedByNames.add(r.mappedBy);
  }
  if (currentTableMetadata.value) {
    for (const rel of currentTableMetadata.value.relations || []) {
      if (rel.mappedBy && typeof rel.mappedBy === 'string') ownMappedByNames.add(rel.mappedBy);
    }
  }
  const ownInverseTargets = new Map<string, string>();
  for (const r of relations.value) {
    const targetId = typeof r.targetTable === 'object' ? String(r.targetTable?.id) : String(r.targetTable ?? '');
    if (targetId && r.type) ownInverseTargets.set(targetId, r.type);
  }
  if (currentTableMetadata.value) {
    for (const rel of currentTableMetadata.value.relations || []) {
      const targetId = String(rel.targetTableId);
      if (targetId && rel.type && !ownInverseTargets.has(targetId)) {
        ownInverseTargets.set(targetId, rel.type);
      }
    }
  }
  const incoming: any[] = [];
  for (const row of incomingRelationRows.value) {
    const rel = {
      ...row,
      sourceTableId: row.sourceTableId ?? row.sourceTable?.id,
      sourceTableName: row.sourceTableName ?? row.sourceTable?.name,
      targetTableId: row.targetTableId ?? row.targetTable?.id,
      targetTableName: row.targetTableName ?? row.targetTable?.name,
      mappedById: row.mappedById ?? row.mappedBy?.id,
    };
    if (String(rel.targetTableId) !== tableId) continue;
    if (ownMappedByNames.has(rel.propertyName)) continue;
    if (metadataInverseRelIds.value.has(String(rel.id))) continue;
    const ownType = ownInverseTargets.get(String(rel.sourceTableId));
    if (ownType && getInverseType(ownType) === rel.type) continue;
    incoming.push(rel);
  }
  return incoming;
});

function isInverseRelation(rel: any): boolean {
  if (rel.mappedBy?.id) return true;
  if (rel.mappedBy && typeof rel.mappedBy === 'string') return true;
  if (currentTableMetadata.value) {
    const match = currentTableMetadata.value.relations?.find(
      (r: any) => String(r.id) === String(rel.id),
    );
    if (match?.mappedBy || match?.mappedById) return true;
  }
  return false;
}

function resolveTargetTableName(rel: any): string | null {
  if (typeof rel.targetTable === 'object' && rel.targetTable?.id) {
    const match = props.tableOptions.find(
      (t) => String(t.value) === String(rel.targetTable.id),
    );
    return match?.label ?? null;
  }
  if (typeof rel.targetTable === 'string') return rel.targetTable;
  return rel.targetTableName ?? null;
}

function getInverseType(type: string): string {
  if (type === 'many-to-one') return 'one-to-many';
  if (type === 'one-to-many') return 'many-to-one';
  return type;
}

function openInverseModal(incoming: any) {
  inverseModalTarget.value = incoming;
  inversePropertyNameInput.value = '';
  inverseError.value = '';
  showInverseModal.value = true;
}

function confirmCreateInverse() {
  const incoming = inverseModalTarget.value;
  if (!incoming || !inversePropertyNameInput.value?.trim()) return;
  const name = inversePropertyNameInput.value.trim();
  if (!TABLE_NAME_FIELD_REGEX.test(name)) {
    inverseError.value = "Property name must be a valid identifier";
    notify.error("Invalid name", inverseError.value);
    return;
  }
  const reserved = (props.reservedNames || [])
    .map((n: any) => String(n ?? '').trim())
    .filter(Boolean);
  const exists =
    relations.value.some((r: any) => r.propertyName === name) ||
    reserved.includes(name);
  if (exists) {
    inverseError.value = "A field or relation with this name already exists";
    notify.error("Duplicate", inverseError.value);
    return;
  }
  inverseError.value = '';
  const inverseType = getInverseType(incoming.type);
  const sourceTableId = incoming.sourceTableId ?? incoming.sourceTable?.id ?? incoming.sourceTable;
  relations.value.push({
    propertyName: name,
    type: inverseType,
    targetTable: { id: sourceTableId },
    mappedBy: incoming.propertyName,
    isNullable: true,
    isPublished: true,
  });
  showInverseModal.value = false;
  inverseModalTarget.value = null;
  inversePropertyNameInput.value = '';
}

const hasFormChanges = ref(false);
const formEditorRef = ref();
const localRelationsWithKeys = computed(() => relations.value.map((r: any, i: number) => ({ ...r, _localKey: i })));
const localSelfKey = computed(() => (editingIndex.value != null ? editingIndex.value : null));

function getPermCount(relation: any): number {
  const perms = Array.isArray(relation?.fieldPermissions) ? relation.fieldPermissions : [];
  return perms.length;
}

const showPermModal = ref(false);
const permModalIndex = ref<number>(-1);
const permModalTarget = computed(() => {
  const rel = relations.value?.[permModalIndex.value];
  return {
    name: rel?.propertyName || "Unnamed",
    baseline: (rel?.isPublished ? "allow" : "deny") as "allow" | "deny",
  };
});

const activePerms = computed<any[]>({
  get: () => {
    const rel = relations.value?.[permModalIndex.value];
    return Array.isArray(rel?.fieldPermissions) ? rel.fieldPermissions : [];
  },
  set: (next: any[]) => {
    const idx = permModalIndex.value;
    if (idx < 0 || !relations.value?.[idx]) return;
    const nextRels = relations.value.slice();
    nextRels[idx] = { ...nextRels[idx], fieldPermissions: next };
    relations.value = nextRels;
  },
});

const tooltipsDisabled = computed(
  () => showPermModal.value || isEditing.value || showInverseModal.value,
);

function handleShieldClick(_rel: any, index: number) {
  permModalIndex.value = index;
  showPermModal.value = true;
}

async function handleDrawerClose() {
  if (!currentRelation.value) return;
  if (!hasFormChanges.value) {
    discardChanges();
    return;
  }
  isEditing.value = true;
  const ok = await confirm({
    title: "Unsaved Changes",
    content: "You have unsaved changes to this relation. Are you sure you want to close? All changes will be lost.",
    confirmText: "Discard Changes",
    cancelText: "Cancel",
  });
  if (ok) discardChanges();
}

function discardChanges() {
  formEditorRef.value?.confirmChanges();
  relationErrors.value = {};
  isEditing.value = false;
  isNew.value = false;
  currentRelation.value = null;
  editingIndex.value = null;
  hasFormChanges.value = false;
}

function createEmptyRelation(): any {
  return generateEmptyForm();
}

const currentRelationErrors = computed({
  get: () =>
    relationErrors.value[editingIndex.value ?? relations.value.length] || {},
  set: (val) => {
    relationErrors.value[editingIndex.value ?? relations.value.length] = val;
  },
});

async function openNewRelationModal() {
  await ensureSchema();
  isEditing.value = true;
  isNew.value = true;
  editingIndex.value = null;
  currentRelation.value = createEmptyRelation();
  hasFormChanges.value = false;
}

function editRelation(rel: any, index: number) {
  isEditing.value = true;
  isNew.value = false;
  editingIndex.value = index;
  currentRelation.value = { ...toRaw(rel) };
  hasFormChanges.value = false;
}

async function saveRelation() {
  const rel = currentRelation.value;
  const index = editingIndex.value ?? relations.value.length;
  const customValidators = {
    propertyName: (value: string) => {
      if (!value?.trim()) return "Relation name is required";
      if (!TABLE_NAME_FIELD_REGEX.test(value.trim())) return "Invalid name";
      const trimmed = value.trim();
      const reserved = (props.reservedNames || [])
        .map((n: any) => String(n ?? '').trim())
        .filter(Boolean);
      if (reserved.includes(trimmed)) return "Field name already exists";
      return null;
    },
  };
  const { isValid, errors } = validate(rel, customValidators);

  if (!isValid) {
    relationErrors.value[index] = errors;
    return;
  }

  const uniqueOk = await formEditorRef.value?.validateAllUniqueFields?.();
  if (uniqueOk === false) {
    return;
  }

  delete relationErrors.value[index];

  const newRel = { ...rel };

  if (isNew.value) {
    relations.value.push(newRel);
  } else if (editingIndex.value != null) {
    relations.value.splice(editingIndex.value, 1, newRel);
  }

  formEditorRef.value?.confirmChanges();

  isEditing.value = false;
  isNew.value = false;
  currentRelation.value = null;
  editingIndex.value = null;
  hasFormChanges.value = false;
}

async function removeRelation(index: number) {
  const rel = relations.value?.[index];
  const displayName = String(rel?.propertyName ?? "Unnamed");
  const ok = await confirm({
    title: "Remove Relation",
    content: `Remove relation "${displayName}"? You can still cancel by discarding changes before saving.`,
  });
  if (!ok) return;
  relations.value.splice(index, 1);
}
function getMobileRelationActions(rel: any, index: number) {
  return [
    { label: 'Edit relation', icon: 'lucide:pencil', onClick: () => editRelation(rel, index) },
    ...(getId(rel) && !isInverseRelation(rel) ? [{
      label: rel.isPublished ? 'Unpublish relation' : 'Publish relation',
      icon: rel.isPublished ? 'lucide:eye-off' : 'lucide:eye',
      onClick: () => { rel.isPublished = !rel.isPublished; },
    }] : []),
    { label: `Field permissions (${getPermCount(rel)})`, icon: 'lucide:shield', onClick: () => handleShieldClick(rel, index) },
  ];
}
</script>

<template>
  <div class="space-y-2 mt-6">
    <div class="flex items-center justify-between gap-3">
      <h3 class="flex items-center gap-2 text-base font-semibold text-highlighted lg:text-lg">
        <UIcon name="lucide:git-branch" class="size-5 text-muted" />
        Relations
      </h3>
      <UButton
        v-if="!isDesktop"
        icon="lucide:plus"
        label="Add Relation"
        size="sm"
        class="relative h-8 pointer-coarse:before:absolute pointer-coarse:before:-inset-y-1.5 pointer-coarse:before:inset-x-0 pointer-coarse:before:content-['']"
        loading-auto
        @click="openNewRelationModal()"
      />
    </div>
    <div v-if="!isDesktop && relations.length" class="divide-y divide-[var(--control-border)] overflow-hidden rounded-[var(--radius-control)] border border-[var(--control-border)] bg-[var(--control-bg)] shadow-theme-xs">
      <TableSchemaFieldItem
        v-for="(rel, index) in relations"
        :key="rel.id ?? index"
        :name="rel.propertyName || 'Unnamed'"
        icon="lucide:link"
        :actions="getMobileRelationActions(rel, index)"
        :delete-action="{
          label: `Delete relation ${rel.propertyName || 'Unnamed'}`,
          icon: 'lucide:trash',
          disabled: !!rel.isSystem,
          onClick: () => removeRelation(index),
        }"
        @edit="editRelation(rel, index)"
      >
        <span class="flex flex-wrap items-center gap-x-2 gap-y-1">
          <UBadge v-if="rel.type" size="xs" color="neutral" variant="soft" :label="rel.type" />
          <UBadge v-if="isInverseRelation(rel)" size="xs" color="neutral" variant="soft" label="inverse" />
          <UBadge v-else-if="getId(rel) && !rel.isPublished" size="xs" color="warning" variant="soft" label="Unpublished" />
          <span v-if="rel.isNullable">nullable</span>
        </span>
        <span v-if="rel.targetTable || rel.targetTableName" class="flex min-w-0 items-start gap-1.5">
          <UIcon name="lucide:arrow-right" class="size-3.5 shrink-0" />
          <span class="min-w-0 line-clamp-2 font-mono [overflow-wrap:anywhere]" :title="resolveTargetTableName(rel) ?? 'Unknown'">{{ resolveTargetTableName(rel) ?? 'Unknown' }}</span>
        </span>
        <span v-if="getPermCount(rel)" class="block">{{ getPermCount(rel) }} permissions</span>
      </TableSchemaFieldItem>
    </div>
    <template v-if="isDesktop">
      <div
        v-for="(rel, index) in relations"
        :key="rel.id ?? index"
        class="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 rounded-[var(--radius-control)] border border-[var(--control-border)] bg-[var(--control-bg)] shadow-theme-xs transition cursor-pointer"
        @click="editRelation(rel, index)"
        tabindex="0"
        role="button"
        :aria-label="`Edit relation ${rel.propertyName || 'Unnamed'}`"
        @keydown.enter.prevent="editRelation(rel, index)"
        @keydown.space.prevent="editRelation(rel, index)"
      >
        <div class="flex items-center gap-2 min-w-0 flex-1 order-1">
          <UIcon name="lucide:link" class="w-4 h-4 text-muted-foreground shrink-0" />
          <span class="text-sm font-medium truncate flex-1 min-w-0" :title="rel.propertyName || 'Unnamed'">
            {{ rel.propertyName || "Unnamed" }}
          </span>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 basis-full lg:basis-auto order-3 lg:order-2 [&>*]:whitespace-nowrap">
          <UBadge v-if="isInverseRelation(rel)" size="xs" variant="soft" color="warning">inverse</UBadge>
          <UBadge size="xs" color="info" v-if="rel.type">{{ rel.type }}</UBadge>
          <UBadge size="xs" color="info" v-if="rel.targetTable || rel.targetTableName">
            →
            {{ resolveTargetTableName(rel) ?? 'Unknown' }}
          </UBadge>
          <UBadge size="xs" color="info" v-if="rel.isNullable">nullable</UBadge>
        </div>

        <div class="flex items-center gap-1 shrink-0 order-2 lg:order-3">
          <UTooltip
            v-if="getId(rel) && !isInverseRelation(rel)"
            :text="rel.isPublished ? 'Published' : 'Unpublished'"
            :delay-duration="0"
            :disabled="tooltipsDisabled"
          >
            <UButton
              :icon="rel.isPublished ? 'lucide:eye' : 'lucide:eye-off'"
              :aria-label="rel.isPublished ? 'Unpublish relation' : 'Publish relation'"
              :color="rel.isPublished ? 'success' : 'neutral'"
              variant="ghost"
              size="xs"
              class="pointer-coarse:min-h-[44px] pointer-coarse:min-w-[44px] cursor-pointer"
              @click.stop="rel.isPublished = !rel.isPublished"
            />
          </UTooltip>
          <UTooltip
            :text="`Field permissions (${getPermCount(rel)})`"
            :delay-duration="0"
            :disabled="tooltipsDisabled"
          >
            <UChip
              :text="String(getPermCount(rel))"
              size="md"
              color="secondary"
              :show="true"
            >
              <UButton
                icon="lucide:shield"
                aria-label="Field permissions"
                color="secondary"
                variant="ghost"
                size="xs"
                class="pointer-coarse:min-h-[44px] pointer-coarse:min-w-[44px] cursor-pointer"
                @click.stop="handleShieldClick(rel, index)"
              />
            </UChip>
          </UTooltip>
          <UButton
            icon="lucide:trash"
            aria-label="Delete relation"
            color="error"
            variant="ghost"
            size="xs"
            :disabled="rel.isSystem"
            class="pointer-coarse:min-h-[44px] pointer-coarse:min-w-[44px] cursor-not-allowed enabled:cursor-pointer"
            @click.stop="removeRelation(index)"
          />
        </div>
      </div>
    </template>

    <div v-if="!isDesktop && incomingRelations.length" class="divide-y divide-[var(--control-border)] overflow-hidden rounded-[var(--radius-control)] border border-dashed border-[var(--control-border)] bg-[var(--control-bg)] shadow-theme-xs">
      <TableSchemaFieldItem
        v-for="incoming in incomingRelations"
        :key="incoming.id"
        :name="`${incoming.sourceTableName ?? 'unknown'}.${incoming.propertyName}`"
        icon="lucide:arrow-down-left"
        :editable="false"
        :actions="[{ label: 'Create inverse relation', icon: 'lucide:plus', onClick: () => openInverseModal(incoming) }]"
      >
        <span class="flex flex-wrap items-center gap-2">
          <UBadge size="xs" variant="soft" color="neutral" :label="incoming.type" />
          <span>incoming</span>
        </span>
      </TableSchemaFieldItem>
    </div>
    <template v-if="isDesktop">
      <div
        v-for="incoming in incomingRelations"
        :key="'incoming-' + incoming.id"
        class="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 rounded-[var(--radius-control)] border border-dashed border-[var(--control-border)] bg-[var(--control-bg)] shadow-theme-xs transition"
      >
        <div class="flex items-center gap-2 min-w-0 flex-1 order-1">
          <UIcon name="lucide:arrow-down-left" class="w-4 h-4 text-muted-foreground shrink-0" />
          <span
            class="text-sm text-muted-foreground truncate flex-1 min-w-0"
            :title="`${incoming.sourceTableName ?? 'unknown'}.${incoming.propertyName}`"
          >
            {{ incoming.sourceTableName ?? 'unknown' }}.{{ incoming.propertyName }}
          </span>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 basis-full lg:basis-auto order-3 lg:order-2 [&>*]:whitespace-nowrap">
          <UBadge size="xs" variant="soft" color="neutral">{{ incoming.type }}</UBadge>
          <UBadge size="xs" variant="soft" color="neutral">incoming</UBadge>
        </div>
        <UButton
          icon="lucide:plus"
          label="Create Inverse"
          color="primary"
          variant="soft"
          size="xs"
          class="shrink-0 order-2 lg:order-3"
          @click.stop="openInverseModal(incoming)"
        />
      </div>
    </template>

    <div v-if="isDesktop" class="flex justify-end pt-2">
      <UButton
        icon="lucide:plus"
        label="Add Relation"
        @click.stop="openNewRelationModal()"
        class="relative z-10"
        color="primary"
        variant="solid"
        size="md"
      />
    </div>
  </div>

  <FieldPermissionManageModal
    v-model:open="showPermModal"
    v-model:permissions="activePerms"
    target-type="relation"
    :target-name="permModalTarget.name"
    :baseline="permModalTarget.baseline"
  />

  <CommonDrawer
    :handle="false"
    v-model="isEditing"
    direction="right"
    :footer-hint="isNew ? 'Ready to create new relation?' : 'Ready to update relation?'"
    :primary-action="{
      label: isNew ? 'Create Relation' : 'Update Relation',
      icon: 'lucide:check',
      onClick: saveRelation,
    }"
    @update:model-value="(open) => { if (!open) handleDrawerClose() }"
  >
    <template #header>
      <div class="flex items-start justify-between gap-3 w-full">
        <div :class="(isMobile || isTablet) ? 'flex items-center gap-2 min-w-0 flex-1' : 'flex items-center gap-3 min-w-0 flex-1'">
        <div
          :class="(isMobile || isTablet) ? 'accent-tile accent-tile-primary flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg shadow-theme-xs' : 'accent-tile accent-tile-primary flex h-10 w-10 items-center justify-center rounded-xl shadow-theme-xs'"
        >
          <UIcon name="lucide:git-branch" :class="(isMobile || isTablet) ? 'text-xs text-current' : 'text-sm text-current'" />
        </div>
        <div class="min-w-0 flex-1">
          <h2 :class="(isMobile || isTablet) ? 'text-base font-semibold text-[var(--text-primary)] truncate' : 'text-xl font-semibold text-[var(--text-primary)]'">
            {{ isNew ? "Add Relation" : "Edit Relation" }}
          </h2>
          <p :class="(isMobile || isTablet) ? 'text-xs text-muted-foreground truncate' : 'text-sm text-muted-foreground'">
            {{
              currentRelation?.propertyName ||
              "Configure relation properties"
            }}
          </p>
        </div>
      </div>
      </div>
    </template>

      <template #body>
        <div :class="(isMobile || isTablet) ? 'space-y-3' : 'space-y-6'" v-if="currentRelation">
          <div class="space-y-5">
            <div :class="(isMobile || isTablet) ? 'flex items-center gap-1.5 mb-3' : 'flex items-center gap-2 mb-4'">
              <UIcon name="lucide:git-branch" class="text-info" :size="(isMobile || isTablet) ? '16' : '18'" />
              <h3 :class="(isMobile || isTablet) ? 'text-sm font-semibold text-[var(--text-primary)]' : 'text-lg font-semibold text-[var(--text-primary)]'">
                Relation Properties
              </h3>
            </div>
            <TableInverseRelationInfo
              v-if="isInverseRelation(currentRelation)"
              class="mb-5 md:mb-6"
              :relation="currentRelation"
              :table-options="tableOptions"
            />
            <FormEditorLazy
              ref="formEditorRef"
              v-model="currentRelation"
              v-model:errors="currentRelationErrors"
              tableName="enfyra_relation"
              @has-changed="(hasChanged) => hasFormChanges = hasChanged"
              unique-check-mode="local"
              :unique-local-records="localRelationsWithKeys"
              :unique-local-self-key="localSelfKey"
              :excluded="isInverseRelation(currentRelation) ? [
                'id', 'createdAt', 'updatedAt', 'isSystem', 'isPublished',
                'sourceTable', 'foreignKeyColumn', 'referencedColumn', 'constraintName',
                'junctionTableName', 'junctionSourceColumn', 'junctionTargetColumn',
                'type', 'targetTable', 'isNullable', 'isUpdatable', 'mappedBy', 'onDelete', 'metadata',
                'fieldPermissions'
              ] : [
                'id', 'createdAt', 'updatedAt', 'isSystem', 'isPublished',
                'sourceTable', 'foreignKeyColumn', 'referencedColumn', 'constraintName',
                'junctionTableName', 'junctionSourceColumn', 'junctionTargetColumn',
                'mappedBy',
                'fieldPermissions'
              ]"
              :field-map="{
                type: {
                  type: 'enum',
                  options: relationTypes,
                },
                targetTable: {
                  component: FormTableSelect,
                },
              }"
            />
            <TableInverseToggle
              v-if="!isInverseRelation(currentRelation) && !currentRelation?.id"
              v-model="currentRelation.inversePropertyName"
              class="mt-3"
            />
          </div>
        </div>
      </template>

    </CommonDrawer>

    <CommonModal
      v-model:open="showInverseModal"
      :handle="false"
      :cancel-action="{ label: 'Cancel', onClick: () => (showInverseModal = false) }"
      :primary-action="{
        label: 'Create',
        disabled: !inversePropertyNameInput?.trim(),
        onClick: confirmCreateInverse,
      }"
    >
      <template #header>
        <div class="text-lg font-semibold">Create Inverse Relation</div>
      </template>
      <template #body>
        <div class="space-y-4" v-if="inverseModalTarget">
          <p class="text-sm text-[var(--text-secondary)]">
            Create an inverse for
            <span class="font-semibold text-[var(--text-primary)]">{{ inverseModalTarget.sourceTableName ?? 'unknown' }}.{{ inverseModalTarget.propertyName }}</span>
            ({{ inverseModalTarget.type }})
          </p>
          <p class="text-sm text-[var(--text-secondary)]">
            This will create a <span class="font-semibold">{{ getInverseType(inverseModalTarget.type) }}</span> relation on this table.
          </p>
          <UFormField label="Property Name" required v-bind="inverseError ? { error: inverseError } : {}" class="w-full">
            <UInput
              v-model="inversePropertyNameInput"
              placeholder="e.g. orders, comments, children"
              autofocus
              class="w-full"
              @update:model-value="inverseError = ''"
              @keydown.enter="confirmCreateInverse"
            />
          </UFormField>
        </div>
      </template>
    </CommonModal>

</template>

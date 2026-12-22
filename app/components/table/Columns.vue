<script setup lang="ts">
import { columnTypes, mongoColumnTypes } from '~/types/database';
import {
  isMongoPrimaryKeyColumn,
  normalizeMongoPrimaryKeyColumn,
} from '~/utils/schema/mongo-primary-key';
import { normalizeColumnPublication } from '~/utils/schema/column-publication';
import { TABLE_CELL_FORMATTER_EXAMPLE, validateTableCellFormatter } from '~/utils/data-table-cell-formatter';
import { tableCellMaxLength, withRichTextMetadata, withTableCellMetadata } from '~/utils/column-display-metadata';
import {
  normalizeColumnOptions,
  validateColumnOptions,
} from '~/utils/schema/column-options';

const props = defineProps<{
  modelValue: any[];
  reservedNames?: string[];
}>();

const { confirm } = useConfirm();
const isEditing = ref(false);
const editingIndex = ref<number | null>(null);
const currentColumn = ref<any>(null);
const formatterExampleOpen = ref(false);
const originalColumn = ref('');
const tableCellFormatter = computed({
  get: () => String(currentColumn.value?.metadata?.tableCell?.formatter ?? ''),
  set: (source: string) => {
    if (!currentColumn.value) return;
    currentColumn.value.metadata = withTableCellMetadata(currentColumn.value.metadata, { formatter: source });
  },
});
const tableCellMaxCharacters = computed({
  get: () => tableCellMaxLength(currentColumn.value?.metadata),
  set: (value: number | null) => {
    if (!currentColumn.value) return;
    currentColumn.value.metadata = withTableCellMetadata(currentColumn.value.metadata, {
      maxLength: value === tableCellMaxLength(null) ? null : value,
    });
  },
});
const richTextToolbar = computed({
  get: () => String(currentColumn.value?.metadata?.richText?.toolbar ?? ''),
  set: (toolbar: string) => {
    if (!currentColumn.value) return;
    const existing = currentColumn.value.metadata?.richText ?? {};
    currentColumn.value.metadata = withRichTextMetadata(currentColumn.value.metadata, {
      ...existing,
      toolbar: toolbar.trim() || undefined,
    });
  },
});
const richTextPlugins = computed({
  get: () => currentColumn.value?.metadata?.richText?.plugins ?? richTextDefaultPlugins,
  set: (plugins: string[]) => {
    if (!currentColumn.value) return;
    const existing = currentColumn.value.metadata?.richText ?? {};
    currentColumn.value.metadata = withRichTextMetadata(currentColumn.value.metadata, {
      ...existing,
      plugins,
    });
  },
});
const richTextPluginOptions = [
  { label: 'Links', value: 'link' },
  { label: 'Lists', value: 'lists' },
  { label: 'Code blocks', value: 'code' },
  { label: 'Tables', value: 'table' },
];
const richTextDefaultPlugins = richTextPluginOptions.map(item => item.value);
const richTextPluginsAreDefault = computed(() => currentColumn.value?.metadata?.richText?.plugins === undefined);
function useDefaultRichTextPlugins() {
  if (!currentColumn.value) return;
  const existing = currentColumn.value.metadata?.richText ?? {};
  currentColumn.value.metadata = withRichTextMetadata(currentColumn.value.metadata, {
    ...existing,
    plugins: undefined,
  });
}
function setRichTextPlugin(plugin: string, checked: boolean) {
  const selected: string[] = richTextPlugins.value;
  richTextPlugins.value = checked
    ? [...new Set([...selected, plugin])]
    : selected.filter((value: string) => value !== plugin);
}
const columns = useModel(props, "modelValue");
const isNew = ref(false);
const errors = ref<Record<string, string>>({});

const { ensureSchema, generateEmptyForm, validate } = useSchema("enfyra_column");
const { dbType, deleteIds, getIdFieldName, isMongoDB } = useDatabase();
const hasFormChanges = ref(false);
const formEditorRef = ref();
const localColumnsWithKeys = computed(() => columns.value.map((c: any, i: number) => ({ ...c, _localKey: i })));
const localSelfKey = computed(() => (editingIndex.value != null ? editingIndex.value : null));
const displayColumns = computed(() =>
  columns.value.map((column: any) =>
    isMongoDB.value ? normalizeMongoPrimaryKeyColumn(column) : column,
  ),
);

function getPermCount(column: any): number {
  const perms = Array.isArray(column?.fieldPermissions) ? column.fieldPermissions : [];
  return perms.length;
}

function getRuleCount(column: any): number {
  const rules = Array.isArray(column?.rules) ? column.rules : [];
  return rules.length;
}

const showPermModal = ref(false);
const permModalIndex = ref<number>(-1);
const permModalTarget = computed(() => {
  const col = columns.value?.[permModalIndex.value];
  return {
    name: col?.name || "Unnamed",
    baseline: (col?.isPublished ? "allow" : "deny") as "allow" | "deny",
  };
});

const showRuleModal = ref(false);
const ruleModalIndex = ref<number>(-1);
const ruleModalTarget = computed(() => {
  const col = columns.value?.[ruleModalIndex.value];
  return {
    name: col?.name || "Unnamed",
    type: col?.type || "varchar",
  };
});

const nullableBeforeUnpublish = new WeakMap<object, { value: boolean | undefined; present: boolean }>();

function preservePublicationDraft(source: any, target: any) {
  const previous = nullableBeforeUnpublish.get(toRaw(source));
  if (previous) nullableBeforeUnpublish.set(toRaw(target), previous);
  return target;
}

const activeRules = computed<any[]>({
  get: () => {
    const col = columns.value?.[ruleModalIndex.value];
    return Array.isArray(col?.rules) ? col.rules : [];
  },
  set: (next: any[]) => {
    const idx = ruleModalIndex.value;
    if (idx < 0 || !columns.value?.[idx]) return;
    const nextCols = columns.value.slice();
    nextCols[idx] = preservePublicationDraft(nextCols[idx], { ...nextCols[idx], rules: next });
    columns.value = nextCols;
  },
});

const activePerms = computed<any[]>({
  get: () => {
    const col = columns.value?.[permModalIndex.value];
    return Array.isArray(col?.fieldPermissions) ? col.fieldPermissions : [];
  },
  set: (next: any[]) => {
    const idx = permModalIndex.value;
    if (idx < 0 || !columns.value?.[idx]) return;
    const nextCols = columns.value.slice();
    nextCols[idx] = preservePublicationDraft(nextCols[idx], { ...nextCols[idx], fieldPermissions: next });
    columns.value = nextCols;
  },
});

const tooltipsDisabled = computed(
  () => showPermModal.value || showRuleModal.value || isEditing.value,
);

function handleShieldClick(_column: any, index: number) {
  permModalIndex.value = index;
  showPermModal.value = true;
}

function handleRuleClick(_column: any, index: number) {
  ruleModalIndex.value = index;
  showRuleModal.value = true;
}

async function handleDrawerClose() {
  if (!currentColumn.value) return;
  if (!hasFormChanges.value && JSON.stringify(currentColumn.value) === originalColumn.value) {
    discardChanges();
    return;
  }
  isEditing.value = true;
  const ok = await confirm({
    title: "Unsaved Changes",
    content: "You have unsaved changes to this column. Are you sure you want to close? All changes will be lost.",
    confirmText: "Discard Changes",
    cancelText: "Cancel",
  });
  if (ok) discardChanges();
}

function discardChanges() {
  formEditorRef.value?.confirmChanges();
  errors.value = {};
  isEditing.value = false;
  isNew.value = false;
  currentColumn.value = null;
  editingIndex.value = null;
  originalColumn.value = '';
  hasFormChanges.value = false;
  formatterExampleOpen.value = false;
}

function handleUuidType(column: any): any {
  if (column.type === "uuid" && column.isPrimary === true) {
    column.isGenerated = true;
    delete column.defaultValue;
  }
  return column;
}

function createEmptyColumn(): any {
  return generateEmptyForm();
}

function normalizeColumnForDatabase(column: any): any {
  const normalizedColumn = normalizeColumnOptions(
    normalizeColumnPublication(column),
  );
  return isMongoDB.value ? normalizeMongoPrimaryKeyColumn(normalizedColumn) : normalizedColumn;
}

function toggleColumnPublished(column: any) {
  const key = toRaw(column);
  if (column.isPublished) {
    nullableBeforeUnpublish.set(key, {
      value: column.isNullable,
      present: Object.hasOwn(column, 'isNullable'),
    });
    column.isPublished = false;
    normalizeColumnPublication(column);
    return;
  }

  column.isPublished = true;
  const previous = nullableBeforeUnpublish.get(key);
  if (previous) {
    if (previous.present) column.isNullable = previous.value;
    else delete column.isNullable;
    nullableBeforeUnpublish.delete(key);
  }
}

function isPrimaryColumn(column: any): boolean {
  if (!column) return false;
  return isMongoDB.value
    ? isMongoPrimaryKeyColumn(column)
    : column.name === getIdFieldName() || column.isPrimary === true;
}

function editColumn(col: any, index: number) {
  isEditing.value = true;

  if (!col) return;
  editingIndex.value = index;
  currentColumn.value = normalizeColumnForDatabase(
    structuredClone(toRaw(col)),
  );

  handleUuidType(currentColumn.value);
  originalColumn.value = JSON.stringify(currentColumn.value);
  hasFormChanges.value = false;
  formatterExampleOpen.value = false;
}

async function saveColumn() {
  normalizeColumnOptions(currentColumn.value);
  const customValidators = {
    name: (value: string) => {
      if (!value?.trim()) {
        return "Column name is required";
      }
      if (!TABLE_NAME_FIELD_REGEX.test(value)) {
        return "Only letters (a-z, A-Z), numbers, _ allowed and must start with a letter!";
      }
      const trimmed = value.trim();
      const reserved = (props.reservedNames || [])
        .map((n: any) => String(n ?? '').trim())
        .filter(Boolean)
      if (reserved.includes(trimmed)) {
        return "Field name already exists";
      }
      return null;
    },
    type: (value: string) => {
      if (!value) {
        return "Must select data type";
      }
      return null;
    },
    options: (value: unknown) =>
      validateColumnOptions(currentColumn.value?.type, value),
  };

  const formatterError = validateTableCellFormatter(tableCellFormatter.value);
  if (formatterError) {
    errors.value = { ...errors.value, tableCellFormatter: formatterError };
    return;
  }
  const { tableCellFormatter: _formatterError, ...otherErrors } = errors.value;
  errors.value = otherErrors;

  const { isValid, errors: validationErrors } = validate(currentColumn.value, customValidators);
  
  if (!isValid) {
    errors.value = validationErrors;
    return;
  }

  const uniqueOk = await formEditorRef.value?.validateAllUniqueFields?.();
  if (uniqueOk === false) {
    return;
  }

  const newCol = normalizeColumnForDatabase({ ...currentColumn.value });

  handleUuidType(newCol);

  if (isNew.value) {
    columns.value.push(newCol);
  } else if (editingIndex.value != null) {
    columns.value.splice(editingIndex.value, 1, preservePublicationDraft(columns.value[editingIndex.value], newCol));
  }

  formEditorRef.value?.confirmChanges();
  
  isEditing.value = false;
  isNew.value = false;
  currentColumn.value = null;
  editingIndex.value = null;
  originalColumn.value = '';
  hasFormChanges.value = false;
  formatterExampleOpen.value = false;
}

async function addNewColumn() {
  await ensureSchema();
  isNew.value = true;
  isEditing.value = true;
  currentColumn.value = createEmptyColumn();
  currentColumn.value.isNullable = true;
  currentColumn.value.isUpdatable = true;
  currentColumn.value.isPrimary = false; 
  currentColumn.value.isGenerated = false; 
  currentColumn.value.isSystem = false; 
  editingIndex.value = null;
  deleteIds(currentColumn.value);

  currentColumn.value.type = isMongoDB.value ? "string" : "varchar";

  normalizeColumnForDatabase(currentColumn.value);
  handleUuidType(currentColumn.value);
  originalColumn.value = JSON.stringify(currentColumn.value);
  hasFormChanges.value = false;
  formatterExampleOpen.value = false;
}

async function removeColumn(index: number) {
  const col = columns.value?.[index];
  const displayName = String(col?.name ?? "Unnamed");
  const ok = await confirm({
    title: "Remove Column",
    content: `Remove column "${displayName}"? You can still cancel by discarding changes before saving.`,
  });
  if (!ok) return;
  columns.value.splice(index, 1);
}

function getUuidTypeMap(isPrimary: boolean) {
  if (isPrimary) {
    return {
      defaultValue: {
        type: "text",
        disabled: true,
        placeholder: "Auto-generated UUID",
      },
      isGenerated: {
        type: "boolean",
        disabled: true,
        default: true,
      },
      options: {
        excluded: true,
      },
    };
  }
  return {
    options: {
      excluded: true,
    },
  };
}

function getArrayEnumTypeMap(currentType: string, options: any[]) {
  return {
    options: {
      type: "array-tags",
    },
    defaultValue: {
      type: currentType,
      options,
      ...(!options?.length && {
        excluded: true,
      }),
    },
  };
}

const { isMobile, isTablet, isDesktop } = useScreen();

function getDefaultValueType(columnType: string) {
  switch (columnType) {
    case "boolean":
    case "bool":
      return "boolean";

    case "int":
    case "float":
    case "double":
      return "number";

    case "long":
    case "bigint":
    case "decimal":
      return "text";

    case "date":
      return "date";

    case "datetime":
    case "timestamp":
      return columnType;

    case "string":
    case "text":
    case "longtext":
    case "richtext":
    case "varchar":
    case "uuid":
    case "objectId":
    case "ObjectId":
      return "text";

    case "code":
    case "simple-json":
    case "json":
    case "object":
    case "array":
      return "code";

    case "array-select":
      return "array-select";

    case "enum":
      return "enum";

    default:
      return "text";
  }
}

const typeMap = computed(() => {
  const currentType = currentColumn.value?.type;
  const editingPrimaryColumn = isPrimaryColumn(currentColumn.value);
  const availableColumnTypes = editingPrimaryColumn
    ? isMongoDB.value
      ? mongoColumnTypes.filter((colType) => colType.value === "objectId")
      : columnTypes.filter((colType) => ["uuid", "int"].includes(colType.value))
    : isMongoDB.value
      ? mongoColumnTypes
      : columnTypes.filter(
          (colType) =>
            colType.value !== "longtext" ||
            ["mysql", "mariadb"].includes(dbType.value ?? ""),
        );

  return {
    type: {
      type: "enum",
      options: availableColumnTypes,
      default: editingPrimaryColumn && isMongoDB.value ? "objectId" : undefined, 
    },
    name: {
      disabled: editingPrimaryColumn,
    },
    isNullable: {
      disabled: currentColumn.value?.isPublished === false,
    },
    defaultValue: getDefaultValueType(currentType),
    
    ...(currentType === "uuid" && getUuidTypeMap(editingPrimaryColumn)),
    
    ...(["array-select", "enum"].includes(currentType) &&
      getArrayEnumTypeMap(currentType, currentColumn.value?.options)),

    ...(currentType === "decimal" && {
      options: {
        type: "code",
        componentProps: {
          language: "json",
        },
      },
    }),

    ...(["text", "longtext"].includes(currentType) && {
      defaultValue: {
        excluded: true,
      },
    }),

    ...(["simple-json", "json", "object", "array"].includes(currentType) && {
      defaultValue: {
        type: "code",
        componentProps: {
          language: "json",
        },
      },
    }),

    ...(!["array-select", "enum", "decimal"].includes(currentType) &&
      currentType !== "uuid" && {
        options: {
          excluded: true,
        },
      }),
  };
});

onMounted(async () => {
  await ensureSchema();
  const primaryColumn = createEmptyColumn();
  const { getIdFieldName, isMongoDB } = useDatabase();
  primaryColumn.name = getIdFieldName();
  primaryColumn.type = isMongoDB.value ? "objectId" : "int"; 
  primaryColumn.isPrimary = true;
  primaryColumn.isGenerated = true;
  primaryColumn.isNullable = false;
  deleteIds(primaryColumn);
  if (!columns.value.length) columns.value.push(primaryColumn);
  if (isMongoDB.value) {
    columns.value = columns.value.map((column: any) =>
      normalizeMongoPrimaryKeyColumn(column),
    );
  }
});

function handleTypeChange(newType: string, oldType: string) {
  if (!currentColumn.value) return;

  if (newType === "uuid" && oldType !== "uuid") {
    handleUuidType(currentColumn.value);
  } else if (oldType === "uuid" && newType !== "uuid") {
    if (!currentColumn.value.isPrimary) {
      currentColumn.value.isGenerated = false;
    }
    const defaultValueType = getDefaultValueType(newType);
    if (defaultValueType) {
      currentColumn.value.defaultValue = null;
    }
  }
  normalizeColumnOptions(currentColumn.value);
}

function handleOptionsChange(currentType: string, newOptions: any[]) {
  if (!currentColumn.value) return;
  if (!["array-select", "enum"].includes(currentType)) return;

  if (!newOptions || newOptions.length === 0) {
    if (currentColumn.value.defaultValue) {
      delete currentColumn.value.defaultValue;
    }
    return;
  }

  if (currentColumn.value.defaultValue) {
    if (currentType === "array-select") {
      
      if (Array.isArray(currentColumn.value.defaultValue)) {
        currentColumn.value.defaultValue =
          currentColumn.value.defaultValue.filter((value: any) => {
            const val = typeof value === "object" ? value.value : value;
            return newOptions.includes(val);
          });
      }
    } else if (currentType === "enum") {
      
      const val =
        typeof currentColumn.value.defaultValue === "object"
          ? currentColumn.value.defaultValue.value
          : currentColumn.value.defaultValue;

      if (!newOptions.includes(val)) {
        currentColumn.value.defaultValue = null;
      }
    }
  }
}

watch(
  () => [currentColumn.value?.type, currentColumn.value?.options],
  ([newType, newOptions], [oldType]) => {
    if (newType !== oldType) {
      handleTypeChange(newType, oldType);
    }

    if (newType && ["array-select", "enum"].includes(newType)) {
      handleOptionsChange(newType, newOptions);
    }
  },
  { deep: true }
);
function getMobileColumnActions(column: any, index: number) {
  return [
    { label: 'Edit column', icon: 'lucide:pencil', onClick: () => editColumn(column, index) },
    ...(!isPrimaryColumn(column) ? [
      {
        label: column.isPublished ? 'Unpublish column' : 'Publish column',
        icon: column.isPublished ? 'lucide:eye-off' : 'lucide:eye',
        onClick: () => toggleColumnPublished(column),
      },
      { label: `Field permissions (${getPermCount(column)})`, icon: 'lucide:shield', onClick: () => handleShieldClick(column, index) },
      { label: `Validation rules (${getRuleCount(column)})`, icon: 'lucide:ruler', onClick: () => handleRuleClick(column, index) },
    ] : []),
  ];
}
</script>

<template>
  <div class="space-y-2">
    <div class="flex items-center justify-between gap-3">
      <h3 class="flex items-center gap-2 text-base font-semibold text-highlighted lg:text-lg">
        <UIcon name="lucide:columns" class="size-5 text-muted" />
        Columns
      </h3>
      <UButton
        v-if="!isDesktop"
        icon="lucide:plus"
        label="Add Column"
        size="sm"
        class="relative h-8 pointer-coarse:before:absolute pointer-coarse:before:-inset-y-1.5 pointer-coarse:before:inset-x-0 pointer-coarse:before:content-['']"
        loading-auto
        @click="addNewColumn()"
      />
    </div>
    <div v-if="!isDesktop && displayColumns.length" class="divide-y divide-[var(--control-border)] overflow-hidden rounded-[var(--radius-control)] border border-[var(--control-border)] bg-[var(--control-bg)] shadow-theme-xs">
      <TableSchemaFieldItem
        v-for="(column, index) in displayColumns"
        :key="column.id ?? index"
        :name="column.name || 'Unnamed'"
        :icon="isPrimaryColumn(column) ? 'lucide:key-round' : 'lucide:type'"
        :actions="getMobileColumnActions(column, index)"
        :delete-action="{
          label: `Delete column ${column.name || 'Unnamed'}`,
          icon: 'lucide:trash',
          disabled: !!(column.isSystem || column.isPrimary),
          onClick: () => removeColumn(index),
        }"
        @edit="editColumn(column, index)"
      >
        <span class="flex flex-wrap items-center gap-x-2 gap-y-1">
          <UBadge v-if="column.type" size="xs" color="neutral" variant="soft" :label="column.type" />
          <UBadge v-if="isPrimaryColumn(column)" size="xs" color="neutral" variant="soft" label="Primary key" />
          <UBadge v-else-if="!column.isPublished" size="xs" color="warning" variant="soft" label="Unpublished" />
          <span v-if="column.isNullable">nullable</span>
        </span>
        <span v-if="getPermCount(column) || getRuleCount(column)" class="flex flex-wrap gap-x-3 gap-y-1">
          <span v-if="getPermCount(column)">{{ getPermCount(column) }} permissions</span>
          <span v-if="getRuleCount(column)">{{ getRuleCount(column) }} rules</span>
        </span>
      </TableSchemaFieldItem>
    </div>
    <template v-if="isDesktop">
      <div
        v-for="(column, index) in displayColumns"
        :key="column.id ?? index"
        class="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 rounded-[var(--radius-control)] border border-[var(--control-border)] bg-[var(--control-bg)] shadow-theme-xs transition cursor-pointer"
        @click="editColumn(column, index)"
        tabindex="0"
        role="button"
        :aria-label="`Edit column ${column.name || 'Unnamed'}`"
        @keydown.enter.prevent="editColumn(column, index)"
        @keydown.space.prevent="editColumn(column, index)"
      >
        <div class="flex items-center gap-2 min-w-0 flex-1 order-1">
          <UIcon name="lucide:type" class="w-4 h-4 text-muted-foreground shrink-0" />
          <span class="text-sm font-medium truncate flex-1 min-w-0" :title="column.name || 'Unnamed'">
            {{ column.name || "Unnamed" }}
          </span>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 basis-full lg:basis-auto order-3 lg:order-2 [&>*]:whitespace-nowrap">
          <UBadge size="xs" color="info" v-if="column.type">
            {{ column.type }}
          </UBadge>
          <UBadge size="xs" color="info" v-if="column.isNullable"
            >nullable</UBadge
          >
        </div>

        <div class="flex items-center gap-1 shrink-0 order-2 lg:order-3">
          <UTooltip
            v-if="!isPrimaryColumn(column)"
            :text="column.isPublished ? 'Published' : 'Unpublished'"
            :delay-duration="0"
            :disabled="tooltipsDisabled"
          >
            <UButton
              :icon="column.isPublished ? 'lucide:eye' : 'lucide:eye-off'"
              :aria-label="column.isPublished ? 'Unpublish column' : 'Publish column'"
              :color="column.isPublished ? 'success' : 'neutral'"
              variant="ghost"
              size="xs"
              class="pointer-coarse:min-h-[44px] pointer-coarse:min-w-[44px] cursor-pointer"
              @click.stop="toggleColumnPublished(column)"
            />
          </UTooltip>
          <UTooltip
            v-if="!isPrimaryColumn(column)"
            :text="`Field permissions (${getPermCount(column)})`"
            :delay-duration="0"
            :disabled="tooltipsDisabled"
          >
            <UChip
              :text="String(getPermCount(column))"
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
                @click.stop="handleShieldClick(column, index)"
              />
            </UChip>
          </UTooltip>
          <UTooltip
            v-if="!isPrimaryColumn(column)"
            :text="`Validation rules (${getRuleCount(column)})`"
            :delay-duration="0"
            :disabled="tooltipsDisabled"
          >
            <UChip
              :text="String(getRuleCount(column))"
              size="md"
              color="info"
              :show="true"
            >
              <UButton
                icon="lucide:ruler"
                aria-label="Validation rules"
                color="info"
                variant="ghost"
                size="xs"
                class="pointer-coarse:min-h-[44px] pointer-coarse:min-w-[44px] cursor-pointer"
                @click.stop="handleRuleClick(column, index)"
              />
            </UChip>
          </UTooltip>
          <UButton
            icon="lucide:trash"
            aria-label="Delete column"
            color="error"
            variant="ghost"
            size="xs"
            :disabled="column.isSystem || column.isPrimary"
            class="pointer-coarse:min-h-[44px] pointer-coarse:min-w-[44px] cursor-not-allowed enabled:cursor-pointer"
            @click.stop="removeColumn(index)"
          />
        </div>
      </div>
    </template>

    <div v-if="isDesktop" class="flex justify-end pt-2">
      <UButton
        icon="lucide:plus"
        label="Add Column"
        :loading-auto="true"
        @click="addNewColumn()"
        size="md"
      />
    </div>
  </div>

  <FieldPermissionManageModal
    v-model:open="showPermModal"
    v-model:permissions="activePerms"
    target-type="column"
    :target-name="permModalTarget.name"
    :baseline="permModalTarget.baseline"
  />

  <ColumnRuleManageModal
    v-model:open="showRuleModal"
    v-model:rules="activeRules"
    :column-name="ruleModalTarget.name"
    :column-type="ruleModalTarget.type"
  />

  <CommonDrawer
    :handle="false"
    v-model="isEditing"
    direction="right"
    :footer-hint="editingIndex !== null ? 'Ready to update column?' : 'Ready to create new column?'"
    :primary-action="{
      label: editingIndex !== null ? 'Update Column' : 'Create Column',
      icon: 'lucide:check',
      onClick: saveColumn,
    }"
    @update:model-value="(open) => { if (!open) handleDrawerClose() }"
  >
    <template #header>
      <div class="flex items-start justify-between gap-3 w-full">
        <div :class="(isMobile || isTablet) ? 'flex items-center gap-2 min-w-0 flex-1' : 'flex items-center gap-3 min-w-0 flex-1'">
        <div
          :class="(isMobile || isTablet) ? 'accent-tile accent-tile-primary flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg shadow-theme-xs' : 'accent-tile accent-tile-primary flex h-10 w-10 items-center justify-center rounded-xl shadow-theme-xs'"
        >
          <UIcon name="lucide:columns" :class="(isMobile || isTablet) ? 'text-xs text-current' : 'text-sm text-current'" />
        </div>
        <div class="min-w-0 flex-1">
          <h2 :class="(isMobile || isTablet) ? 'text-base font-semibold text-[var(--text-primary)] truncate' : 'text-xl font-semibold text-[var(--text-primary)]'">
            {{ editingIndex !== null ? "Edit Column" : "New Column" }}
          </h2>
          <p :class="(isMobile || isTablet) ? 'text-xs text-muted-foreground truncate' : 'text-sm text-muted-foreground'">
            {{ currentColumn?.name || "Configure column properties" }}
          </p>
        </div>
      </div>
      </div>
    </template>

      <template #body>
        <div :class="(isMobile || isTablet) ? 'space-y-3' : 'space-y-6'" v-if="currentColumn">
          
          <div
            class="space-y-5"
          >
            <div :class="(isMobile || isTablet) ? 'flex items-center gap-1.5 mb-3' : 'flex items-center gap-2 mb-4'">
              <UIcon name="lucide:edit-3" class="text-info" :size="(isMobile || isTablet) ? '16' : '18'" />
              <h3 :class="(isMobile || isTablet) ? 'text-sm font-semibold text-[var(--text-primary)]' : 'text-lg font-semibold text-[var(--text-primary)]'">
                Column Properties
              </h3>
            </div>
            <FormEditorLazy
              ref="formEditorRef"
              v-model="currentColumn"
              tableName="enfyra_column"
              v-model:errors="errors"
              @has-changed="(hasChanged) => hasFormChanges = hasChanged"
              unique-check-mode="local"
              :unique-local-records="localColumnsWithKeys"
              :unique-local-self-key="localSelfKey"
              v-bind="isPrimaryColumn(currentColumn) ? { includes: ['name', 'type'] } : {}"
              :excluded="[
                'isSystem',
                'id',
                'createdAt',
                'updatedAt',
                'isPublished',
                'isPrimary',
                'table',
                'metadata',
                'fieldPermissions',
                'rules',
              ]"
              :field-map="typeMap"
            />
            <div v-if="!isPrimaryColumn(currentColumn)" class="mt-6 space-y-3">
              <h3 class="text-sm font-semibold text-highlighted">Table cell display</h3>
              <p class="text-xs text-muted">These controls update this column's metadata when you save the collection. Only a single safe return expression is supported; record values stay unchanged.</p>
              <UFormField label="Maximum characters" description="Long cell text is shortened in the table. Default: 80 characters." class="max-w-52">
                <UInputNumber v-model="tableCellMaxCharacters" :min="1" :max="4096" class="w-full" />
              </UFormField>
              <label class="block text-sm font-medium text-highlighted">Formatter function (optional)</label>
              <UCollapsible v-model:open="formatterExampleOpen" class="rounded-lg border border-default">
                <UButton
                  type="button"
                  label="View formatter example"
                  icon="lucide:code-2"
                  :trailing-icon="formatterExampleOpen ? 'lucide:chevron-up' : 'lucide:chevron-down'"
                  color="neutral"
                  variant="ghost"
                  size="sm"
                  class="w-full justify-start"
                />
                <template #content>
                  <pre class="overflow-x-auto border-t border-default bg-elevated/30 p-3 text-xs leading-5 text-highlighted"><code>{{ TABLE_CELL_FORMATTER_EXAMPLE }}</code></pre>
                </template>
              </UCollapsible>
              <FormCodeEditorLazy v-model="tableCellFormatter" language="javascript" height="220px" :test-run="false" />
              <p v-if="errors.tableCellFormatter" class="text-xs text-error">{{ errors.tableCellFormatter }}</p>
            </div>
            <div v-if="currentColumn?.type === 'richtext'" class="mt-6 space-y-3 border-t border-default pt-5">
              <h3 class="text-sm font-semibold text-highlighted">Rich text editor</h3>
              <p class="text-xs text-muted">Choose editor features for this field. These settings are saved in column metadata; custom formats and buttons remain unchanged.</p>
              <UFormField label="Enabled plugins" description="Select the optional editor features available for this field.">
                <div class="flex flex-wrap gap-3">
                  <label v-for="plugin in richTextPluginOptions" :key="plugin.value" class="inline-flex items-center gap-2 text-sm text-default">
                    <UCheckbox
                      :model-value="richTextPlugins.includes(plugin.value)"
                      @update:model-value="checked => setRichTextPlugin(plugin.value, Boolean(checked))"
                    />
                    {{ plugin.label }}
                  </label>
                </div>
              </UFormField>
              <UButton
                v-if="!richTextPluginsAreDefault"
                type="button"
                label="Use default plugins"
                color="neutral"
                variant="link"
                size="xs"
                class="!p-0"
                @click="useDefaultRichTextPlugins"
              />
              <UFormField label="Toolbar layout" description="Separate buttons with spaces; use | between groups. Example: undo redo | bold italic | link image table">
                <UInput v-model="richTextToolbar" placeholder="Use default toolbar" class="w-full" />
              </UFormField>
            </div>
          </div>
        </div>
      </template>

  </CommonDrawer>

</template>

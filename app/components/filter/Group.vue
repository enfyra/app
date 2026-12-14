<script setup lang="ts">
import { getDefaultFilterValue } from '~/utils/common/filter/filter-helpers';

const props = withDefaults(defineProps<{
  group: FilterGroup;
  schemas: Record<string, any>;
  tableName: string;
  rootTableName?: string;
  readonly?: boolean;
  depth?: number;
  allowedFields?: string[];
}>(), {
  depth: 0,
});
useSchema(toRef(props, "tableName"));
const emit = defineEmits<{
  "update:group": [group: FilterGroup];
  remove: [];
}>();

const dndRafId = ref<number | null>(null);
const endZoneEl = ref<HTMLElement | null>(null);

const {
  startDrag,
  setDropTarget,
  setEndZoneDropTarget,
  clearDropTarget,
  canDrop,
  executeDrop,
  endDrag,
  isDragging,
  isDraggingItem,
  getDropIndicator,
  isEndZoneActive,
  wasGroupModified,
  clearGroupModified,
  modificationVersion,
} = useFilterDragDrop();

watch(
  modificationVersion,
  () => {
    if (wasGroupModified(props.group.id)) {
      clearGroupModified(props.group.id);
      emit("update:group", { ...props.group });
    }
  }
);

function updateGroup() {
  emit("update:group", { ...props.group });
}

function addCondition() {
  const allOptions = getCombinedOptionsForContext(
    props.tableName,
    props.schemas
  );
  const availableOptions = props.allowedFields?.length
    ? allOptions.filter((option) => props.allowedFields!.includes(option.value))
    : allOptions;
  const firstField = availableOptions.find(
    (opt) => opt.fieldCategory === "column"
  );

  const type = firstField?.fieldType
    ? mapDbTypeToFilterType(firstField.fieldType)
    : "string";
  const newCondition: FilterCondition = {
    id: generateFilterId(),
    field: firstField?.value || "",
    operator: "_eq",
    value: getDefaultFilterValue(type, "_eq"),
    type,
  };
  props.group.conditions.push(newCondition);
  updateGroup();
}

function addGroup() {
  const newGroup: FilterGroup = {
    id: generateFilterId(),
    operator: "and",
    conditions: [],
  };
  props.group.conditions.push(newGroup);
  updateGroup();
}

function removeItem(index: number) {
  props.group.conditions.splice(index, 1);
  updateGroup();
}

function onConditionUpdate(condition: FilterCondition, index: number) {
  props.group.conditions[index] = condition;
  updateGroup();
}

function onConvertToGroup(newGroup: FilterGroup, index: number) {
  props.group.conditions[index] = newGroup;
  updateGroup();
}

function onNestedGroupUpdate(group: FilterGroup, index: number) {
  const actualIndex = props.group.conditions.findIndex(c => c.id === group.id);
  const idx = actualIndex >= 0 ? actualIndex : index;
  props.group.conditions[idx] = group;
  updateGroup();
}

function isCondition(
  item: FilterCondition | FilterGroup
): item is FilterCondition {
  return "field" in item;
}

function onDragStart(index: number, event: DragEvent) {
  if (props.readonly) return;

  event.stopPropagation();

  if (dndRafId.value !== null && typeof cancelAnimationFrame !== 'undefined') {
    cancelAnimationFrame(dndRafId.value);
  }
  dndRafId.value = typeof requestAnimationFrame !== 'undefined'
    ? requestAnimationFrame(() => {
        dndRafId.value = null;
        startDrag(props.group, index);
      })
    : null;

  const item = props.group.conditions[index];
  if (item && event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(index));
  }
}

function onItemDragOver(index: number, event: DragEvent) {
  if (props.readonly || !isDragging()) return;

  event.preventDefault();
  event.stopPropagation();

  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'move';
  }

  const isLast = index === props.group.conditions.length - 1;
  if (isLast) {
    const target = event.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    if (event.clientY >= rect.bottom - 10) {
      setEndZoneDropTarget(props.group);
      return;
    }
  }

  const position = index === 0 ? (() => {
    const target = event.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    const midY = rect.top + rect.height / 2;
    return event.clientY < midY ? 'before' : 'after';
  })() : 'after';
  if (!canDrop(props.group, index)) {
    clearDropTarget();
    return;
  }
  setDropTarget(props.group, index, position);
}

function onItemDragLeave(event: DragEvent) {
  event.stopPropagation();
  const current = event.currentTarget as HTMLElement | null;
  const related = (event as any).relatedTarget as Node | null;
  if (current && related && current.contains(related)) {
    return;
  }
  if (related && endZoneEl.value && endZoneEl.value.contains(related)) {
    return;
  }
  if (!related) {
    return;
  }
  clearDropTarget();
}

function onItemDrop(index: number, event: DragEvent) {
  if (props.readonly) return;

  event.preventDefault();
  event.stopPropagation();

  const isLast = index === props.group.conditions.length - 1;
  if (isLast) {
    const target = event.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    if (event.clientY >= rect.bottom - 10) {
      setEndZoneDropTarget(props.group);
      const result = executeDrop(props.group);
      if (result.success) {
        if (result.sourceGroupId === props.group.id || result.targetGroupId === props.group.id) {
          updateGroup();
        }
      } else {
        endDrag();
      }
      return;
    }
  }

  const position = index === 0 ? (() => {
    const target = event.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    const midY = rect.top + rect.height / 2;
    return event.clientY < midY ? 'before' : 'after';
  })() : 'after';
  if (!canDrop(props.group, index)) {
    clearDropTarget();
    endDrag();
    return;
  }
  setDropTarget(props.group, index, position);

  const result = executeDrop(props.group);

  if (result.success) {
    if (result.sourceGroupId === props.group.id || result.targetGroupId === props.group.id) {
      updateGroup();
    }
  } else {
    endDrag();
  }
}

function onDragEnd() {
  if (dndRafId.value !== null && typeof cancelAnimationFrame !== 'undefined') {
    cancelAnimationFrame(dndRafId.value);
    dndRafId.value = null;
  }
  endDrag();
}

function getDropClass(index: number): string {
  const indicator = getDropIndicator(props.group, index);
  if (!indicator) return '';

  if (indicator === 'before') return 'drop-indicator drop-indicator--before';
  return 'drop-indicator drop-indicator--after';
}

function isItemDragging(index: number): boolean {
  return isDraggingItem(props.group, index);
}

function onEndZoneDragOver(event: DragEvent) {
  if (props.readonly || !isDragging()) return;

  event.preventDefault();
  event.stopPropagation();

  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'move';
  }

  if (!isGroupEndZoneActive()) setEndZoneDropTarget(props.group);
}

function onEndZoneDrop(event: DragEvent) {
  if (props.readonly) return;

  event.preventDefault();
  event.stopPropagation();

  setEndZoneDropTarget(props.group);
  const result = executeDrop(props.group);

  if (result.success) {
    if (result.sourceGroupId === props.group.id || result.targetGroupId === props.group.id) {
      updateGroup();
    }
  } else {
    endDrag();
  }
}

function isGroupEndZoneActive(): boolean {
  return isEndZoneActive(props.group);
}

const { isMobile, isTablet } = useScreen();

const groupRailClass = computed(() => {
  if (isMobile.value || isTablet.value || props.depth >= 2) {
    return "space-y-2 border-l-2 border-[var(--border-default)] pl-2 min-w-0";
  }

  return "space-y-2 border-l-2 border-[var(--border-default)] pl-4 min-w-0";
});

const nestedGroupClass = computed(() => [
  "min-w-0 rounded-lg border border-[var(--border-default)]",
  isMobile.value || isTablet.value || props.depth >= 1 ? "p-2" : "p-3",
]);
</script>

<template>
  <div class="min-w-0 space-y-4">

    <div class="flex items-center gap-2" v-if="group.conditions.length > 1">
      <USelect
        v-if="!readonly"
        v-model="group.operator"
        :items="[
          { label: 'AND', value: 'and' },
          { label: 'OR', value: 'or' },
        ]"
        @update:model-value="updateGroup"
        size="xs"
        class="w-20"
      />
      <span v-else class="text-xs px-2 py-1 bg-[var(--surface-muted)] rounded">
        {{ group.operator.toUpperCase() }}
      </span>
    </div>

    <div :class="groupRailClass">
      <template v-for="(item, index) in group.conditions" :key="item.id">
        <div
          :class="[
            'relative min-w-0',
            isDragging() ? 'transition-none' : 'transition-colors duration-[var(--duration-fast)]',
            getDropClass(index),
            isItemDragging(index) ? 'opacity-50 scale-[0.98]' : '',
          ]"
          @dragover="(e) => onItemDragOver(index, e)"
          @dragleave="onItemDragLeave"
          @drop="(e) => onItemDrop(index, e)"
        >
          <div class="flex min-w-0 items-start gap-1">
            <div
              v-if="!readonly"
              :draggable="true"
              class="flex-shrink-0 pt-2 text-[var(--text-quaternary)] hover:text-[var(--text-secondary)] cursor-grab active:cursor-grabbing"
              @dragstart="(e) => onDragStart(index, e)"
              @dragend="onDragEnd"
            >
              <UIcon name="lucide:grip-vertical" class="w-4 h-4" />
            </div>

            <div class="flex-1 min-w-0">
              <FilterCondition
                v-if="isCondition(item)"
                :condition="item"
                :parent-group="group"
                :condition-index="index"
                :schemas="schemas"
                :table-name="tableName"
                :readonly="!!readonly"
                v-bind="allowedFields === undefined ? {} : { allowedFields }"
                @update:condition="(condition) => onConditionUpdate(condition, index)"
                @convert-to-group="(newGroup, idx) => onConvertToGroup(newGroup, idx)"
                @remove="removeItem"
              />

              <div v-else :class="nestedGroupClass">

                <div
                  v-if="item.relationContext"
                  class="mb-3 min-w-0 p-2 bg-[var(--state-info-soft-bg)] rounded text-sm text-[var(--state-info-soft-text)] [overflow-wrap:anywhere]"
                >
                  <span class="font-medium">Filtering in relation:</span>
                  {{ item.relationContext }}
                  <span class="text-[var(--text-tertiary)]"
                    >({{
                      getTargetTableNameForGroup(
                        item,
                        schemas,
                        rootTableName || tableName
                      )
                    }})</span
                  >
                </div>

                <FilterGroup
                  :group="item"
                  :schemas="schemas"
                  :table-name="
                    getTargetTableNameForGroup(
                      item,
                      schemas,
                      rootTableName || tableName
                    )
                  "
                  :root-table-name="rootTableName || tableName"
                  :readonly="!!readonly"
                  :depth="depth + 1"
                  v-bind="!item.relationContext && allowedFields !== undefined ? { allowedFields } : {}"
                  @update:group="(g) => onNestedGroupUpdate(g, index)"
                  @remove="() => removeItem(index)"
                />

                <UButton
                  v-if="!readonly"
                  @click="removeItem(index)"
                  icon="lucide:x"
                  size="xs"
                  color="error"
                  variant="ghost"
                  class="mt-2"
                >
                  Remove Group
                </UButton>
              </div>
            </div>
          </div>
        </div>
      </template>

      <div
        v-if="!readonly && isDragging()"
        ref="endZoneEl"
        :class="[
          'h-10 rounded-lg border-2 border-dashed transition-colors duration-[var(--duration-fast)]',
          'mt-2 mb-2',
          isGroupEndZoneActive()
            ? 'border-[var(--md-primary)] bg-[var(--state-primary-soft-bg)]'
            : 'border-[var(--border-strong)]'
        ]"
        @dragover="onEndZoneDragOver"
        @drop="onEndZoneDrop"
      >
        <div class="flex items-center justify-center h-10 text-xs text-[var(--text-quaternary)] select-none">
          <UIcon name="lucide:plus" class="w-4 h-4 mr-1" />
          Drop here
        </div>
      </div>

      <div v-if="!readonly" class="flex gap-2">
        <UButton
          @click="addCondition"
          icon="lucide:plus"
          size="xs"
          variant="soft"
        >
          Add Filter
        </UButton>
        <UButton
          @click="addGroup"
          icon="lucide:layers"
          size="xs"
          variant="soft"
        >
          Add Group
        </UButton>
      </div>
    </div>
  </div>
</template>

<style scoped>
.drop-indicator::before {
  content: '';
  position: absolute;
  left: 10px;
  right: 10px;
  height: 10px;
  border-radius: 9999px;
  background: linear-gradient(90deg, color-mix(in srgb, var(--brand-500) 0%, transparent) 0%, color-mix(in srgb, var(--brand-500) 98%, transparent) 18%, color-mix(in srgb, var(--brand-500) 98%, transparent) 82%, color-mix(in srgb, var(--brand-500) 0%, transparent) 100%);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--brand-400) 40%, transparent), 0 14px 28px color-mix(in srgb, var(--brand-500) 24%, transparent);
  pointer-events: none;
}

.drop-indicator::after {
  content: '';
  position: absolute;
  width: 10px;
  height: 10px;
  border-radius: 9999px;
  background: color-mix(in srgb, var(--brand-500) 95%, transparent);
  box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.7), 0 10px 22px color-mix(in srgb, var(--brand-500) 22%, transparent);
  pointer-events: none;
}

.drop-indicator--before::before {
  top: 6px;
}

.drop-indicator--after::before {
  bottom: 6px;
}

.drop-indicator--before::after {
  left: 6px;
  top: 6px;
}

.drop-indicator--after::after {
  left: 6px;
  bottom: 6px;
}

.drop-indicator {
  transition: padding var(--duration-fast) var(--ease-standard);
  padding-top: 22px;
  padding-bottom: 22px;
}
</style>

<script setup lang="ts">
import type { FormApiListResponse, FormCollectionRecord } from '~/types/form-api';
import { getRedundantIndexes } from '~/utils/schema/constraints';
const { register: registerHeaderActions } = useHeaderActionRegistry();

const {
  tables: tableCatalog,
  loading: tableCatalogLoading,
  loadTableCatalog,
} = useTableCatalog();
const { confirm } = useConfirm();
const notify = useNotify();
const { getId } = useDatabase();
const errors = ref<Record<string, string>>({});
const table = reactive<any>({
  name: "",
  description: "",
  isSingleRecord: false,
  graphqlEnabled: false,
  validateBody: true,
  columns: [],
  relations: [],
  uniques: [],
  indexes: [],
});
const initialTableSnapshot = JSON.stringify(table);
const hasFormChanges = computed(() => JSON.stringify(table) !== initialTableSnapshot);
const { allowNextNavigation } = useUnsavedChangesGuard(() => hasFormChanges.value);

const constraintFieldNames = computed<string[]>(() => {
  const fkSet = new Set<string>(
    (table.relations || [])
      .map((r: any) => r?.foreignKeyColumn)
      .filter(Boolean)
  );
  const cols = (table.columns || [])
    .map((c: any) => c?.name)
    .filter((n: string) => n && !fkSet.has(n));
  const rels = (table.relations || [])
    .map((r: any) => r?.propertyName)
    .filter(Boolean);
  return [...cols, ...rels];
});

const nameError = ref<string | null>(null);

watch(
  () => table.name,
  (newVal) => {
    
    const name = newVal.trim();
    if (name === "") nameError.value = "Table name is required";
    else if (!TABLE_NAME_FIELD_REGEX.test(name))
      nameError.value =
        "Use letters (a-z, A-Z), numbers and underscore. Must start with a letter.";
    else if (name === "table") nameError.value = "Table name cannot be `table`";
    else if (tableCatalog.value.some((item) => item.name === name)) nameError.value = "Table name already exists";
    else nameError.value = "";
  }
);

function validateColumn(col: any) {
  if (!col.name?.trim()) {
    errors.value["name"] = "Column name is required";
  } else if (col.name.trim() === '_id') {
    delete errors.value["name"];
  } else if (!TABLE_NAME_FIELD_REGEX.test(col.name.trim())) {
    errors.value["name"] = "Invalid name";
  } else {
    delete errors.value["name"];
  }

  if (!col.type?.trim()) {
    errors.value["type"] = "Must select data type";
  } else {
    delete errors.value["type"];
  }
}

function validateRelation(rel: any) {
  if (!rel.propertyName?.trim()) {
    errors.value.propertyName = "Relation name is required";
    return false;
  } else if (!TABLE_NAME_FIELD_REGEX.test(rel.propertyName.trim())) {
    errors.value.propertyName = "Invalid name";
    return false;
  }

  if (!rel.type?.trim()) {
    errors.value.type = "Must select relation type";
    return false;
  }

  if (!rel.targetTable) {
    errors.value.targetTable = "Must select target table";
    return false;
  }

  delete errors.value.propertyName;
  delete errors.value.type;
  delete errors.value.targetTable;
  return true;
}

function validateAll() {
  errors.value = {};

  const name = table.name.trim();
  if (name === "") {
    errors.value["name"] = "Table name is required";
  } else if (!TABLE_NAME_FIELD_REGEX.test(name)) {
    errors.value["name"] = "Use letters (a-z, A-Z), numbers and underscore. Must start with a letter.";
  } else if (name === "table") {
    errors.value["name"] = "Table name cannot be `table`";
  } else if (tableCatalog.value.some((item) => item.name === name)) {
    errors.value["name"] = "Table name already exists";
    nameError.value = "Table name already exists";
    notify.error("Validation Error", `Table "${name}" already exists`);
  }

  const redundantIndexes = getRedundantIndexes(table);
  if (redundantIndexes.length > 0) {
    const redundantMsg = `Redundant index(es) already covered by unique constraint: ${redundantIndexes.map((g) => g.join(", ")).join("; ")}`;
    errors.value["indexes"] = redundantMsg;
    notify.error("Validation Error", redundantMsg);
  }

  const { isMongoDB } = useDatabase();
  if (!isMongoDB.value && table.columns.length === 0 && table.relations.length === 0) {
    errors.value["fields"] = "At least one column or relation is required";
    notify.error("Validation Error", "Please add at least one column or relation to the table");
  }

  const allFieldNames = [
    ...table.columns.map((c: any) => (c?.name ?? '').trim()).filter(Boolean),
    ...table.relations.map((r: any) => (r?.propertyName ?? '').trim()).filter(Boolean),
  ];
  const dupNames = allFieldNames.filter((n: string, i: number) => allFieldNames.indexOf(n) !== i);
  if (dupNames.length > 0) {
    const duplicateMessage = `Duplicate field name(s): ${Array.from(new Set(dupNames)).join(", ")}`;
    errors.value["fields"] = duplicateMessage;
    notify.error("Validation Error", duplicateMessage);
  }

  for (const col of table.columns) {
    validateColumn(col); 
  }

  for (const rel of table.relations) {
    validateRelation(rel);
  }

  return Object.keys(errors.value).length === 0;
}

function getCleanTablePayload() {
  const clone = JSON.parse(JSON.stringify(table));
  if (!clone.uniques?.length) delete clone.uniques;
  if (!clone.indexes?.length) delete clone.indexes;
  return clone;
}

const {
  data: createData,
  pending: createLoading,
  execute: createTable,
  error: createError,
} = useApi<FormApiListResponse<FormCollectionRecord>>("/enfyra_table", {
  method: "post",
  errorContext: "Create Table",
});

registerHeaderActions([
  {
    id: "create-table",
    label: "Create New Table",
    icon: "lucide:plus",
    variant: "solid",
    color: "primary",
    size: "md",
    loading: computed(() => createLoading.value),
    submit: save,
    disabled: computed(() => createLoading.value || tableCatalogLoading.value),
    permission: {
      and: [
        {
          route: "/enfyra_table",
          methods: ["POST"],
        },
      ],
    },
  },
]);

async function save() {
  if (!validateAll()) return;

  const ok = await confirm({
    title: "Create Table",
    content: `Are you sure you want to create table "${table.name.trim()}"?`,
    confirmText: "Create",
    cancelText: "Cancel",
  });
  if (!ok) {
    return;
  }

  const payload = getCleanTablePayload();
  await createTable({ body: payload });

  if (createError.value) return;

  notify.success("Success", "New table created!");
  allowNextNavigation();

  const newTableName = createData.value?.data?.[0]?.name;
  if (newTableName) {
    await navigateTo(`/collections/${newTableName}`, { replace: true });
  } else {
    await navigateTo("/collections", { replace: true });
  }
}

onMounted(() => {
  void loadTableCatalog();
});
</script>

<template>
  <div class="relative">
    <div class="eapp-page-constrained">
      <CommonPanel :sections="[{ value: 'table' }]">
        <template #table-header><CommonFormHeader title="Create New Table" /></template>
        <template #table>
      <CommonFormCard>
        <TableForm v-model="table" :new="true">
          <template #tableName>
            <div class="mb-6">
              <UFormField
                v-bind="nameError ? { error: nameError } : {}"
                label="Table Name"
              >
                <UInput
                  v-model="table.name"
                  placeholder="Enter table name"
                  class="w-full"
                  size="lg"
                />
              </UFormField>
            </div>
          </template>
          <div class="space-y-6">
            <UAlert
              v-if="errors.fields"
              color="error"
              variant="soft"
              icon="lucide:triangle-alert"
              :description="errors.fields"
            />
            <TableConstraints
              v-model="table"
              :column-names="constraintFieldNames"
            />
            <TableColumns
              v-model="table.columns"
              :reserved-names="table.relations.map((r: any) => r.propertyName)"
            />
            <TableRelations
              v-model="table.relations"
              :reserved-names="table.columns.map((c: any) => c.name)"
              :table-options="
                tableCatalog.map((item) => ({
                  label: item.name,
                  value: getId(item)
                }))
              "
            />
          </div>
        </TableForm>
      </CommonFormCard>
        </template>
      </CommonPanel>
    </div>
  </div>
</template>

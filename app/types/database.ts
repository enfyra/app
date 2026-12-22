import type { Ref } from 'vue';
import type { ColumnTableCellMetadata } from './table-cell-formatter';

export const columnTypes = [
  { label: "UUID", value: "uuid", icon: "ph:key" },
  { label: "Integer", value: "int", icon: "tabler:123" },
  { label: "BigInt", value: "bigint", icon: "tabler:123" },
  { label: "Float", value: "float", icon: "mdi:decimal" },
  { label: "Decimal", value: "decimal", icon: "mdi:decimal" },
  { label: "Varchar", value: "varchar", icon: "mdi:format-text" },
  { label: "Boolean", value: "boolean", icon: "mdi:toggle-switch" },
  { label: "Date", value: "date", icon: "mdi:calendar" },
  { label: "Date Time", value: "datetime", icon: "mdi:calendar-clock" },
  { label: "Text", value: "text", icon: "mdi:file-document-outline" },
  { label: "Long Text", value: "longtext", icon: "mdi:file-document-multiple-outline" },
  { label: "Rich Text", value: "richtext", icon: "mdi:format-text" },
  { label: "Code", value: "code", icon: "mdi:code-braces-box" },
  { label: "JSON", value: "simple-json", icon: "mdi:code-json" },
  {
    label: "Array Select",
    value: "array-select",
    icon: "mdi:format-list-bulleted",
  },
  { label: "Enum", value: "enum", icon: "lucide:type" },
];

export const mongoColumnTypes = [
  { label: "ObjectId", value: "objectId", icon: "ph:key" },
  { label: "UUID", value: "uuid", icon: "ph:key" },
  { label: "String", value: "string", icon: "mdi:format-text" },
  { label: "Integer", value: "int", icon: "tabler:123" },
  { label: "Long", value: "long", icon: "tabler:123" },
  { label: "Double", value: "double", icon: "mdi:decimal" },
  { label: "Boolean", value: "bool", icon: "mdi:toggle-switch" },
  { label: "Date", value: "date", icon: "mdi:calendar" },
  { label: "Date Time", value: "datetime", icon: "mdi:calendar-clock" },
  { label: "Object", value: "object", icon: "mdi:code-json" },
  { label: "Array", value: "array", icon: "mdi:format-list-bulleted" },
  { label: "JSON (any)", value: "json", icon: "mdi:code-json" },
  { label: "Rich Text", value: "richtext", icon: "mdi:format-text" },
  { label: "Code", value: "code", icon: "mdi:code-braces-box" },
  { label: "Array Select", value: "array-select", icon: "mdi:format-list-bulleted" },
  { label: "Enum", value: "enum", icon: "lucide:type" },
];

export const relationTypes = [
  {
    label: "One to One",
    value: "one-to-one",
    icon: "ph:link-simple-horizontal",
  },
  { label: "One to Many", value: "one-to-many", icon: "mdi:source-branch" },
  { label: "Many to One", value: "many-to-one", icon: "mdi:source-merge" },
  { label: "Many to Many", value: "many-to-many", icon: "mdi:share-variant" },
];

export type ColumnType = 
  | 'uuid'
  | 'ObjectId'
  | 'objectId'
  | 'string'
  | 'varchar'
  | 'text'
  | 'longtext'
  | 'int'
  | 'long'
  | 'float'
  | 'double'
  | 'decimal'
  | 'bigint'
  | 'boolean'
  | 'bool'
  | 'date'
  | 'datetime'
  | 'enum'
  | 'array'
  | 'object'
  | 'json'
  | 'array-select'
  | 'simple-json'
  | 'richtext'
  | 'code'
  | 'number'
  | 'timestamp';

export type RelationType = 
  | 'one-to-one' 
  | 'one-to-many' 
  | 'many-to-one' 
  | 'many-to-many';

export interface TableColumnResponse {
  id?: number;
  name: string;
  type: ColumnType;
  defaultValue?: any;
  description?: string | null;
  isGenerated?: boolean;
  isHidden?: boolean;
  isNullable?: boolean;
  isPrimary?: boolean;
  isSystem?: boolean;
  isUpdatable?: boolean;
  isVirtual?: boolean;
  options?: any;
  placeholder?: string | null;
  table?: {
    id: number;
  };
  createdAt?: string;
  updatedAt?: string;
}

export interface TableRelationResponse {
  id: number;
  propertyName: string;
  inversePropertyName?: string | null;
  type: RelationType;
  description?: string | null;
  isNullable?: boolean;
  isSystem?: boolean;
  sourceTable: {
    id: number;
  };
  targetTable: {
    id: number;
  };
  foreignKeyColumn?: string | null;
  referencedColumn?: string | null;
  constraintName?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface TableApiResponse {
  id: number;
  name: string;
  alias?: string | null;
  description?: string | null;
  icon?: string | null;
  isSystem?: boolean;
  indexes?: any[] | null;
  uniques?: any[][] | null;
  columns?: TableColumnResponse[];
  relations?: TableRelationResponse[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiTableListResponse {
  data: TableApiResponse[];
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
  };
}

interface TableDefinitionFieldMetadata {
  name?: string;
  label?: string;
  id?: number;
  defaultValue?: any;
  description?: string | null;
  isGenerated?: boolean;
  isHidden?: boolean;
  isNullable?: boolean;
  isPrimary?: boolean;
  isSystem?: boolean;
  isUpdatable?: boolean;
  isVirtual?: boolean;
  options?: any;
  placeholder?: string | null;
  table?: {
    id: number;
  };
  propertyName?: string;
  inversePropertyName?: string | null;
  relationType?: RelationType;
  foreignKeyColumn?: string | null;
  referencedColumn?: string | null;
  constraintName?: string | null;
  sourceTable?: {
    id: number;
  };
  targetTable?: {
    id: number;
  };
  createdAt?: string;
  updatedAt?: string;
  metadata?: ColumnTableCellMetadata | null;
  metadataAccess?: {
    read?: boolean;
    create?: boolean;
    update?: boolean;
  };
}

export interface TableDefinitionColumn extends TableDefinitionFieldMetadata {
  fieldType: 'column';
  type?: ColumnType;
}

export interface TableDefinitionRelation extends TableDefinitionFieldMetadata {
  fieldType: 'relation';
  type?: RelationType;
}

export type TableDefinitionField = TableDefinitionColumn | TableDefinitionRelation;

export interface TableSchema {
  id: number;
  name: string;
  alias?: string | null;
  description?: string | null;
  isSystem?: boolean;
  indexes?: any[] | null;
  uniques?: any[][] | null;
  definition: TableDefinitionField[];
  createdAt?: string;
  updatedAt?: string;
  [key: string]: any;
}

export type SchemaCollection = Record<string, TableSchema>;

export interface FormValidationResult {
  isValid: boolean;
  errors: Record<string, string>;
}

export interface FormChangesState {
  originalData: Readonly<Ref<Record<string, any>>>;
  update: (newData: Record<string, any>) => void;
  checkChanges: (currentData: Record<string, any>) => boolean;
  discardChanges: (currentData: Record<string, any>) => Record<string, any>;
}

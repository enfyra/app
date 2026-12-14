import type { ContextMenuItem, DropdownMenuItem } from "@nuxt/ui";
import type { Component, ComputedRef, Ref } from "vue";
import type { TableProps } from "@nuxt/ui/components/Table.vue";
import type { PaginationState, RowSelectionState } from "@tanstack/vue-table";
import type { PermissionCondition } from "./permissions";
import type { DataTablePaginationConfig } from "./table-pagination";

export interface UploadModalProps {
  modelValue: boolean;
  title?: string;
  accept?: string | string[];
  multiple?: boolean;
  maxSize?: number;
  dragText?: string;
  acceptText?: string;
  uploadText?: string;
  uploadingText?: string;
  loading?: boolean;
  uploadProgress?: number | null;
  fileProgress?: Record<number, number | null | undefined>;
}

export interface UploadModalEmits {
  "update:modelValue": [value: boolean];
  upload: [files: File | File[]];
  error: [message: string];
}

export interface DataTableProps<TRow extends object = Record<string, unknown>> extends Omit<TableProps<TRow>, 'data' | 'columns'> {
  data: TRow[];
  columns: NonNullable<TableProps<TRow>['columns']>;
  contextMenuItems?: (row: TRow) => ContextMenuItem[];
  rowSelection?: RowSelectionState;
  pagination?: PaginationState;
  showColumnVisibility?: boolean;
  headerName: string;
  headerDescription?: string;
  recordCount?: number;
  paginationConfig?: DataTablePaginationConfig;
  page?: number;
  enableRowSelection?: boolean;
  rowSelectionMode?: "multiple" | "single";
  selectedRowIds?: (string | number)[];
  selectionDisabled?: boolean;
  selectOnRowClick?: boolean;
  reload?: () => unknown | Promise<unknown>;
  reloadLoading?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  searchLabel?: string;
  syncUrlPage?: boolean;
  bordered?: boolean;
}

export interface RouteLoadingProps {
  show?: boolean;
  message?: string;
}

export interface PermissionGateProps {
  methods?: string[];
  routes?: string[];
  mode?: "any" | "all";
  condition?: PermissionCondition;
}

export type HeaderActionVariant = "solid" | "outline" | "ghost" | "soft";

export interface HeaderAction {
  id: string;
  label?: string | ComputedRef<string>;
  ariaLabel?: string;
  icon?: string | ComputedRef<string>;
  variant?: HeaderActionVariant | ComputedRef<HeaderActionVariant>;
  color?:
    | "primary"
    | "secondary"
    | "warning"
    | "success"
    | "info"
    | "error"
    | "neutral"
    | ComputedRef<
        | "primary"
        | "secondary"
        | "warning"
        | "success"
        | "info"
        | "error"
        | "neutral"
      >;
  size?: "sm" | "md" | "lg" | "xl";
  loading?:
    | boolean
    | Ref<boolean>
    | Readonly<Ref<boolean>>
    | ComputedRef<boolean>;
  disabled?:
    | boolean
    | Ref<boolean>
    | Readonly<Ref<boolean>>
    | ComputedRef<boolean>;
  permission?: PermissionCondition;
  onClick?: () => unknown;
  to?: string | Ref<string> | Readonly<Ref<string>> | ComputedRef<string>;
  replace?:
    | boolean
    | Ref<boolean>
    | Readonly<Ref<boolean>>
    | ComputedRef<boolean>;
  submit?: () => unknown;
  showOn?: string[];
  hideOn?: string[];
  class?: string;
  component?: string | Component;
  props?: Record<string, unknown>;
  key?: string;
  side?: "left" | "right";
  mobileDisplay?: "inline" | "menu";
  global?: boolean;
  show?: boolean | Ref<boolean> | Readonly<Ref<boolean>> | ComputedRef<boolean>;
  order?: number;
}

export interface PanelSection {
  value: string;
  label?: string;
  title?: string;
  description?: string;
  icon?: string;
  badge?: string | number | { label?: string | number; color?: string; variant?: string };
  disabled?: boolean;
  actions?: HeaderAction[];
}

export interface DialogFooterAction {
  label: string;
  icon?: string;
  tone?: "neutral" | "primary" | "secondary" | "warning" | "danger";
  variant?: "solid" | "outline" | "ghost" | "soft";
  loading?: boolean | Ref<boolean> | Readonly<Ref<boolean>> | ComputedRef<boolean>;
  disabled?: boolean | Ref<boolean> | Readonly<Ref<boolean>> | ComputedRef<boolean>;
  type?: "button" | "submit";
  form?: string;
  closeOnClick?: boolean;
  onClick?: () => unknown;
}

export interface AccountPanelItem {
  children?: DropdownMenuItem[] | ComputedRef<DropdownMenuItem[]>;
  id: string;
  order?: number;
  label?: string | ComputedRef<string>;
  description?: string | ComputedRef<string>;
  icon?: string | ComputedRef<string>;
  count?: string | number | ComputedRef<string | number | null | undefined>;
  badge?: string | number | ComputedRef<string | number | null | undefined>;
  badgeColor?:
    | "primary"
    | "neutral"
    | "info"
    | "error"
    | "warning"
    | "success"
    | ComputedRef<"primary" | "neutral" | "info" | "error" | "warning" | "success">;
  trailingIcon?: string | ComputedRef<string>;
  component?: string | Component;
  contentComponent?: string | Component;
  contentProps?: Record<string, unknown>;
  contentClass?: string;
  props?: Record<string, unknown>;
  permission?: PermissionCondition;
  disabled?:
    | boolean
    | Ref<boolean>
    | Readonly<Ref<boolean>>
    | ComputedRef<boolean>;
  expanded?:
    | boolean
    | Ref<boolean>
    | Readonly<Ref<boolean>>
    | ComputedRef<boolean>;
  show?: boolean | Ref<boolean> | Readonly<Ref<boolean>> | ComputedRef<boolean>;
  class?: string;
  iconClass?: string;
  labelClass?: string;
  onClick?: () => void;
  onToggle?: () => void;
}

export interface ConfirmOptions {
  title?: string;
  content?: string;
  confirmText?: string;
  cancelText?: string;
  tone?: 'primary' | 'danger' | 'warning';
  variant?: 'default' | 'unsaved';
}

export type UniqueCheckStatus = 'idle' | 'checking' | 'valid' | 'invalid' | 'incomplete';

export interface SettingsCardAction {
  label: string;
  props?: Record<string, any>;
  to?: string;
  onClick?: () => void;
  loading?: boolean;
  disabled?: boolean;
}

export interface SettingsCardHeaderAction {
  component?: string;
  props?: Record<string, any>;
  label?: string;
  onClick?: (e?: Event) => void;
  onUpdate?: (value: any) => void;
}

export type SystemVisibilityMode = "custom" | "system" | "all";

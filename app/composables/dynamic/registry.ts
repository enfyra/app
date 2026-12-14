import { markRaw, ref } from "vue";
import type { PreviewState } from "./types";
import {
  UIcon,
  UButton,
  UCard,
  UBadge,
  UInput,
  UTextarea,
  USelect,
  UCheckbox,
  USwitch,
  UPopover,
  UTooltip,
  UAlert,
  UAvatar,
  UProgress,
  UTable,
  UPagination,
  UBreadcrumb,
  UTabs,
  UAccordion,
  UForm,
  UDrawer,
  UDropdownMenu,
  UContextMenu,
  USkeleton,
  UCollapsible,
  USeparator,
  URadioGroup,
  UCheckboxGroup,
  UInputNumber,
  UInputDate,
  UInputTime,
  UInputTags,
  UFileUpload,
  UColorPicker,
  USlider,
  UStepper,
  UTimeline,
  UMarquee,
  UCommandPalette,
  UCarousel,
  UCalendar,
  UTree,
  UPinInput,
  ULink,
  UContainer,
  UPage,
  UPageHeader,
  UPageHero,
  UPageGrid,
  UPageCard,
  UPageSection,
  UPageBody,
  UPageAside,
  UPageCTA,
  UPageFeature,
  UPageLinks,
  UPageList,
  UPageLogos,
  UPageAnchors,
  UPageColumns,
  UError,
  UEmpty,
  UFooter,
  UFooterColumns,
  UHeader,
  UMain,
  UOverlayProvider,
  UToast,
  UToaster,
  UFormField,
  UFieldGroup,
  UInputMenu,
  USelectMenu,
  ULinkBase,
  UUser,
  UAvatarGroup,
  UChip,
  UKbd,
  CommonLoadingState,
  CommonEmptyState,
  CommonSettingsCard,
  CommonLazyImage,
  CommonModal,
  CommonDrawer,
  CommonResourceListFrame,
  CommonResourceListItem,
  PermissionGate,
  FormEditor,
  FormRichTextEditorLazy,
  CommonUploadModal,
  DynamicWidgetComponent,
  FilterDrawer,
  DataTable,
  CommonPanel,
  NuxtLink,
} from "#components";

export const availableComponents = {
  NuxtLink: markRaw(NuxtLink),
  UIcon: markRaw(UIcon),
  Icon: markRaw(UIcon),
  UButton: markRaw(UButton),
  UCard: markRaw(UCard),
  UBadge: markRaw(UBadge),
  UInput: markRaw(UInput),
  UTextarea: markRaw(UTextarea),
  USelect: markRaw(USelect),
  UCheckbox: markRaw(UCheckbox),
  USwitch: markRaw(USwitch),
  UModal: markRaw(CommonModal),
  UPopover: markRaw(UPopover),
  UTooltip: markRaw(UTooltip),
  UAlert: markRaw(UAlert),
  UAvatar: markRaw(UAvatar),
  UProgress: markRaw(UProgress),
  UTable: markRaw(UTable),
  DataTable: markRaw(DataTable),
  Panel: markRaw(CommonPanel),
  UPagination: markRaw(UPagination),
  UBreadcrumb: markRaw(UBreadcrumb),
  UTabs: markRaw(UTabs),
  UAccordion: markRaw(UAccordion),
  UForm: markRaw(UForm),
  UDrawer: markRaw(UDrawer),
  UDropdownMenu: markRaw(UDropdownMenu),
  UContextMenu: markRaw(UContextMenu),
  USkeleton: markRaw(USkeleton),
  UCollapsible: markRaw(UCollapsible),
  USeparator: markRaw(USeparator),
  URadioGroup: markRaw(URadioGroup),
  UCheckboxGroup: markRaw(UCheckboxGroup),
  UInputNumber: markRaw(UInputNumber),
  UInputDate: markRaw(UInputDate),
  UInputTime: markRaw(UInputTime),
  UInputTags: markRaw(UInputTags),
  UFileUpload: markRaw(UFileUpload),
  UColorPicker: markRaw(UColorPicker),
  USlider: markRaw(USlider),
  UStepper: markRaw(UStepper),
  UTimeline: markRaw(UTimeline),
  UMarquee: markRaw(UMarquee),
  UCommandPalette: markRaw(UCommandPalette),
  UCarousel: markRaw(UCarousel),
  UCalendar: markRaw(UCalendar),
  UTree: markRaw(UTree),
  UPinInput: markRaw(UPinInput),
  ULink: markRaw(ULink),
  UContainer: markRaw(UContainer),
  UPage: markRaw(UPage),
  UPageHeader: markRaw(UPageHeader),
  UPageHero: markRaw(UPageHero),
  UPageGrid: markRaw(UPageGrid),
  UPageCard: markRaw(UPageCard),
  UPageSection: markRaw(UPageSection),
  UPageBody: markRaw(UPageBody),
  UPageAside: markRaw(UPageAside),
  UPageCTA: markRaw(UPageCTA),
  UPageFeature: markRaw(UPageFeature),
  UPageLinks: markRaw(UPageLinks),
  UPageList: markRaw(UPageList),
  UPageLogos: markRaw(UPageLogos),
  UPageAnchors: markRaw(UPageAnchors),
  UPageColumns: markRaw(UPageColumns),
  UError: markRaw(UError),
  UEmpty: markRaw(UEmpty),
  UFooter: markRaw(UFooter),
  UFooterColumns: markRaw(UFooterColumns),
  UHeader: markRaw(UHeader),
  UMain: markRaw(UMain),
  UOverlayProvider: markRaw(UOverlayProvider),
  UToast: markRaw(UToast),
  UToaster: markRaw(UToaster),
  UFormField: markRaw(UFormField),
  UFieldGroup: markRaw(UFieldGroup),
  UInputMenu: markRaw(UInputMenu),
  USelectMenu: markRaw(USelectMenu),
  ULinkBase: markRaw(ULinkBase),
  UUser: markRaw(UUser),
  UAvatarGroup: markRaw(UAvatarGroup),
  UChip: markRaw(UChip),
  UKbd: markRaw(UKbd),
  PermissionGate: markRaw(PermissionGate),
  FormEditor: markRaw(FormEditor),
  RichTextEditor: markRaw(FormRichTextEditorLazy),
  FilterDrawer: markRaw(FilterDrawer),
  LoadingState: markRaw(CommonLoadingState),
  EmptyState: markRaw(CommonEmptyState),
  SettingsCard: markRaw(CommonSettingsCard),
  Image: markRaw(CommonLazyImage),
  CommonModal: markRaw(CommonModal),
  CommonDrawer: markRaw(CommonDrawer),
  CommonResourceListFrame: markRaw(CommonResourceListFrame),
  CommonResourceListItem: markRaw(CommonResourceListItem),
  UploadModal: markRaw(CommonUploadModal),
  Widget: markRaw(DynamicWidgetComponent),
};

export const availableComposables = {
  useState,
  useRoute,
  useRouter,
  useApi,
  useNotify,
  useToast,
  useSchema,
  useScreen,
  useGlobalState,
  usePermissions,
  useFilterQuery,
  useDataTableColumns,
  useAdminSocket,
  useHeaderActionRegistry,
  useSubHeaderActionRegistry,
  useAccountPanelRegistry,
  usePageHeaderRegistry,
  useMenuRegistry,
  useMenuNotificationRegistry,
  useMenuApi,
  useConfirm,
  useAuth,
  useMounted,
  useDatabase,
  useRoutes,
  useHighlight,
  useRuntimeConfig,
  navigateTo,
  useFetch,
  useAsyncData,
  useLazyFetch,
  useHead,
  useSeoMeta,
  useCookie,
  useNuxtApp,
  useColorMode,
};

export function getComposablesForPreview(previewState?: PreviewState) {
  if (!previewState) {
    return availableComposables;
  }

  const headerActionsRef = previewState.headerActions || ref<any[]>([]);
  const subHeaderActionsRef = previewState.subHeaderActions || ref<any[]>([]);
  const accountPanelItemsRef = ref<any[]>([]);
  const pageHeaderRef = previewState.pageHeader || ref<any>(null);

  const upsertItems = (targetRef: Ref<any[]>, input: any) => {
    if (!input) return;
    const items = Array.isArray(input) ? input : [input];
    const next = [...targetRef.value];
    for (const item of items) {
      if (!item) continue;
      if (item.id) {
        const existingIndex = next.findIndex((existing) => existing?.id === item.id);
        if (existingIndex !== -1) {
          next[existingIndex] = item;
          continue;
        }
      }
      next.push(item);
    }
    targetRef.value = next;
  };

  const removeItemById = (targetRef: Ref<any[]>, id: string) => {
    targetRef.value = targetRef.value.filter((item) => item?.id !== id);
  };

  const mockUseHeaderActionRegistry = (actions?: any) => {
    upsertItems(headerActionsRef, actions);
    return {
      headerActions: headerActionsRef,
      register: (actionsToRegister: any) => {
        upsertItems(headerActionsRef, actionsToRegister);
      },
      unregister: (id: string) => {
        removeItemById(headerActionsRef, id);
      },
      clear: () => {
        headerActionsRef.value = [];
      },
    };
  };

  const mockUseSubHeaderActionRegistry = (actions?: any) => {
    upsertItems(subHeaderActionsRef, actions);
    return {
      subHeaderActions: subHeaderActionsRef,
      register: (actionsToRegister: any) => {
        upsertItems(subHeaderActionsRef, actionsToRegister);
      },
      unregister: (id: string) => {
        removeItemById(subHeaderActionsRef, id);
      },
      clear: () => {
        subHeaderActionsRef.value = [];
      },
    };
  };

  const mockUseAccountPanelRegistry = (items?: any) => {
    upsertItems(accountPanelItemsRef, items);
    return {
      accountPanelItems: accountPanelItemsRef,
      register: (itemsToRegister: any) => {
        upsertItems(accountPanelItemsRef, itemsToRegister);
      },
      unregister: (id: string) => {
        removeItemById(accountPanelItemsRef, id);
      },
      clear: () => {
        accountPanelItemsRef.value = [];
      },
    };
  };

  const mockUsePageHeaderRegistry = () => {
    return {
      pageHeader: pageHeaderRef,
      hasPageHeader: computed(() => Boolean(pageHeaderRef.value)),
      registerPageHeader: (config: any) => {
        pageHeaderRef.value = config;
      },
      clearPageHeader: () => {
        pageHeaderRef.value = null;
      },
    };
  };

  return {
    ...availableComposables,
    useHeaderActionRegistry: mockUseHeaderActionRegistry,
    useSubHeaderActionRegistry: mockUseSubHeaderActionRegistry,
    useAccountPanelRegistry: mockUseAccountPanelRegistry,
    usePageHeaderRegistry: mockUsePageHeaderRegistry,
  };
}

export const ENFYRA_COMPLETIONS = [
  { label: '@BODY', type: 'variable', detail: 'Request body ($ctx.$body)' },
  { label: '@ENV', type: 'variable', detail: 'Sanitized environment variables ($ctx.$env)' },
  { label: '@QUERY', type: 'variable', detail: 'Query params ($ctx.$query)' },
  { label: '@PARAMS', type: 'variable', detail: 'Route params or explicit helper params ($ctx.$params)' },
  { label: '@USER', type: 'variable', detail: 'Current user ($ctx.$user)' },
  { label: '@HELPERS', type: 'variable', detail: 'Built-in helpers and named shared scripts' },
  { label: '@HELPERS.run', type: 'function', detail: '(name, params?) — execute a shared script with its own @PARAMS' },
  { label: '@STORAGE', type: 'variable', detail: 'Storage helpers: upload, update, progress, delete, registerFile' },
  { label: '@SOCKET', type: 'variable', detail: 'WebSocket helper ($ctx.$socket)' },
  { label: '@TRANSACTION', type: 'variable', detail: 'Atomic repository mutation scope ($ctx.$transaction)' },
  { label: '@FETCH', type: 'function', detail: 'Safe fetch helper ($ctx.$helpers.$fetch)' },
  { label: '@DATA', type: 'variable', detail: 'Response data (post-hooks)' },
  { label: '@STATUS', type: 'variable', detail: 'Status code (post-hooks)' },
  { label: '@FLOW_PAYLOAD', type: 'variable', detail: 'Flow input payload' },
  { label: '@FLOW_LAST', type: 'variable', detail: 'Last step result' },
  { label: '@FLOW', type: 'variable', detail: 'Flow data chain' },
  { label: '@FLOW_META', type: 'variable', detail: 'Flow metadata (flowId, flowName)' },
  { label: '@TRIGGER', type: 'function', detail: '(flowIdOrName, payload?) — trigger a flow' },
  { label: '@CACHE', type: 'variable', detail: 'Cache helper ($ctx.$cache)' },
  { label: '@LOGS', type: 'function', detail: 'Append execution log ($ctx.$logs)' },
  { label: '@REQ', type: 'variable', detail: 'Request context ($ctx.$req)' },
  { label: '@RES', type: 'variable', detail: 'Response helper ($ctx.$res)' },
  { label: '@SHARE', type: 'variable', detail: 'Shared request state ($ctx.$share)' },
  { label: '@API', type: 'variable', detail: 'API execution metadata ($ctx.$api)' },
  { label: '@UPLOADED_FILE', type: 'variable', detail: 'Single uploaded file ($ctx.$uploadedFile)' },
  { label: '@PKGS', type: 'variable', detail: 'Installed server packages ($ctx.$pkgs)' },
  { label: '@ERROR', type: 'variable', detail: 'Current error in error/post hooks ($ctx.$error)' },
  { label: '@REPOS', type: 'variable', detail: 'All repositories' },
  { label: '@THROW.http', type: 'function', detail: '(statusCode, message?) — quick generic error' },
  { label: '@THROW.json', type: 'function', detail: '(body, { statusCode?, headers? }) — custom error with server trace' },
  { label: '@THROW400', type: 'function', detail: '(message) — quick HTTP 400 error' },
  { label: '@THROW401', type: 'function', detail: '(message) — quick HTTP 401 error' },
  { label: '@THROW403', type: 'function', detail: '(message) — quick HTTP 403 error' },
  { label: '@THROW404', type: 'function', detail: '(message) — quick HTTP 404 error' },
  { label: '@THROW409', type: 'function', detail: '(message) — quick HTTP 409 error' },
  { label: '@THROW422', type: 'function', detail: '(message) — quick HTTP 422 error' },
  { label: '@THROW429', type: 'function', detail: '(message) — quick HTTP 429 error' },
  { label: '@THROW500', type: 'function', detail: '(message) — quick HTTP 500 error' },
  { label: '@THROW503', type: 'function', detail: '(message) — quick HTTP 503 error' },
  { label: '@RES.json', type: 'function', detail: '(body, { statusCode?, headers? }) — complete success response' },
];

export const ENFYRA_METHOD_COMPLETIONS = [
  { label: '.find', type: 'method', detail: '({ filter, fields, limit, sort, page, meta, deep })' },
  { label: '.findOne', type: 'method', detail: '({ filter, fields, deep })' },
  { label: '.findLocked', type: 'method', detail: '({ id, fields, deep })' },
  { label: '.create', type: 'method', detail: '({ data, fields })' },
  { label: '.createMany', type: 'method', detail: '({ data, fields })' },
  { label: '.update', type: 'method', detail: '({ id, data, fields })' },
  { label: '.updateLocked', type: 'method', detail: '({ id, data, fields })' },
  { label: '.updateMany', type: 'method', detail: '({ ids, data, fields })' },
  { label: '.delete', type: 'method', detail: '({ id })' },
  { label: '.deleteMany', type: 'method', detail: '({ ids })' },
  { label: '.exists', type: 'method', detail: '(filter?)' },
  { label: '.aggregate', type: 'method', detail: '({ filter, dimensions, measures, sort, page, limit })' },
];

export const VUE_COMPLETIONS = [
  {
    label: 'sfc-ts',
    type: 'snippet',
    detail: 'Vue SFC with <script setup lang="ts">',
    apply: `<template>
  <div class="space-y-4">

  </div>
</template>

<script setup lang="ts">

</script>`,
    boost: 99,
  },
  {
    label: 'script-setup-ts',
    type: 'snippet',
    detail: '<script setup lang="ts">',
    apply: `<script setup lang="ts">

</script>`,
    boost: 98,
  },
  {
    label: 'template',
    type: 'snippet',
    detail: '<template> block',
    apply: `<template>
  <div>

  </div>
</template>`,
    boost: 97,
  },
  { label: 'ref', type: 'function', detail: 'Reactive reference' },
  { label: 'reactive', type: 'function', detail: 'Reactive object' },
  { label: 'computed', type: 'function', detail: 'Computed property' },
  { label: 'readonly', type: 'function', detail: 'Readonly proxy' },
  { label: 'shallowRef', type: 'function', detail: 'Shallow reactive ref' },
  { label: 'shallowReactive', type: 'function', detail: 'Shallow reactive object' },
  { label: 'watch', type: 'function', detail: 'Watch reactive source' },
  { label: 'watchEffect', type: 'function', detail: 'Auto-tracking effect' },
  { label: 'onMounted', type: 'function', detail: 'Lifecycle: mounted' },
  { label: 'onUnmounted', type: 'function', detail: 'Lifecycle: unmounted' },
  { label: 'onBeforeMount', type: 'function', detail: 'Lifecycle: before mount' },
  { label: 'onBeforeUnmount', type: 'function', detail: 'Lifecycle: before unmount' },
  { label: 'onUpdated', type: 'function', detail: 'Lifecycle: updated' },
  { label: 'nextTick', type: 'function', detail: 'Next DOM update' },
  { label: 'defineProps', type: 'function', detail: 'Declare props' },
  { label: 'defineEmits', type: 'function', detail: 'Declare emits' },
  { label: 'defineExpose', type: 'function', detail: 'Expose to parent' },
  { label: 'resolveComponent', type: 'function', detail: 'Resolve dynamic component' },
  { label: 'h', type: 'function', detail: 'Create VNode' },
  { label: 'toRef', type: 'function', detail: 'Property to ref' },
  { label: 'toRefs', type: 'function', detail: 'Object to refs' },
  { label: 'unref', type: 'function', detail: 'Unwrap ref value' },
  { label: 'isRef', type: 'function', detail: 'Check if ref' },
  { label: 'toRaw', type: 'function', detail: 'Get raw object' },
  { label: 'markRaw', type: 'function', detail: 'Mark non-reactive' },
  { label: 'useRoute', type: 'function', detail: 'Nuxt: current route' },
  { label: 'useRouter', type: 'function', detail: 'Nuxt: router instance' },
  { label: 'navigateTo', type: 'function', detail: 'Nuxt: navigate' },
  { label: 'useState', type: 'function', detail: 'Nuxt: shared state' },
  { label: 'useCookie', type: 'function', detail: 'Nuxt: cookie ref' },
  { label: 'useNuxtApp', type: 'function', detail: 'Nuxt: app instance' },
  { label: 'useRuntimeConfig', type: 'function', detail: 'Nuxt: runtime config' },
  { label: 'useFetch', type: 'function', detail: 'Nuxt: fetch data' },
  { label: 'useAsyncData', type: 'function', detail: 'Nuxt: async data' },
  { label: 'useLazyFetch', type: 'function', detail: 'Nuxt: lazy fetch' },
  { label: 'useHead', type: 'function', detail: 'Nuxt: head meta' },
  { label: 'useNotify', type: 'function', detail: 'Enfyra: success/error/warning/info(title, description?) toast adapter' },
  { label: 'useToast', type: 'function', detail: 'Nuxt UI: toast notifications' },
  { label: 'useApi', type: 'function', detail: 'Enfyra: API client { data, execute, error, pending }' },
  {
    label: 'useApi-get',
    type: 'snippet',
    detail: 'Fetch records from an Enfyra API route',
    apply: `const { data, pending, error, execute } = useApi(() => "/table_name", {
  query: computed(() => ({
    fields: "*",
    limit: 20,
  })),
})

onMounted(() => {
  void execute()
})`,
    boost: 90,
  },
  {
    label: 'useApi-post',
    type: 'snippet',
    detail: 'Create a record through an Enfyra API route',
    apply: `const { execute, pending, error } = useApi(() => "/table_name", {
  method: "post",
  errorContext: "Create Record",
})

async function save() {
  await execute({ body: form.value })
}`,
    boost: 89,
  },
  { label: 'useAuth', type: 'function', detail: 'Enfyra: { me, login, logout, isLoggedIn }' },
  { label: 'usePermissions', type: 'function', detail: 'Enfyra: { hasPermission, checkPermissionCondition }' },
  { label: 'useSchema', type: 'function', detail: 'Enfyra: { schemas, schema, ensureSchema, definition, fieldMap, generateEmptyForm, validate }' },
  { label: 'useGlobalState', type: 'function', detail: 'Enfyra: { settings, storageConfigs, sidebarVisible }' },
  { label: 'useScreen', type: 'function', detail: 'Enfyra: { isMobile, isTablet, isDesktop, width, height }' },
  { label: 'useConfirm', type: 'function', detail: 'Enfyra: { confirm({ title, content }) }' },
  { label: 'useAdminSocket', type: 'function', detail: 'Enfyra: shared admin Socket.IO client' },
  { label: 'useHeaderActionRegistry', type: 'function', detail: 'Enfyra: register header actions' },
  { label: 'useSubHeaderActionRegistry', type: 'function', detail: 'Enfyra: register sub-header actions' },
  { label: 'usePageHeaderRegistry', type: 'function', detail: 'Enfyra: register extension page header' },
  {
    label: 'page-header',
    type: 'snippet',
    detail: 'Register extension page header',
    apply: `const pageHeader = usePageHeaderRegistry()

onMounted(() => {
  pageHeader.registerPageHeader({
    title: "Page Title",
    description: "Page description",
  })
})`,
    boost: 88,
  },
  {
    label: 'header-action',
    type: 'snippet',
    detail: 'Register page header action',
    apply: `const { register: registerHeaderActions } = useHeaderActionRegistry()

onMounted(() => {
  registerHeaderActions({
    id: "primary-action",
    label: "Action",
    icon: "lucide:plus",
    color: "primary",
    onClick: () => {},
  })
})`,
    boost: 87,
  },
  { label: 'useMenuRegistry', type: 'function', detail: 'Enfyra: { menuItems, registerMenuItem }' },
  { label: 'useMenuNotificationRegistry', type: 'function', detail: 'Enfyra: register sidebar menu notification chips/dots' },
  { label: 'useMenuApi', type: 'function', detail: 'Enfyra: menu definition API helpers' },
  { label: 'useAccountPanelRegistry', type: 'function', detail: 'Enfyra: register account panel items' },
  { label: 'useDataTableColumns', type: 'function', detail: 'Enfyra: DataTable column builder' },
  { label: 'useFilterQuery', type: 'function', detail: 'Enfyra: { buildQuery, createEmptyFilter }' },
  { label: 'useDatabase', type: 'function', detail: 'Enfyra: { getId, getIdFieldName }' },
  { label: 'useRoutes', type: 'function', detail: 'Enfyra: route management' },
  { label: 'useHighlight', type: 'function', detail: 'Enfyra: code highlighting' },
  { label: 'useSeoMeta', type: 'function', detail: 'Nuxt: reactive SEO meta tags' },
  { label: 'useColorMode', type: 'function', detail: 'Nuxt: reactive color mode (light/dark/system)' },
  { label: 'useMounted', type: 'function', detail: 'Enfyra: { isMounted }' },
  { label: 'getPackages', type: 'function', detail: 'Enfyra: load enabled App packages at runtime' },
  {
    label: 'packages',
    type: 'snippet',
    detail: 'Use packages loaded by extension runtime',
    apply: `const packageName = computed(() => packages["package-name"])`,
    boost: 80,
  },
];

export const VUE_SFC_TAG_COMPLETIONS = [
  {
    label: 'template',
    type: 'snippet',
    detail: '<template> block',
    apply: `template>
  <div class="space-y-4">

  </div>
</template>`,
    boost: 100,
  },
  {
    label: 'script setup lang="ts"',
    type: 'snippet',
    detail: '<script setup lang="ts"> block',
    apply: `script setup lang="ts">

</script>`,
    boost: 99,
  },
  {
    label: 'script setup',
    type: 'snippet',
    detail: '<script setup> block',
    apply: `script setup>

</script>`,
    boost: 98,
  },
  {
    label: 'style scoped',
    type: 'snippet',
    detail: '<style scoped> block',
    apply: `style scoped>

</style>`,
    boost: 80,
  },
];

export const VUE_TEMPLATE_COMPLETIONS = [
  { label: 'v-if', type: 'keyword', detail: 'Conditional render', apply: 'v-if=""' },
  { label: 'v-else-if', type: 'keyword', detail: 'Else-if conditional render', apply: 'v-else-if=""' },
  { label: 'v-else', type: 'keyword', detail: 'Else conditional render' },
  { label: 'v-for', type: 'keyword', detail: 'List render', apply: 'v-for="item in items" :key="item.id"' },
  { label: 'v-model', type: 'keyword', detail: 'Two-way binding', apply: 'v-model=""' },
  { label: 'v-show', type: 'keyword', detail: 'Display toggle', apply: 'v-show=""' },
  { label: 'v-slot', type: 'keyword', detail: 'Slot binding', apply: 'v-slot=""' },
  { label: ':class', type: 'property', detail: 'Class binding', apply: ':class=""' },
  { label: ':style', type: 'property', detail: 'Style binding', apply: ':style=""' },
  { label: ':disabled', type: 'property', detail: 'Disabled binding', apply: ':disabled=""' },
  { label: ':loading', type: 'property', detail: 'Loading binding', apply: ':loading=""' },
  { label: '@click', type: 'event', detail: 'Click handler', apply: '@click=""' },
  { label: '@submit', type: 'event', detail: 'Submit handler', apply: '@submit=""' },
  { label: '@update:model-value', type: 'event', detail: 'Nuxt UI model update', apply: '@update:model-value=""' },
  { label: 'template-slot', type: 'snippet', detail: 'Named slot template', apply: 'template #default>\n  \n</template>' },
  { label: 'UButton-primary', type: 'snippet', detail: 'Primary button', apply: 'UButton label="Save" color="primary" @click="" />' },
  { label: 'UFormField-input', type: 'snippet', detail: 'Form field with input', apply: 'UFormField label="Name">\n  <UInput v-model="" />\n</UFormField>' },
  { label: 'EmptyState-basic', type: 'snippet', detail: 'Empty state', apply: 'EmptyState title="No data" description="Nothing to show yet." icon="lucide:inbox" />' },
  { label: 'RichTextEditor-basic', type: 'snippet', detail: 'Configurable Enfyra rich text editor', apply: 'RichTextEditor v-model="content" :editor-config="editorConfig" :height="360" />' },
];

export const VUE_COMPONENT_COMPLETIONS = [
  { label: 'EmptyState', type: 'class', detail: 'Common: empty state display' },
  { label: 'LoadingState', type: 'class', detail: 'Common: loading indicator' },
  { label: 'SettingsCard', type: 'class', detail: 'Common: settings card' },
  { label: 'Image', type: 'class', detail: 'Common: lazy image' },
  { label: 'UploadModal', type: 'class', detail: 'Common: upload modal' },
  { label: 'CommonModal', type: 'class', detail: 'Common: modal dialog' },
  { label: 'CommonDrawer', type: 'class', detail: 'Common: slide-over drawer' },
  { label: 'CommonResourceListFrame', type: 'class', detail: 'Common: resource list frame' },
  { label: 'CommonResourceListItem', type: 'class', detail: 'Common: resource list item' },
  { label: 'DataTable', type: 'class', detail: 'Data: sortable table' },
  { label: 'FormEditor', type: 'class', detail: 'Form: metadata-driven editor' },
  { label: 'RichTextEditor', type: 'class', detail: 'Enfyra: configurable rich text editor' },
  { label: 'FilterDrawer', type: 'class', detail: 'Filter builder drawer' },
  { label: 'PermissionGate', type: 'class', detail: 'Permission: conditional render' },
  { label: 'Widget', type: 'class', detail: 'Extension: embed widget by ID' },
  { label: 'NuxtLink', type: 'class', detail: 'Nuxt: declarative route link' },
  { label: 'UButton', type: 'class', detail: 'Nuxt UI: button' },
  { label: 'UCard', type: 'class', detail: 'Nuxt UI: card' },
  { label: 'UInput', type: 'class', detail: 'Nuxt UI: input' },
  { label: 'UTable', type: 'class', detail: 'Nuxt UI: table' },
  { label: 'UBadge', type: 'class', detail: 'Nuxt UI: badge' },
  { label: 'USelect', type: 'class', detail: 'Nuxt UI: select' },
  { label: 'UTextarea', type: 'class', detail: 'Nuxt UI: textarea' },
  { label: 'USwitch', type: 'class', detail: 'Nuxt UI: switch toggle' },
  { label: 'UForm', type: 'class', detail: 'Nuxt UI: form wrapper' },
  { label: 'UFormField', type: 'class', detail: 'Nuxt UI: form field' },
  { label: 'UCheckbox', type: 'class', detail: 'Nuxt UI: checkbox' },
  { label: 'UCheckboxGroup', type: 'class', detail: 'Nuxt UI: checkbox group' },
  { label: 'URadioGroup', type: 'class', detail: 'Nuxt UI: radio group' },
  { label: 'UModal', type: 'class', detail: 'Extension alias: CommonModal' },
  { label: 'UDrawer', type: 'class', detail: 'Nuxt UI: drawer' },
  { label: 'UDropdownMenu', type: 'class', detail: 'Nuxt UI: dropdown menu' },
  { label: 'UTooltip', type: 'class', detail: 'Nuxt UI: tooltip' },
  { label: 'UAlert', type: 'class', detail: 'Nuxt UI: alert' },
  { label: 'UAvatar', type: 'class', detail: 'Nuxt UI: avatar' },
  { label: 'UPagination', type: 'class', detail: 'Nuxt UI: pagination' },
  { label: 'UTabs', type: 'class', detail: 'Nuxt UI: tabs' },
  { label: 'Panel', type: 'class', detail: 'Enfyra: shared framed panel with optional section tabs, headers, and footer' },
  { label: 'UIcon', type: 'class', detail: 'Nuxt UI: icon' },
  {
    label: 'DataTable-example',
    type: 'snippet',
    detail: 'DataTable template example',
    apply: `<DataTable
  header-name="Records"
  :data="data?.data || []"
  :loading="pending"
  :columns="columns"
/>`,
    boost: 86,
  },
];

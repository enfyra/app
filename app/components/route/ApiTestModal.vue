<template>
  <CommonModal
    v-model:open="isOpen"
    class="max-w-[700px]"
    :leading-actions="response ? [{ label: 'Clear', icon: 'i-lucide-x', tone: 'neutral', variant: 'ghost', onClick: () => { response = null; responseError = ''; } }] : []"
    :primary-action="{
      label: 'Send',
      icon: 'i-lucide-play',
      loading: pending,
      disabled: !canSend,
      tone: isDestructiveMethod ? 'danger' : 'primary',
      onClick: handleSend,
    }"
  >
    <template #header>
      <div class="flex items-center gap-2">
        <UIcon name="i-lucide-flask-conical" class="w-5 h-5 text-primary-500" />
        <h3 class="text-lg font-semibold">Test API</h3>
      </div>
    </template>
    <template #body>
      <div class="space-y-5">
        <div class="space-y-2">
          <div class="flex gap-1.5">
            <button
              v-for="m in httpMethods"
              :key="m.name"
              type="button"
              class="inline-flex min-h-7 items-center rounded-md border px-2 py-1 font-mono text-xs font-semibold uppercase transition hover:bg-[var(--surface-muted)] disabled:cursor-not-allowed disabled:opacity-50"
              :disabled="!isMethodAvailable(m.name)"
              :style="getMethodButtonStyle(m)"
              @click="method = m.name"
            >{{ m.name }}</button>
            <div class="flex items-center gap-1.5 ml-auto">
              <UBadge v-if="isPublic" color="success" variant="soft" size="xs">Public</UBadge>
              <UBadge v-else color="warning" variant="soft" size="xs">Auth Required</UBadge>
              <UBadge v-if="hasCustomHandler" color="info" variant="soft" size="xs">Custom</UBadge>
              <UBadge v-else-if="mainTableName" color="neutral" variant="soft" size="xs">CRUD</UBadge>
            </div>
          </div>
          <div class="relative w-full group">
            <UInput :model-value="fullUrl" disabled class="w-full font-mono text-[11px]" :title="fullUrl" />
            <UButton v-if="fullUrl.length > 60" size="xs" variant="ghost" class="absolute right-1 top-1/2 -translate-y-1/2 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity" @click="showFullUrl = !showFullUrl">{{ showFullUrl ? 'Hide' : 'Full' }}</UButton>
          </div>
          <pre v-if="showFullUrl" class="text-[10px] font-mono text-[var(--text-tertiary)] break-all whitespace-pre-wrap px-1">{{ fullUrl }}</pre>
        </div>

        <div v-if="methodWarning" class="flex items-center gap-2 p-2.5 rounded-lg bg-[var(--state-warning-soft-bg)] border border-[var(--state-warning-outline-border)] text-xs text-[var(--state-warning-soft-text)]">
          <UIcon name="i-lucide-alert-triangle" class="w-4 h-4 flex-shrink-0" />
          {{ methodWarning }}
        </div>

        <UFormField v-if="['PATCH', 'DELETE'].includes(method)" label="Record ID" :required="Boolean(mainTableName)" class="w-full">
          <UInput v-model="recordId" :placeholder="mainTableName ? '1' : 'Optional path ID'" class="w-full font-mono text-xs" />
        </UFormField>

        <div v-if="['POST', 'PUT', 'PATCH'].includes(method)">
          <h4 class="text-xs font-semibold text-[var(--text-tertiary)] mb-2">Request Body</h4>
          <FormCodeEditorLazy v-model="body" language="json" height="160px" class="w-full" />
        </div>

        <div v-if="method !== 'DELETE'">
          <div class="flex items-center justify-between mb-2">
            <h4 class="text-xs font-semibold text-[var(--text-tertiary)]">Query Parameters</h4>
            <UButton size="xs" variant="ghost" icon="i-lucide-plus" @click="addQueryParam">Add</UButton>
          </div>
          <div class="space-y-1.5">
            <div v-for="param in queryParams" :key="param.id" class="flex flex-wrap sm:flex-nowrap gap-2 items-center">
              <USwitch v-model="param.enabled" size="xs" class="flex-shrink-0" :aria-label="`Toggle ${param.key || 'parameter'}`" />
              <UInput v-model="param.key" placeholder="key" class="w-full sm:w-[120px] font-mono text-xs" :disabled="!param.enabled" aria-label="Parameter key" />
              <UInput v-model="param.value" placeholder="value" class="w-full sm:flex-1 font-mono text-xs min-w-0" :disabled="!param.enabled" aria-label="Parameter value" />
              <UButton size="xs" variant="ghost" color="error" icon="i-lucide-x" class="flex-shrink-0" aria-label="Remove parameter" @click="removeQueryParam(param.id)" />
            </div>
          </div>
        </div>

        <div v-if="method !== 'DELETE' && mainTableName && schemas && Object.keys(schemas).length > 0" class="space-y-4">
          <div v-if="method === 'GET'">
            <h4 class="text-xs font-semibold text-[var(--text-tertiary)] mb-2">Filter</h4>
            <FilterBuilder v-model="filterObject" :schemas="schemas" :table-name="mainTableName" />
          </div>
          <div>
            <div class="flex items-center justify-between mb-2">
              <h4 class="text-xs font-semibold text-[var(--text-tertiary)]">Response Fields</h4>
              <div class="flex gap-1">
                <UButton size="xs" variant="ghost" color="neutral" @click="selectedFields = []">Clear</UButton>
              </div>
            </div>

            <RouteFieldPickerNode
              :schemas="schemas!"
              :table-name="mainTableName!"
              prefix=""
              :selected-fields="selectedFields"
              @toggle="toggleField($event)"
              @toggle-all="handleToggleAll"
            />
          </div>
        </div>

        <div v-if="response !== null" class="border-t border-[var(--border-default)] pt-4 space-y-2">
          <div class="flex flex-wrap items-center gap-2">
            <h4 class="text-xs font-semibold text-[var(--text-tertiary)]">Response</h4>
            <UBadge :color="statusColor" variant="soft" size="xs">{{ response.status }}</UBadge>
            <span class="text-[11px] text-[var(--text-quaternary)] font-mono">{{ response.duration }}ms</span>
            <span class="text-[11px] text-[var(--text-quaternary)]">{{ responseSize }}</span>
            <div class="flex-1" />
            <UButton size="xs" variant="ghost" icon="i-lucide-copy" @click="copyResponse">Copy</UButton>
          </div>
          <pre class="p-3 rounded-lg bg-[var(--surface-muted)] border border-[var(--border-default)] text-xs font-mono overflow-auto max-h-[300px] whitespace-pre-wrap" :class="response.status >= 400 ? 'text-[var(--md-error)]' : 'text-[var(--text-secondary)]'">{{ response.body }}</pre>
        </div>

        <div v-if="responseError" class="p-2.5 rounded-lg bg-[var(--state-danger-soft-bg)] border border-[var(--state-danger-outline-border)] text-xs text-[var(--state-danger-soft-text)]">
          {{ responseError }}
        </div>
      </div>
    </template>
  </CommonModal>
</template>

<script setup lang="ts">
import { getMethodColors } from '~/utils/http.constants';

const props = defineProps<{
  modelValue: boolean;
  routePath: string;
  availableMethods: any[];
  publicMethods?: string[];
  handlers?: any[];
  mainTableName?: string;
  schemas?: Record<string, any>;
  columns?: string[];
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
}>();

const notify = useNotify();
const { confirm } = useConfirm();

const isOpen = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v),
});

const httpMethods = computed(() => props.availableMethods.filter((m: any) => m?.name));
const method = ref<string>('GET');
const filterObject = ref<any>(null);
const selectedFields = ref<string[]>([]);
let queryParamCounter = 0;
const queryParams = ref<{ id: number; key: string; value: string; enabled: boolean }[]>([
  { id: ++queryParamCounter, key: 'limit', value: '50', enabled: true },
  { id: ++queryParamCounter, key: 'sort', value: '-createdAt', enabled: false },
]);
const body = ref('{\n  \n}');
const recordId = ref('');
const pending = ref(false);
const showFullUrl = ref(false);
const response = ref<{ status: number; body: string; duration: number } | null>(null);
const responseError = ref('');
let abortController: AbortController | null = null;

const isDestructiveMethod = computed(() => method.value === 'DELETE');

const { createEmptyFilter, buildQuery } = useFilterQuery();

watch(() => props.modelValue, (open) => {
  if (open) {
    pending.value = false;
    abortController?.abort();
    abortController = null;
    response.value = null;
    responseError.value = '';
    recordId.value = '';
    filterObject.value = createEmptyFilter();
    const hasTable = !!props.mainTableName;
    queryParams.value = [
      { id: ++queryParamCounter, key: 'limit', value: '10', enabled: hasTable },
      { id: ++queryParamCounter, key: 'sort', value: '-createdAt', enabled: false },
    ];
    const available = httpMethods.value.filter((m: any) => isMethodAvailable(m.name));
    method.value = available[0]?.name || 'GET';
  }
});

watch(method, () => {
  response.value = null;
  responseError.value = '';
  abortController?.abort();
  abortController = null;
  pending.value = false;
});

function isMethodAvailable(m: string): boolean {
  return props.availableMethods.some((am: any) => am?.name === m || am === m || am?.name === 'REST' || am === 'REST');
}

const isPublic = computed(() =>
  props.publicMethods?.some(pm => pm === method.value || pm === 'REST') ?? false
);

const hasCustomHandler = computed(() =>
  props.handlers?.some((h: any) => h.method?.name === method.value || h.method === method.value) ?? false
);

const methodWarning = computed(() => {
  if (!isMethodAvailable(method.value)) return `Method ${method.value} is not available on this route.`;
  if (!props.mainTableName && !hasCustomHandler.value) return `No handler configured for ${method.value}. Request will likely fail.`;
  return '';
});

const canSend = computed(() => {
  if (!isMethodAvailable(method.value)) return false;
  if (!props.mainTableName && !hasCustomHandler.value) return false;
  if (['PATCH', 'DELETE'].includes(method.value) && props.mainTableName && !recordId.value) return false;
  return true;
});

function getMethodButtonStyle(methodRecord: any) {
  const colors = getMethodColors(methodRecord);
  const active = method.value === methodRecord.name;
  return {
    backgroundColor: active ? colors.buttonColor : 'transparent',
    color: active ? colors.textColor : 'var(--text-secondary)',
    borderColor: active ? `${colors.textColor}55` : 'var(--border-strong)',
  };
}

function addQueryParam() {
  queryParams.value.push({ id: ++queryParamCounter, key: '', value: '', enabled: true });
}

function removeQueryParam(id: number) {
  queryParams.value = queryParams.value.filter((p) => p.id !== id);
}

function toggleField(field: string) {
  const idx = selectedFields.value.indexOf(field);
  if (idx >= 0) selectedFields.value.splice(idx, 1);
  else selectedFields.value.push(field);
}

function handleToggleAll(prefix: string) {
  const p = prefix + '.';
  const hasAny = selectedFields.value.some(f => f.startsWith(p));
  if (hasAny) {
    selectedFields.value = selectedFields.value.filter(f => !f.startsWith(p));
  } else {
    selectedFields.value = [...selectedFields.value, `${prefix}.*`];
  }
}

const requestUrl = computed(() => {
  let url = `/api${props.routePath}`;
  if (recordId.value && ['PATCH', 'DELETE'].includes(method.value)) url += `/${encodeURIComponent(recordId.value)}`;
  if (method.value !== 'DELETE') {
    const params = new URLSearchParams();
    for (const p of queryParams.value) {
      if (p.enabled && p.key && p.value) params.set(p.key, p.value);
    }
    if (method.value === 'GET' && props.mainTableName && filterObject.value) {
      const filterQ = buildQuery(filterObject.value);
      if (filterQ && Object.keys(filterQ).length > 0) params.set('filter', JSON.stringify(filterQ));
    }
    if (method.value === 'GET' && selectedFields.value.length > 0) params.set('fields', selectedFields.value.join(','));
    const qs = params.toString();
    if (qs) url += `?${qs}`;
  }
  return url;
});

const fullUrl = computed(() => {
  try {
    return decodeURIComponent(requestUrl.value);
  } catch {
    return requestUrl.value;
  }
});

const statusColor = computed(() => {
  if (!response.value) return 'neutral';
  const s = response.value.status;
  if (s >= 200 && s < 300) return 'success';
  if (s >= 400 && s < 500) return 'warning';
  if (s >= 500) return 'error';
  return 'info';
});

const responseSize = computed(() => {
  if (!response.value?.body) return '';
  const bytes = new Blob([response.value.body]).size;
  return bytes > 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${bytes} B`;
});

async function copyResponse() {
  if (!response.value?.body) return;
  await navigator.clipboard.writeText(response.value.body);
  notify.success("Copied");
}

async function handleSend() {
  if (isDestructiveMethod.value) {
    const confirmed = await confirm({
      title: `Send ${method.value} request?`,
      content: `This will send a ${method.value} request to ${props.routePath}${recordId.value ? `/${recordId.value}` : ''}. This action may permanently modify or delete data.`,
      confirmText: `Send ${method.value}`,
      cancelText: 'Cancel',
    });
    if (!confirmed) return;
  }
  await sendRequest();
}

async function sendRequest() {
  abortController?.abort();
  const controller = new AbortController();
  abortController = controller;

  pending.value = true;
  response.value = null;
  responseError.value = '';
  const start = Date.now();

  try {
    const url = requestUrl.value;
    const opts: RequestInit = { method: method.value, headers: { 'Content-Type': 'application/json' }, signal: controller.signal };

    if (['POST', 'PUT', 'PATCH'].includes(method.value) && body.value?.trim()) {
      try {
        JSON.parse(body.value);
        opts.body = body.value;
      } catch {
        responseError.value = 'Invalid JSON in request body';
        pending.value = false;
        return;
      }
    }

    const res = await fetch(url, opts);
    if (controller.signal.aborted) return;

    const contentType = res.headers.get('content-type') || '';
    let text: string;
    if (contentType.includes('json')) {
      const json = await res.json();
      text = JSON.stringify(json, null, 2);
    } else {
      text = await res.text();
    }

    response.value = { status: res.status, body: text, duration: Date.now() - start };
    if (res.status >= 400) {
      responseError.value = `Request failed with status ${res.status}`;
    }
  } catch (err: any) {
    if (err.name === 'AbortError') return;
    responseError.value = err.message || 'Request failed';
  } finally {
    if (abortController === controller) {
      pending.value = false;
      abortController = null;
    }
  }
}
</script>

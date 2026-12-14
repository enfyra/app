<template>
  <div class="grid grid-cols-1 gap-2" role="listbox" aria-label="Rule type">
    <div
      v-for="option in filteredOptions"
      :key="option.value"
      :class="[
        'relative rounded-xl border p-3 cursor-pointer transition-colors',
        modelValue === option.value
          ? option.activeClass
          : 'border-transparent surface-muted hover:border-[var(--border-default)]',
        disabled ? 'opacity-50 pointer-events-none' : '',
      ]"
      @click="!disabled && emit('update:modelValue', option.value)"
      role="option"
      :tabindex="disabled ? -1 : 0"
      :aria-selected="modelValue === option.value"
      :aria-disabled="disabled"
      @keydown.enter.prevent="!disabled && emit('update:modelValue', option.value)"
      @keydown.space.prevent="!disabled && emit('update:modelValue', option.value)"
    >
      <div class="flex items-center gap-3">
        <div
          :class="[
            'w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0',
            modelValue === option.value ? option.iconBg : 'bg-[var(--surface-muted)]',
          ]"
        >
          <UIcon
            :name="option.icon"
            :class="[
              'w-4.5 h-4.5',
              modelValue === option.value ? 'text-current' : option.iconColor,
            ]"
          />
        </div>
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2">
            <h4 class="text-sm font-semibold text-[var(--text-primary)]">
              {{ option.label }}
            </h4>
            <UIcon
              v-if="modelValue === option.value"
              name="lucide:check-circle-2"
              :class="['w-4 h-4', option.checkColor]"
            />
          </div>
          <p class="text-xs text-[var(--text-tertiary)] leading-relaxed">
            {{ option.description }}
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{
  modelValue: string | null;
  disabled?: boolean;
  guardPosition?: string | null;
  /** Guard target type: 'route' | 'graphql'. Filters rules that only make sense for one target. */
  guardType?: string | null;
}>(), {
  disabled: false,
  guardPosition: null,
  guardType: null,
});

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();

const allOptions = [
  {
    value: 'rate_limit_by_ip',
    label: 'Rate Limit by IP',
    icon: 'lucide:gauge',
    iconColor: 'eapp-status-warning-text',
    iconBg: 'bg-[var(--action-warning-bg)] text-[var(--action-warning-text)]',
    activeClass: 'eapp-status-warning-soft',
    checkColor: 'eapp-status-warning-text',
    description: 'Limit requests per IP address. Best for preventing abuse from a single source.',
    requiresAuth: false,
    requiresGraphql: false,
  },
  {
    value: 'rate_limit_by_user',
    label: 'Rate Limit by User',
    icon: 'lucide:user-check',
    iconColor: 'eapp-primary-text',
    iconBg: 'bg-[var(--action-primary-bg)] text-[var(--action-primary-text)]',
    activeClass: 'eapp-primary-soft',
    checkColor: 'eapp-primary-text',
    description: 'Limit requests per authenticated user. Requires Post-Auth position.',
    requiresAuth: true,
    requiresGraphql: false,
  },
  {
    value: 'rate_limit_by_route',
    label: 'Rate Limit by Route',
    icon: 'lucide:route',
    iconColor: 'eapp-primary-text',
    iconBg: 'bg-[var(--action-primary-bg)] text-[var(--action-primary-text)]',
    activeClass: 'eapp-primary-soft',
    checkColor: 'eapp-primary-text',
    description: 'Limit total requests to this route regardless of source. Protects against traffic spikes.',
    requiresAuth: false,
    requiresGraphql: false,
  },
  {
    value: 'rate_limit_by_operation',
    label: 'Rate Limit by Operation',
    icon: 'lucide:braces',
    iconColor: 'eapp-primary-text',
    iconBg: 'bg-[var(--action-primary-bg)] text-[var(--action-primary-text)]',
    activeClass: 'eapp-primary-soft',
    checkColor: 'eapp-primary-text',
    description: 'Limit GraphQL requests per (table, operation) pair. GraphQL guards only.',
    requiresAuth: false,
    requiresGraphql: true,
  },
  {
    value: 'ip_whitelist',
    label: 'IP Whitelist',
    icon: 'lucide:shield-check',
    iconColor: 'eapp-status-success-text',
    iconBg: 'bg-[var(--action-success-bg)] text-[var(--action-success-text)]',
    activeClass: 'eapp-status-success-soft',
    checkColor: 'eapp-status-success-text',
    description: 'Only allow requests from specific IPs or CIDR ranges. All other IPs are blocked.',
    requiresAuth: false,
    requiresGraphql: false,
  },
  {
    value: 'ip_blacklist',
    label: 'IP Blacklist',
    icon: 'lucide:shield-x',
    iconColor: 'eapp-status-danger-text',
    iconBg: 'bg-[var(--action-danger-bg)] text-[var(--action-danger-text)]',
    activeClass: 'eapp-status-danger-soft',
    checkColor: 'eapp-status-danger-text',
    description: 'Block requests from specific IPs or CIDR ranges. All other IPs are allowed.',
    requiresAuth: false,
    requiresGraphql: false,
  },
];

const filteredOptions = computed(() => {
  let result = allOptions;

  if (props.guardPosition === 'pre_auth') {
    result = result.filter((o) => !o.requiresAuth);
  }

  if (props.guardType === 'graphql') {
    // GraphQL guards key by (table, operation): route-wide limiting is meaningless.
    result = result.filter((o) => o.value !== 'rate_limit_by_route');
  } else if (props.guardType === 'route') {
    result = result.filter((o) => o.value !== 'rate_limit_by_operation');
  }

  return result;
});
</script>

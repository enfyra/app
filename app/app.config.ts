const PILL_ACTIVE_BASE = {
  indicator: "bg-[var(--tabs-pill-active-bg)] ring-1 ring-inset ring-[var(--tabs-pill-active-ring)] shadow-[var(--tabs-pill-active-shadow)]",
  trigger: [
    "data-[state=active]:text-[var(--text-primary)]",
    "in-[[data-slot=list]:not(:has([data-slot=indicator]))]:data-[state=active]:before:bg-[var(--tabs-pill-active-bg)]",
    "in-[[data-slot=list]:not(:has([data-slot=indicator]))]:data-[state=active]:before:ring-1",
    "in-[[data-slot=list]:not(:has([data-slot=indicator]))]:data-[state=active]:before:ring-inset",
    "in-[[data-slot=list]:not(:has([data-slot=indicator]))]:data-[state=active]:before:ring-[var(--tabs-pill-active-ring)]",
    "in-[[data-slot=list]:not(:has([data-slot=indicator]))]:data-[state=active]:before:rounded-[var(--radius-subcontrol)]",
    "focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--theme-focus-ring-strong)]",
  ].join(" "),
};

const CONTROL_BASE_CLASSES = [
  "w-full rounded-[var(--radius-control)] border border-[var(--control-border)]",
  "!bg-[var(--control-bg)]",
  "px-4 py-2.5 text-sm",
  "text-[var(--control-text)]",
  "shadow-theme-xs",
  "placeholder:text-[var(--control-placeholder)]",
  "focus:border-[var(--control-border-focus)]",
  "focus:outline-none focus:ring-3 focus:ring-[var(--theme-focus-ring)]",
  "transition-[color,background-color,border-color,box-shadow,opacity] duration-[var(--duration-base)]",
  "aria-[invalid=true]:!border-[var(--control-invalid-border)]",
  "aria-[invalid=true]:!ring-[var(--control-invalid-ring)]",
  "disabled:cursor-not-allowed disabled:opacity-100",
  "disabled:border-[var(--control-disabled-border)] disabled:!bg-[var(--control-disabled-bg)] disabled:text-[var(--control-disabled-text)]",
].join(" ");

const CONTROL_SIZE_VARIANTS = {
  xs: { base: "h-7" },
  sm: { base: "h-8" },
  md: { base: "h-11" },
  lg: { base: "h-12" },
  xl: { base: "h-14" },
} as const;

const CONTROL_APPEARANCE_VARIANTS = {
  outline: "!ring-0 focus:!ring-3 focus:!ring-[var(--theme-focus-ring)]",
  subtle: "!ring-0 focus:!ring-3 focus:!ring-[var(--theme-focus-ring)]",
  ghost: "!border-transparent !bg-transparent !shadow-none !ring-0 focus:!ring-3 focus:!ring-[var(--theme-focus-ring)]",
  none: "!border-transparent !bg-transparent !shadow-none !ring-0 focus:!ring-0",
} as const;

const SEMANTIC_BADGE_SOFT: Record<"primary" | "secondary" | "success" | "info" | "warning" | "error" | "neutral", string> = {
  primary: "bg-[var(--badge-primary-soft-bg)] text-[var(--badge-primary-soft-text)] ring-1 ring-inset ring-[var(--badge-primary-soft-border)]",
  secondary: "bg-[var(--badge-secondary-soft-bg)] text-[var(--badge-secondary-soft-text)] ring-1 ring-inset ring-[var(--badge-secondary-soft-border)]",
  success: "bg-[var(--badge-success-soft-bg)] text-[var(--badge-success-soft-text)] ring-1 ring-inset ring-[var(--badge-success-soft-border)]",
  info: "bg-[var(--badge-info-soft-bg)] text-[var(--badge-info-soft-text)] ring-1 ring-inset ring-[var(--badge-info-soft-border)]",
  warning: "bg-[var(--badge-warning-soft-bg)] text-[var(--badge-warning-soft-text)] ring-1 ring-inset ring-[var(--badge-warning-soft-border)]",
  error: "bg-[var(--badge-danger-soft-bg)] text-[var(--badge-danger-soft-text)] ring-1 ring-inset ring-[var(--badge-danger-soft-border)]",
  neutral: "bg-[var(--badge-neutral-soft-bg)] text-[var(--badge-neutral-soft-text)] ring-1 ring-inset ring-[var(--badge-neutral-soft-border)]",
};

const SEMANTIC_BADGE_SUBTLE: Record<"primary" | "secondary" | "success" | "info" | "warning" | "error" | "neutral", string> = {
  ...SEMANTIC_BADGE_SOFT,
  neutral: "bg-[var(--badge-neutral-soft-bg)] text-[var(--badge-neutral-soft-text)] ring-1 ring-inset ring-[var(--border-structural)]",
};

const SEMANTIC_BADGE_SOLID: Record<"primary" | "secondary" | "success" | "info" | "warning" | "error" | "neutral", string> = {
  primary: "bg-[var(--action-primary-bg)] text-[var(--action-primary-text)] shadow-[var(--shadow-primary)]",
  secondary: "bg-[var(--action-secondary-bg)] text-[var(--action-secondary-text)]",
  success: "bg-[var(--action-success-bg)] text-[var(--action-success-text)]",
  info: "bg-[var(--action-info-bg)] text-[var(--action-info-text)]",
  warning: "bg-[var(--action-warning-bg)] text-[var(--action-warning-text)]",
  error: "bg-[var(--action-danger-bg)] text-[var(--action-danger-text)]",
  neutral: "bg-[var(--action-neutral-solid-bg)] text-[var(--action-neutral-solid-text)]",
};

const SEMANTIC_ALERT_SOFT = {
  primary: {
    root: "!border-[var(--state-primary-outline-border)] !bg-[var(--state-primary-soft-bg)] !ring-1 !ring-inset !ring-[var(--state-primary-outline-border)]",
    icon: "text-[var(--state-primary-soft-text)]",
    title: "text-[var(--state-primary-title-text)]",
    description: "text-[var(--state-primary-description-text)]",
  },
  success: {
    root: "!border-[var(--state-success-outline-border)] !bg-[var(--state-success-soft-bg)] !ring-1 !ring-inset !ring-[var(--state-success-outline-border)]",
    icon: "text-[var(--state-success-soft-text)]",
    title: "text-[var(--state-success-title-text)]",
    description: "text-[var(--state-success-description-text)]",
  },
  warning: {
    root: "!border-[var(--state-warning-outline-border)] !bg-[var(--state-warning-soft-bg)] !ring-1 !ring-inset !ring-[var(--state-warning-outline-border)]",
    icon: "text-[var(--state-warning-soft-text)]",
    title: "text-[var(--state-warning-title-text)]",
    description: "text-[var(--state-warning-description-text)]",
  },
  error: {
    root: "!border-[var(--state-danger-outline-border)] !bg-[var(--state-danger-soft-bg)] !ring-1 !ring-inset !ring-[var(--state-danger-outline-border)]",
    icon: "text-[var(--state-danger-soft-text)]",
    title: "text-[var(--state-danger-title-text)]",
    description: "text-[var(--state-danger-description-text)]",
  },
  info: {
    root: "!border-[var(--state-info-outline-border)] !bg-[var(--state-info-soft-bg)] !ring-1 !ring-inset !ring-[var(--state-info-outline-border)]",
    icon: "text-[var(--state-info-soft-text)]",
    title: "text-[var(--state-info-title-text)]",
    description: "text-[var(--state-info-description-text)]",
  },
  neutral: {
    root: "!border-[var(--border-structural)] !bg-[var(--surface-muted)] !ring-1 !ring-inset !ring-[var(--border-structural)]",
    icon: "text-[var(--text-secondary)]",
    title: "text-[var(--text-primary)]",
    description: "text-[var(--text-secondary)]",
  },
} as const;

const SEMANTIC_ALERT_SOLID = {
  primary: {
    root: "!border-transparent !bg-[var(--action-primary-bg)] !ring-0",
    icon: "text-[var(--action-primary-text)]",
    title: "text-[var(--action-primary-text)]",
    description: "text-[var(--action-primary-text)]/90",
  },
  success: {
    root: "!border-transparent !bg-[var(--action-success-bg)] !ring-0",
    icon: "text-[var(--action-success-text)]",
    title: "text-[var(--action-success-text)]",
    description: "text-[var(--action-success-text)]/90",
  },
  warning: {
    root: "!border-transparent !bg-[var(--action-warning-bg)] !ring-0",
    icon: "text-[var(--action-warning-text)]",
    title: "text-[var(--action-warning-text)]",
    description: "text-[var(--action-warning-text)]/90",
  },
  error: {
    root: "!border-transparent !bg-[var(--action-danger-bg)] !ring-0",
    icon: "text-[var(--action-danger-text)]",
    title: "text-[var(--action-danger-text)]",
    description: "text-[var(--action-danger-text)]/90",
  },
  info: {
    root: "!border-transparent !bg-[var(--action-info-bg)] !ring-0",
    icon: "text-[var(--action-info-text)]",
    title: "text-[var(--action-info-text)]",
    description: "text-[var(--action-info-text)]/90",
  },
  neutral: {
    root: "!border-transparent !bg-[var(--action-neutral-solid-bg)] !ring-0",
    icon: "text-[var(--action-neutral-solid-text)]",
    title: "text-[var(--action-neutral-solid-text)]",
    description: "text-[var(--action-neutral-solid-text)]/90",
  },
} as const;

const COLOR_KEYS = ["primary", "secondary", "success", "info", "warning", "error", "neutral"] as const;
const ALERT_COLOR_KEYS = ["primary", "success", "warning", "error", "info", "neutral"] as const;

export default defineAppConfig({
  ui: {
    dashboardNavbar: {
      slots: {
        root: 'h-auto py-3 px-3 sm:px-3 md:px-6 lg:h-(--ui-header-height) lg:py-0',
      },
    },
    dashboardPanel: {
      slots: {
        body: 'p-3 sm:p-3 md:p-6',
      },
    },
    empty: {
      slots: {
        title: "text-pretty font-medium text-[var(--text-primary)]",
        description: "text-balance text-center text-[var(--text-secondary)]",
        avatar: "text-[var(--text-tertiary)]",
      },
      variants: {
        variant: {
          outline: {
            root: "bg-[var(--surface-default)] ring-1 ring-[var(--surface-panel-ring)]",
            description: "text-balance text-center text-[var(--text-secondary)]",
          },
          naked: {
            description: "text-balance text-center text-[var(--text-secondary)]",
          },
          soft: {
            description: "text-balance text-center text-[var(--text-secondary)]",
          },
          subtle: {
            description: "text-balance text-center text-[var(--text-secondary)]",
          },
          solid: {
            title: "text-pretty font-medium text-inverted",
            description: "text-balance text-center text-inverted/80",
          },
        },
      },
    },
    skeleton: {
      base: "skeleton-gradient skeleton-pulse-slow",
    },
    toaster: {
      slots: {
        viewport: "fixed flex flex-col w-[calc(100%-2rem)] sm:w-[420px] z-[220] data-[expanded=true]:h-(--height) focus:outline-none",
      },
    },
    toast: {
      slots: {
        root: "relative group flex items-start gap-3 rounded-[var(--radius-card)] border border-[var(--card-border)] bg-[var(--card-bg)] p-3 shadow-[var(--shadow-md)] focus:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--theme-focus-ring)]",
        wrapper: "min-w-0 flex-1 py-0.5",
        title: "truncate text-sm font-bold text-[var(--text-primary)]",
        description: "mt-1 text-sm leading-5 text-[var(--text-tertiary)]",
        icon: "mt-0.5 shrink-0 size-5",
        actions: "flex gap-1.5 shrink-0",
        progress: "absolute inset-x-0 bottom-0 h-1 overflow-hidden bg-[var(--surface-muted)]",
        close: "-mr-1 -mt-1 shrink-0",
      },
      variants: {
        color: {
          primary: {
            icon: "text-[var(--badge-primary-soft-text)]",
            root: "focus-visible:ring-[var(--theme-focus-ring)]",
          },
          secondary: {
            icon: "text-[var(--badge-secondary-soft-text)]",
            root: "focus-visible:ring-[var(--theme-focus-ring)]",
          },
          success: {
            icon: "text-[var(--badge-success-soft-text)]",
            root: "focus-visible:ring-[var(--badge-success-soft-border)]",
          },
          info: {
            icon: "text-[var(--badge-info-soft-text)]",
            root: "focus-visible:ring-[var(--badge-info-soft-border)]",
          },
          warning: {
            icon: "text-[var(--badge-warning-soft-text)]",
            root: "focus-visible:ring-[var(--badge-warning-soft-border)]",
          },
          error: {
            icon: "text-[var(--badge-danger-soft-text)]",
            root: "focus-visible:ring-[var(--badge-danger-soft-border)]",
          },
          neutral: {
            icon: "text-[var(--text-secondary)]",
            root: "focus-visible:ring-[var(--theme-focus-ring)]",
          },
        },
      },
    },
    popover: { slots: { content: 'z-[60]' } },
    tooltip: { slots: { content: 'z-[60]' } },
    dropdownMenu: {
      slots: {
        content: 'z-[60]',
        item: 'group relative w-full flex items-center select-none outline-none before:absolute before:z-[-1] before:inset-px before:rounded-[var(--radius-subcontrol)] data-disabled:cursor-not-allowed data-disabled:opacity-75',
      },
      defaultVariants: { color: 'default' },
      variants: {
        color: {
          default: {
            item: "data-highlighted:not-data-disabled:before:!bg-[var(--menu-item-hover-bg)] data-[state=open]:before:!bg-[var(--menu-item-hover-bg)]",
          },
        },
      },
      compoundVariants: [
        {
          color: "neutral",
          class: {
            item: "data-highlighted:not-data-disabled:before:!bg-[var(--menu-item-hover-bg)] data-[state=open]:before:!bg-[var(--menu-item-hover-bg)]",
          },
        },
        {
          color: "error",
          active: false,
          class: {
            item: "!text-[var(--state-danger-soft-text)] before:bg-[var(--state-danger-soft-bg)] data-highlighted:!text-[var(--state-danger-soft-text)] data-highlighted:before:!bg-[var(--state-danger-soft-bg-hover)] data-[state=open]:!text-[var(--state-danger-soft-text)] data-[state=open]:before:!bg-[var(--state-danger-soft-bg-hover)]",
            itemLeadingIcon: "!text-[var(--state-danger-soft-text)] group-data-highlighted:!text-[var(--state-danger-soft-text)] group-data-[state=open]:!text-[var(--state-danger-soft-text)]",
          },
        },
      ],
    },
    colors: {
      primary: "green",
      secondary: "cyan",
      neutral: "slate",
      success: "success",
      warning: "warning",
      error: "error",
      info: "info",
    },
    button: {
      slots: {
        base: [
          "inline-flex items-center justify-center gap-2",
          "cursor-pointer",
          "whitespace-nowrap",
          "shrink-0",
          "!rounded-[var(--radius-control)]",
          "text-sm font-medium",
          "transition-[color,background-color,border-color,box-shadow,opacity] duration-[var(--duration-base)]",
          "active:!transition-none",
          "outline-none",
          "disabled:cursor-not-allowed disabled:!opacity-100 aria-disabled:cursor-not-allowed aria-disabled:!opacity-100",
          "focus-visible:ring-[3px] focus-visible:ring-[var(--theme-focus-ring)]",
          "[&_svg]:pointer-events-none",
          "[&_svg:not([class*='size-'])]:size-4",
          "[&_svg]:shrink-0",
        ].join(" "),
      },
      compoundVariants: [
        {
          color: "primary",
          variant: "solid",
          class: "eapp-button-primary-solid",
        },
        {
          color: "primary",
          variant: "soft",
          class: "eapp-button-primary-soft"
        },
        {
          color: "primary",
          variant: "ghost",
          class: "eapp-button-primary-ghost"
        },
        {
          color: "primary",
          variant: "outline",
          class: "eapp-button-primary-outline"
        },
        {
          color: "secondary",
          variant: "solid",
          class: "eapp-button-secondary-solid",
        },
        {
          color: "secondary",
          variant: "soft",
          class: "eapp-button-secondary-soft",
        },
        {
          color: "secondary",
          variant: "outline",
          class: "eapp-button-secondary-outline",
        },
        {
          color: "neutral",
          variant: "solid",
          class: "eapp-button-neutral-solid"
        },
        {
          color: "neutral",
          variant: "soft",
          class: "eapp-button-neutral-soft"
        },
        {
          color: "neutral",
          variant: "ghost",
          class: "eapp-button-neutral-ghost"
        },
        {
          color: "neutral",
          variant: "outline",
          class: "eapp-button-neutral-outline"
        },
        {
          color: "error",
          variant: "solid",
          class: "eapp-button-danger-solid",
        },
        {
          color: "error",
          variant: "soft",
          class: "eapp-button-danger-soft"
        },
        {
          color: "error",
          variant: "ghost",
          class: "eapp-button-danger-ghost"
        },
        {
          color: "error",
          variant: "outline",
          class: "eapp-button-danger-outline"
        },
        {
          color: "success",
          variant: "solid",
          class: "eapp-button-success-solid",
        },
        {
          color: "success",
          variant: "soft",
          class: "eapp-button-success-soft"
        },
        {
          color: "success",
          variant: "ghost",
          class: "eapp-button-success-ghost"
        },
        {
          color: "success",
          variant: "outline",
          class: "eapp-button-success-outline"
        },
        {
          color: "warning",
          variant: "solid",
          class: "eapp-button-warning-solid",
        },
        {
          color: "warning",
          variant: "soft",
          class: "eapp-button-warning-soft"
        },
        {
          color: "warning",
          variant: "ghost",
          class: "eapp-button-warning-ghost"
        },
        {
          color: "warning",
          variant: "outline",
          class: "eapp-button-warning-outline"
        },
        {
          color: "info",
          variant: "solid",
          class: "eapp-button-info-solid",
        },
        {
          color: "info",
          variant: "soft",
          class: "eapp-button-info-soft"
        },
        {
          color: "info",
          variant: "ghost",
          class: "eapp-button-info-ghost"
        },
        {
          color: "info",
          variant: "outline",
          class: "eapp-button-info-outline"
        }
      ],
    },
    badge: {
      slots: {
        base: "inline-flex min-w-0 max-w-full items-center px-2.5 py-0.5 justify-center gap-1 rounded-full font-semibold",
        label: "min-w-0 truncate",
      },
      compoundVariants: [
        ...COLOR_KEYS.map((color) => ({
          color,
          variant: "soft" as const,
          class: SEMANTIC_BADGE_SOFT[color],
        })),
        ...COLOR_KEYS.map((color) => ({
          color,
          variant: "subtle" as const,
          class: SEMANTIC_BADGE_SUBTLE[color],
        })),
        ...COLOR_KEYS.map((color) => ({
          color,
          variant: "solid" as const,
          class: SEMANTIC_BADGE_SOLID[color],
        })),
        {
          color: "neutral",
          variant: "outline",
          class: "bg-transparent text-[var(--action-neutral-text)] ring-1 ring-inset ring-[var(--action-neutral-border)]",
        },
      ],
    },
    input: {
      slots: {
        base: CONTROL_BASE_CLASSES,
      },
      variants: {
        size: CONTROL_SIZE_VARIANTS,
        variant: CONTROL_APPEARANCE_VARIANTS,
      },
    },
    inputNumber: {
      slots: {
        base: [
          "w-full rounded-[var(--radius-control)] border border-[var(--control-border)]",
          "!bg-[var(--control-bg)] text-sm text-[var(--control-text)] shadow-theme-xs",
          "placeholder:text-[var(--control-placeholder)]",
          "focus:border-[var(--control-border-focus)] focus:outline-none focus:ring-3 focus:ring-[var(--theme-focus-ring)]",
          "transition-[color,background-color,border-color,box-shadow,opacity] duration-[var(--duration-base)]",
          "aria-[invalid=true]:!border-[var(--control-invalid-border)] aria-[invalid=true]:!ring-[var(--control-invalid-ring)]",
          "disabled:cursor-not-allowed disabled:opacity-100 disabled:border-[var(--control-disabled-border)] disabled:!bg-[var(--control-disabled-bg)] disabled:text-[var(--control-disabled-text)]",
        ].join(" "),
      },
      variants: {
        size: {
          xs: "h-7",
          sm: "h-8",
          md: "h-11",
          lg: "h-12",
          xl: "h-14",
        },
        variant: CONTROL_APPEARANCE_VARIANTS,
      },
    },
    textarea: {
      slots: {
        base: [
          "w-full rounded-[var(--radius-control)] border border-[var(--control-border)]",
          "!bg-[var(--control-bg)]",
          "px-4 py-2.5 text-sm min-h-[44px]",
          "text-[var(--control-text)]",
          "shadow-theme-xs",
          "placeholder:text-[var(--control-placeholder)]",
          "focus:border-[var(--control-border-focus)]",
          "focus:outline-none focus:ring-3 focus:ring-[var(--theme-focus-ring)]",
          "transition-[color,background-color,border-color,box-shadow,opacity] duration-[var(--duration-base)]",
          "resize-none",
          "aria-[invalid=true]:!border-[var(--control-invalid-border)]",
          "aria-[invalid=true]:!ring-[var(--control-invalid-ring)]",
          "disabled:cursor-not-allowed disabled:opacity-100",
          "disabled:border-[var(--control-disabled-border)] disabled:!bg-[var(--control-disabled-bg)] disabled:text-[var(--control-disabled-text)]",
        ].join(" "),
      },
      variants: {
        variant: CONTROL_APPEARANCE_VARIANTS,
      },
    },
    select: {
      slots: {
        content: 'z-[60]',
        base: [
          "h-11 w-full rounded-[var(--radius-control)] border border-[var(--control-border)]",
          "!bg-[var(--control-bg)]",
          "px-4 py-2.5 pr-11 text-sm",
          "text-[var(--control-text)]",
          "shadow-theme-xs",
          "appearance-none",
          "focus:border-[var(--control-border-focus)]",
          "focus:outline-none focus:ring-3 focus:ring-[var(--theme-focus-ring)]",
          "transition-[color,background-color,border-color,box-shadow,opacity] duration-[var(--duration-base)]",
          "aria-[invalid=true]:!border-[var(--control-invalid-border)]",
          "aria-[invalid=true]:!ring-[var(--control-invalid-ring)]",
          "disabled:cursor-not-allowed disabled:opacity-100",
          "disabled:border-[var(--control-disabled-border)] disabled:!bg-[var(--control-disabled-bg)] disabled:text-[var(--control-disabled-text)]",
        ],
        item: [
          'cursor-pointer data-highlighted:not-data-disabled:!text-[var(--text-primary)] data-highlighted:not-data-disabled:before:!bg-[var(--menu-item-hover-bg)]'
        ],
      },
      variants: {
        size: CONTROL_SIZE_VARIANTS,
        variant: CONTROL_APPEARANCE_VARIANTS,
      },
      compoundVariants: [
        {
          color: "primary",
          variant: ["outline", "subtle"],
          class: "focus:ring-2 focus:ring-inset focus:ring-[var(--theme-focus-ring-strong)]",
        },
        {
          color: "primary",
          highlight: true,
          class: "ring ring-inset ring-[var(--state-primary-outline-border)]",
        },
      ],
    },
    selectMenu: {
      slots: {
        content: 'z-[60]',
        base: CONTROL_BASE_CLASSES,
        item: [
          "data-highlighted:not-data-disabled:!text-[var(--text-primary)]",
          "data-highlighted:not-data-disabled:before:!bg-[var(--state-primary-soft-bg)]",
        ].join(" "),
      },
      variants: {
        size: CONTROL_SIZE_VARIANTS,
        variant: CONTROL_APPEARANCE_VARIANTS,
      },
      compoundVariants: [
        {
          color: "primary",
          variant: ["outline", "subtle"],
          class: "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--theme-focus-ring-strong)]",
        },
        {
          color: "primary",
          highlight: true,
          class: "ring ring-inset ring-[var(--state-primary-outline-border)]",
        },
      ],
    },
    inputMenu: {
      slots: {
        content: 'z-[60]',
        item: [
          "data-highlighted:not-data-disabled:!text-[var(--text-primary)]",
          "data-highlighted:not-data-disabled:before:!bg-[var(--state-primary-soft-bg)]",
        ].join(" "),
        tagsItem:
          "!inline-flex !h-6 !w-auto !min-h-0 !items-center !gap-1.5 !border-0 !shadow-none !ring-0 !rounded-[var(--radius-subcontrol)] !bg-[var(--state-primary-soft-bg)] !text-[var(--state-primary-soft-text)] !pl-2 !pr-1 !py-0 !text-xs !leading-none !font-medium",
        tagsItemText: "inline-flex items-center gap-1 truncate leading-none",
        tagsItemDelete:
          "inline-flex size-4 shrink-0 items-center justify-center rounded-[var(--radius-xs)] !bg-[var(--action-danger-bg)] !text-[var(--action-danger-text)] transition-colors hover:!bg-[var(--action-danger-bg-hover)] disabled:pointer-events-none",
        tagsItemDeleteIcon: "!size-3 shrink-0",
        tagsInput: "min-w-24 !h-6 !w-auto !min-h-0 !border-0 !bg-transparent !shadow-none !p-0 !ring-0 !text-sm !leading-6",
      },
      variants: {
        multiple: {
          false: {
            base: [
              "min-h-11 w-full rounded-[var(--radius-control)] border border-[var(--control-border)]",
              "!bg-[var(--control-bg)]",
              "px-4 py-2.5 text-sm",
              "text-[var(--control-text)]",
              "shadow-theme-xs",
              "focus-within:border-[var(--control-border-focus)]",
              "focus-within:outline-none focus-within:ring-3 focus-within:ring-[var(--theme-focus-ring)]",
              "transition-[color,background-color,border-color,box-shadow,opacity] duration-[var(--duration-base)]",
              "aria-[invalid=true]:!border-[var(--control-invalid-border)]",
              "aria-[invalid=true]:!ring-[var(--control-invalid-ring)]",
              "disabled:cursor-not-allowed disabled:opacity-100",
              "disabled:border-[var(--control-disabled-border)] disabled:!bg-[var(--control-disabled-bg)] disabled:text-[var(--control-disabled-text)]",
            ].join(" "),
          },
          true: {
            root: [
              "flex min-h-11 w-full min-w-0 flex-wrap items-center gap-1 rounded-[var(--radius-control)]",
              "border border-[var(--control-border)] !bg-[var(--control-bg)] py-2.5 ps-9 pe-9 text-sm text-[var(--control-text)]",
              "shadow-theme-xs",
              "focus-within:border-[var(--control-border-focus)]",
              "focus-within:outline-none focus-within:ring-3 focus-within:ring-[var(--theme-focus-ring)]",
              "transition-[color,background-color,border-color,box-shadow,opacity] duration-[var(--duration-base)]",
              "aria-[invalid=true]:!border-[var(--control-invalid-border)]",
              "aria-[invalid=true]:!ring-[var(--control-invalid-ring)]",
              "disabled:cursor-not-allowed disabled:opacity-100",
              "disabled:border-[var(--control-disabled-border)] disabled:!bg-[var(--control-disabled-bg)] disabled:text-[var(--control-disabled-text)]",
            ].join(" "),
          },
        },
        variant: {
          outline: '!ring-0 focus-within:!ring-3 focus-within:!ring-[var(--theme-focus-ring)]',
          subtle: '!ring-0 focus-within:!ring-3 focus-within:!ring-[var(--theme-focus-ring)]',
        },
      },
      compoundVariants: [
        {
          color: "primary",
          variant: ["outline", "subtle"],
          class: "focus:ring-2 focus:ring-inset focus:ring-[var(--theme-focus-ring-strong)]",
        },
        {
          color: "primary",
          highlight: true,
          class: "ring ring-inset ring-[var(--state-primary-outline-border)]",
        },
      ],
    },
    formField: {
      slots: {
        root: "space-y-1.5",
        label: "mb-1.5 block text-sm font-medium text-[var(--text-secondary)]",
        description: "text-theme-xs text-[var(--text-tertiary)]",
        error: "mt-1.5 text-theme-xs !text-[var(--form-error-text)]",
      },
    },
    table: {
      slots: {
        base: "relative",
        th: "px-3 py-3 md:px-4 md:py-3.5",
        td: "px-3 py-3 md:p-4 text-[var(--text-primary)]",
      },
    },
    card: {
      slots: {
        root: "rounded-[var(--radius-card)] border border-[var(--card-border)] [background:var(--card-bg)] shadow-[var(--card-shadow)] transition-[color,background-color,border-color,box-shadow,opacity] duration-[var(--duration-base)] overflow-hidden relative group",
      },
    },
    drawer: {
      slots: {
        overlay: 'z-50',
        content: 'z-50',
        header: "border-b border-[var(--border-default)] py-4",
        body: "flex-1 pb-4",
        footer: "border-t border-[var(--border-default)] py-4",
      },
      compoundVariants: [
        { direction: 'bottom', inset: true, class: { content: 'inset-x-[var(--shell-overlay-inset)] bottom-[var(--shell-overlay-inset)] rounded-[var(--radius-shell)]' } },
        { direction: 'top', inset: true, class: { content: 'inset-x-[var(--shell-overlay-inset)] top-[var(--shell-overlay-inset)] rounded-[var(--radius-shell)]' } },
        { direction: 'right', inset: true, class: { content: 'inset-y-[var(--shell-overlay-inset)] right-[var(--shell-overlay-inset)] max-w-[calc(100%-2*var(--shell-overlay-inset))] rounded-[var(--radius-shell)]' } },
        { direction: 'left', inset: true, class: { content: 'inset-y-[var(--shell-overlay-inset)] left-[var(--shell-overlay-inset)] max-w-[calc(100%-2*var(--shell-overlay-inset))] rounded-[var(--radius-shell)]' } },
      ],
    },
    slideover: {
      slots: { overlay: 'z-50', content: 'z-50' },
      compoundVariants: [
        { side: 'left', inset: true, class: { content: 'inset-y-[var(--shell-overlay-inset)] left-[var(--shell-overlay-inset)] w-[calc(100%-2*var(--shell-overlay-inset))] rounded-[var(--radius-shell)]' } },
        { side: 'right', inset: true, class: { content: 'inset-y-[var(--shell-overlay-inset)] right-[var(--shell-overlay-inset)] w-[calc(100%-2*var(--shell-overlay-inset))] rounded-[var(--radius-shell)]' } },
        { side: 'top', inset: true, class: { content: 'inset-x-[var(--shell-overlay-inset)] top-[var(--shell-overlay-inset)] max-h-[calc(100%-2*var(--shell-overlay-inset))] rounded-[var(--radius-shell)]' } },
        { side: 'bottom', inset: true, class: { content: 'inset-x-[var(--shell-overlay-inset)] bottom-[var(--shell-overlay-inset)] max-h-[calc(100%-2*var(--shell-overlay-inset))] rounded-[var(--radius-shell)]' } },
      ],
    },
    modal: {
      variants: { fullscreen: { false: { content: 'rounded-[var(--radius-card)]' } } },
      slots: {
        overlay: 'z-50 bg-black/20 backdrop-blur-[2px]',
        content: 'z-50',
        header: 'shrink-0 px-3 py-3 sm:px-3 md:px-6 md:py-4',
        body: 'eapp-modal-body min-h-0 p-3 sm:p-3 md:p-6',
        footer: 'shrink-0 px-3 py-3 sm:px-3 md:px-6 md:py-4',
      },
    },
    switch: {
      slots: {
        base: [
          "group relative inline-flex shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-[var(--duration-base)] ease-[var(--ease-standard)]",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-focus-ring-strong)] focus-visible:ring-offset-2",
          "disabled:cursor-not-allowed disabled:opacity-50",
          "data-[state=unchecked]:bg-[var(--switch-unchecked-bg)]",
        ].join(" "),
        thumb: [
          "pointer-events-none flex items-center justify-center rounded-full shadow-lg ring-0 transition-transform duration-[var(--duration-base)] ease-[var(--ease-standard)]",
          "bg-[var(--switch-unchecked-thumb)]",
          "data-[state=unchecked]:translate-x-0",
        ].join(" "),
        icon: "group-data-[state=unchecked]:text-[var(--switch-unchecked-icon)]",
      },
      variants: {
        size: {
          xs: {
            base: "w-7 h-4",
            thumb: "size-3 data-[state=checked]:translate-x-3",
          },
          sm: {
            base: "w-8 h-[18px]",
            thumb: "size-3.5 data-[state=checked]:translate-x-3.5",
          },
          md: {
            base: "w-9 h-5",
            thumb: "size-4 data-[state=checked]:translate-x-4",
          },
          lg: {
            base: "w-10 h-[22px]",
            thumb: "size-4.5 data-[state=checked]:translate-x-4.5",
          },
          xl: {
            base: "w-11 h-6",
            thumb: "size-5 data-[state=checked]:translate-x-5",
          },
        },
        color: {
          primary: {
            base: "data-[state=checked]:bg-[var(--action-primary-bg)]",
            thumb: "group-data-[state=checked]:bg-[var(--action-primary-text)]",
            icon: "group-data-[state=checked]:text-[var(--md-primary)]",
          },
          secondary: {
            base: "data-[state=checked]:bg-[var(--action-secondary-bg)]",
            thumb: "group-data-[state=checked]:bg-[var(--action-secondary-text)]",
            icon: "group-data-[state=checked]:text-[var(--md-tertiary)]",
          },
          success: {
            base: "data-[state=checked]:bg-[var(--action-success-bg)]",
            thumb: "group-data-[state=checked]:bg-[var(--action-success-text)]",
            icon: "group-data-[state=checked]:text-[var(--st-success)]",
          },
          info: {
            base: "data-[state=checked]:bg-[var(--action-info-bg)]",
            thumb: "group-data-[state=checked]:bg-[var(--action-info-text)]",
            icon: "group-data-[state=checked]:text-[var(--st-info)]",
          },
          warning: {
            base: "data-[state=checked]:bg-[var(--action-warning-bg)]",
            thumb: "group-data-[state=checked]:bg-[var(--action-warning-text)]",
            icon: "group-data-[state=checked]:text-[var(--st-warning)]",
          },
          error: {
            base: "data-[state=checked]:bg-[var(--action-danger-bg)]",
            thumb: "group-data-[state=checked]:bg-[var(--action-danger-text)]",
            icon: "group-data-[state=checked]:text-[var(--danger-color)]",
          },
          neutral: {
            base: "data-[state=checked]:bg-[var(--action-neutral-solid-bg)]",
            thumb: "group-data-[state=checked]:bg-[var(--action-neutral-solid-text)]",
            icon: "group-data-[state=checked]:text-[var(--text-primary)]",
          },
        },
      },
    },
    checkbox: {
      slots: {
        base: [
          "rounded-[var(--radius-subcontrol)]",
          "transition-[color,background-color,border-color,box-shadow,opacity] duration-[var(--duration-fast)]",
          "border border-[var(--control-border)] bg-[var(--control-bg)] ring-0 shadow-theme-xs",
          "data-[state=unchecked]:hover:border-[var(--control-border-focus)] data-[state=unchecked]:hover:bg-[var(--surface-muted)]",
          "focus-visible:ring-[3px] focus-visible:ring-[var(--theme-focus-ring-strong)]",
        ].join(" "),
        label: "text-[var(--text-secondary)]",
      },
      variants: {
        color: {
          primary: {
            base: "data-[state=checked]:border-[var(--action-primary-bg)] data-[state=checked]:bg-[var(--action-primary-bg)] data-[state=indeterminate]:border-[var(--action-primary-bg)] data-[state=indeterminate]:bg-[var(--action-primary-bg)]",
            indicator: "bg-[var(--action-primary-bg)] text-[var(--action-primary-text)]",
            icon: "text-[var(--action-primary-text)]",
          },
          secondary: {
            base: "data-[state=checked]:border-[var(--action-secondary-bg)] data-[state=checked]:bg-[var(--action-secondary-bg)] data-[state=indeterminate]:border-[var(--action-secondary-bg)] data-[state=indeterminate]:bg-[var(--action-secondary-bg)]",
            indicator: "bg-[var(--action-secondary-bg)] text-[var(--action-secondary-text)]",
            icon: "text-[var(--action-secondary-text)]",
          },
          success: {
            base: "data-[state=checked]:border-[var(--action-success-bg)] data-[state=checked]:bg-[var(--action-success-bg)] data-[state=indeterminate]:border-[var(--action-success-bg)] data-[state=indeterminate]:bg-[var(--action-success-bg)]",
            indicator: "bg-[var(--action-success-bg)] text-[var(--action-success-text)]",
            icon: "text-[var(--action-success-text)]",
          },
          info: {
            base: "data-[state=checked]:border-[var(--action-info-bg)] data-[state=checked]:bg-[var(--action-info-bg)] data-[state=indeterminate]:border-[var(--action-info-bg)] data-[state=indeterminate]:bg-[var(--action-info-bg)]",
            indicator: "bg-[var(--action-info-bg)] text-[var(--action-info-text)]",
            icon: "text-[var(--action-info-text)]",
          },
          warning: {
            base: "data-[state=checked]:border-[var(--action-warning-bg)] data-[state=checked]:bg-[var(--action-warning-bg)] data-[state=indeterminate]:border-[var(--action-warning-bg)] data-[state=indeterminate]:bg-[var(--action-warning-bg)]",
            indicator: "bg-[var(--action-warning-bg)] text-[var(--action-warning-text)]",
            icon: "text-[var(--action-warning-text)]",
          },
          error: {
            base: "data-[state=checked]:border-[var(--action-danger-bg)] data-[state=checked]:bg-[var(--action-danger-bg)] data-[state=indeterminate]:border-[var(--action-danger-bg)] data-[state=indeterminate]:bg-[var(--action-danger-bg)]",
            indicator: "bg-[var(--action-danger-bg)] text-[var(--action-danger-text)]",
            icon: "text-[var(--action-danger-text)]",
          },
          neutral: {
            base: "data-[state=checked]:border-[var(--action-neutral-solid-bg)] data-[state=checked]:bg-[var(--action-neutral-solid-bg)] data-[state=indeterminate]:border-[var(--action-neutral-solid-bg)] data-[state=indeterminate]:bg-[var(--action-neutral-solid-bg)]",
            indicator: "bg-[var(--action-neutral-solid-bg)] text-[var(--action-neutral-solid-text)]",
            icon: "text-[var(--action-neutral-solid-text)]",
          },
        },
      },
    },

    alert: {
      slots: {
        root: "rounded-[var(--radius-panel)] border p-4",
        title: "font-semibold",
        description: "opacity-100",
      },
      compoundVariants: [
        ...ALERT_COLOR_KEYS.map((color) => ({
          color,
          variant: "soft" as const,
          class: SEMANTIC_ALERT_SOFT[color],
        })),
        ...ALERT_COLOR_KEYS.map((color) => ({
          color,
          variant: "subtle" as const,
          class: SEMANTIC_ALERT_SOFT[color],
        })),
        ...ALERT_COLOR_KEYS.map((color) => ({
          color,
          variant: "outline" as const,
          class: {
            ...SEMANTIC_ALERT_SOFT[color],
            root: `${SEMANTIC_ALERT_SOFT[color].root} !bg-transparent`,
          },
        })),
        ...ALERT_COLOR_KEYS.map((color) => ({
          color,
          variant: "solid" as const,
          class: SEMANTIC_ALERT_SOLID[color],
        })),
      ],
    },
    progress: {
      slots: {
        base: "bg-[var(--surface-muted)]",
      },
      compoundVariants: [
        {
          color: "primary",
          class: {
            indicator: "bg-[var(--action-primary-bg)]",
            steps: "text-[var(--state-primary-soft-text)]",
          },
        },
      ],
    },
    radioGroup: {
      slots: {
        legend: "text-[var(--text-secondary)]",
        label: "text-[var(--text-primary)]",
        description: "text-[var(--text-tertiary)]",
        base: "ring-[var(--control-border)] focus-visible:outline-[var(--theme-focus-ring-strong)]",
      },
      compoundVariants: [
        {
          color: "primary",
          class: {
            base: "focus-visible:outline-[var(--theme-focus-ring-strong)]",
            indicator: "bg-[var(--action-primary-bg)]",
          },
        },
        {
          color: "primary",
          variant: ["card", "table"],
          class: {
            item: "has-data-[state=checked]:border-[var(--state-primary-outline-border)] has-data-[state=checked]:bg-[var(--state-primary-soft-bg)]",
          },
        },
      ],
    },
    tabs: {
      slots: {
        root: "min-w-0 items-start",
        list: "relative flex min-w-0",
        indicator: "absolute",
        trigger: "relative flex cursor-pointer items-center gap-2 font-medium data-[state=inactive]:text-[var(--text-tertiary)] hover:data-[state=inactive]:not-disabled:text-[var(--text-primary)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--theme-focus-ring-strong)]",
        leadingIcon: "shrink-0 transition-colors",
        label: "truncate",
        trailingBadge: "ml-0 shrink-0 rounded-[var(--radius-subcontrol)] px-1.5 py-0.5 text-xs font-medium leading-none",
        content: "mt-4",
      },
      variants: {
        orientation: {
          horizontal: {
            root: "flex-col items-start",
            list: "w-fit max-w-full",
            trigger: "grow-0",
          },
        },
        size: {
          xs: {
            trigger: "h-7 px-2.5 text-xs gap-1.5",
            leadingIcon: "size-3.5",
          },
          sm: {
            trigger: "h-8 px-3 text-xs gap-1.5",
            leadingIcon: "size-4",
          },
          md: {
            trigger: "h-9 px-3.5 text-sm gap-2",
            leadingIcon: "size-4",
          },
          lg: {
            trigger: "h-10 px-4 text-sm gap-2",
            leadingIcon: "size-4",
          },
          xl: {
            trigger: "h-11 px-4 text-base gap-2",
            leadingIcon: "size-5",
          },
        },
        variant: {
          pill: {
            list: "max-w-full gap-1 rounded-[var(--radius-control)] border border-[var(--tabs-pill-tray-border)] bg-[var(--tabs-pill-tray-bg)] p-1",
            indicator: "rounded-[var(--radius-subcontrol)] bg-[var(--tabs-pill-active-bg)] ring-1 ring-inset ring-[var(--tabs-pill-active-ring)] shadow-[var(--tabs-pill-active-shadow)]",
            trigger: "grow-0 shrink-0 rounded-[var(--radius-subcontrol)] hover:data-[state=inactive]:not-disabled:bg-[var(--tabs-pill-hover-bg)]",
          },
        },
      },
      compoundVariants: [
        {
          orientation: "horizontal",
          variant: "pill",
          class: {
            list: "w-fit max-w-full overflow-x-auto overflow-y-hidden",
          },
        },
        {
          orientation: "horizontal",
          variant: "link",
          class: {
            list: "w-fit max-w-full overflow-x-auto overflow-y-hidden border-b-0 shadow-[inset_0_-1px_0_var(--border-structural)] mb-0 gap-6 bg-transparent p-0",
            trigger: "h-12 shrink-0 whitespace-nowrap rounded-none !px-0 in-[[data-slot=list]:not(:has([data-slot=indicator]))]:data-[state=active]:after:bottom-0",
            label: "!overflow-visible !text-clip",
            indicator: "!bottom-0 !h-px !w-[var(--reka-tabs-indicator-size)] !translate-x-[var(--reka-tabs-indicator-position)]",
          },
        },
        {
          color: "primary",
          variant: "pill",
          class: {
            ...PILL_ACTIVE_BASE,
            leadingIcon: "group-data-[state=active]:text-[var(--md-primary)]",
          },
        },
        {
          color: "secondary",
          variant: "pill",
          class: {
            ...PILL_ACTIVE_BASE,
            leadingIcon: "group-data-[state=active]:text-[var(--md-tertiary)]",
          },
        },
        {
          color: "success",
          variant: "pill",
          class: {
            ...PILL_ACTIVE_BASE,
            leadingIcon: "group-data-[state=active]:text-[var(--st-success)]",
          },
        },
        {
          color: "info",
          variant: "pill",
          class: {
            ...PILL_ACTIVE_BASE,
            leadingIcon: "group-data-[state=active]:text-[var(--st-info)]",
          },
        },
        {
          color: "warning",
          variant: "pill",
          class: {
            ...PILL_ACTIVE_BASE,
            leadingIcon: "group-data-[state=active]:text-[var(--st-warning)]",
          },
        },
        {
          color: "error",
          variant: "pill",
          class: {
            ...PILL_ACTIVE_BASE,
            leadingIcon: "group-data-[state=active]:text-[var(--danger-color)]",
          },
        },
        {
          color: "neutral",
          variant: "pill",
          class: {
            ...PILL_ACTIVE_BASE,
            leadingIcon: "group-data-[state=active]:text-[var(--text-primary)]",
          },
        },
        {
          color: "primary",
          variant: "link",
          class: {
            indicator: "bg-[var(--md-primary)]",
            trigger: "data-[state=active]:text-[var(--md-primary)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--theme-focus-ring-strong)]",
          },
        },
        {
          color: "neutral",
          variant: "link",
          class: {
            indicator: "bg-[var(--text-primary)]",
            trigger: "data-[state=active]:text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--theme-focus-ring-strong)]",
          },
        },
      ],
    },
    navigationMenu: {
      compoundVariants: [
        {
          disabled: false,
          active: false,
          variant: "pill",
          class: {
            link: "text-[var(--nav-item-text)] hover:!text-[var(--nav-item-hover-text)] hover:before:!bg-[var(--nav-item-hover-bg)] transition-colors before:!transition-colors",
            linkLeadingIcon: "text-current transition-colors",
          },
        },
        {
          variant: "pill",
          active: true,
          highlight: true,
          class: {
            link: "!text-[var(--nav-item-hover-text)] before:!bg-[var(--nav-item-hover-bg)] before:!border-0 before:!shadow-none hover:!text-[var(--nav-item-hover-text)] hover:before:!bg-[var(--nav-item-hover-bg)]",
            linkLeadingIcon: "!text-current group-hover:!text-current",
            linkTrailingIcon: "!text-current group-hover:!text-current",
          },
        },
        {
          active: true,
          class: {
            childLink: "!text-[var(--nav-item-hover-text)] before:!bg-[var(--nav-item-hover-bg)] before:!border-0 before:!shadow-none hover:!text-[var(--nav-item-hover-text)] hover:before:!bg-[var(--nav-item-hover-bg)]",
          },
        },
      ],
    },
    contextMenu: {
      slots: {
        content: 'z-[60]',
        item: [
          "group relative w-full flex items-center select-none outline-none",
          "before:absolute before:z-[-1] before:inset-px before:rounded-[var(--radius-subcontrol)]",
          "data-disabled:cursor-not-allowed data-disabled:opacity-75",
          "data-highlighted:not-data-disabled:before:!bg-[var(--menu-item-hover-bg)] data-[state=open]:before:!bg-[var(--menu-item-hover-bg)]",
          "data-[state=open]:text-highlighted transition-colors before:transition-colors",
          "p-1.5 text-sm gap-1.5",
        ].join(" "),
      },
      compoundVariants: [
        {
          color: "error",
          active: false,
          class: {
            item: "!text-[var(--state-danger-soft-text)] before:bg-[var(--state-danger-soft-bg)] data-highlighted:!text-[var(--state-danger-soft-text)] data-highlighted:before:!bg-[var(--state-danger-soft-bg-hover)] data-[state=open]:!text-[var(--state-danger-soft-text)] data-[state=open]:before:!bg-[var(--state-danger-soft-bg-hover)]",
            itemLeadingIcon: "!text-[var(--state-danger-soft-text)] group-data-highlighted:!text-[var(--state-danger-soft-text)] group-data-[state=open]:!text-[var(--state-danger-soft-text)]",
          },
        },
      ],
    },
    calendar: {
      slots: {
        cellTrigger: "rounded-[var(--radius-subcontrol)] hover:bg-[var(--menu-item-hover-bg)] data-[selected]:bg-[var(--action-primary-bg)] data-[selected]:text-[var(--action-primary-text)] data-[today]:text-[var(--md-primary)] data-[today]:font-semibold",
      },
    },
    kbd: {
      base: "rounded-[var(--radius-subcontrol)] border border-[var(--border-structural)] bg-[var(--surface-muted)] text-[var(--text-secondary)] ring-0",
    },
    chip: {
      variants: {
        color: {
          primary: "bg-[var(--action-primary-bg)] text-[var(--action-primary-text)]",
          secondary: "bg-[var(--action-secondary-bg)] text-[var(--action-secondary-text)]",
          success: "bg-[var(--action-success-bg)] text-[var(--action-success-text)]",
          info: "bg-[var(--action-info-bg)] text-[var(--action-info-text)]",
          warning: "bg-[var(--action-warning-bg)] text-[var(--action-warning-text)]",
          error: "bg-[var(--action-danger-bg)] text-[var(--action-danger-text)]",
          neutral: "bg-[var(--action-neutral-solid-bg)] text-[var(--action-neutral-solid-text)]",
        },
      },
    },
    slider: {
      slots: {
        track: "bg-[var(--block-high)]",
        thumb: "bg-[var(--surface-default)] ring-2 ring-[var(--action-primary-bg)]",
      },
    },
    avatar: {
      slots: {
        root: "bg-[var(--surface-muted)] text-[var(--text-secondary)] ring-1 ring-inset ring-[var(--border-structural)]",
      },
    },
    accordion: {
      slots: {
        item: "border-b border-[var(--border-structural)]",
        trigger: "text-[var(--text-primary)] hover:text-[var(--md-primary)]",
        body: "text-[var(--text-secondary)]",
      },
    },
    commandPalette: {
      slots: {
        content: "bg-[var(--surface-default)]",
        item: "data-highlighted:not-data-disabled:before:bg-[var(--menu-item-hover-bg)] data-highlighted:not-data-disabled:text-[var(--text-primary)]",
      },
    },
    tree: {
      slots: {
        link: "hover:before:bg-[var(--menu-item-hover-bg)] data-selected:before:bg-[var(--state-primary-soft-bg)] data-selected:text-[var(--state-primary-soft-text)]",
      },
    },
  },
});

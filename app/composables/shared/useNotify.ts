import { getCurrentInstance } from 'vue'

type NotifyType = 'success' | 'error' | 'warning' | 'info'
type ToastController = ReturnType<typeof useToast>
type ToastRecord = Record<string, any>

const toastByApp = new WeakMap<object, ToastController>()

function createFallbackToastController(): ToastController {
  const nuxtApp = tryUseNuxtApp()
  const rawToasts = nuxtApp ? useState<ToastRecord[]>('toasts', () => []) : ref<ToastRecord[]>([])
  const toasts = rawToasts as unknown as ToastController['toasts']
  const add: ToastController['add'] = (toast) => {
    const id = toast.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
    const body = { id, open: true, ...toast } as ToastRecord
    rawToasts.value = [...rawToasts.value.filter(t => t.id !== id), body].slice(-5)
    return body as ReturnType<ToastController['add']>
  }
  const update: ToastController['update'] = (id, toast) => {
    const index = rawToasts.value.findIndex(t => t.id === id)
    if (index === -1) return
    rawToasts.value = rawToasts.value.map((t, i) => (i === index ? { ...t, ...toast, open: true } : t))
  }
  const remove: ToastController['remove'] = (id) => {
    rawToasts.value = rawToasts.value.filter(t => t.id !== id)
  }
  const clear: ToastController['clear'] = () => {
    rawToasts.value = []
  }
  return { toasts, add, update, remove, clear }
}

function resolveToast(): ToastController {
  const nuxtApp = tryUseNuxtApp()
  if (getCurrentInstance()) {
    const toast = useToast()
    if (nuxtApp) toastByApp.set(nuxtApp, toast)
    return toast
  }
  if (nuxtApp) {
    const cached = toastByApp.get(nuxtApp)
    if (cached) return cached
  }
  return createFallbackToastController()
}

const notifyConfig = {
  success: {
    icon: 'lucide:check-circle',
    color: 'success',
    duration: 3600,
  },
  error: {
    icon: 'lucide:x-circle',
    color: 'error',
    duration: 6000,
  },
  warning: {
    icon: 'lucide:alert-triangle',
    color: 'warning',
    duration: 6000,
  },
  info: {
    icon: 'lucide:info',
    color: 'info',
    duration: 3600,
  },
} as const

export function useNotify() {
  const initialToast = getCurrentInstance() ? resolveToast() : null
  const getToast = () => initialToast ?? resolveToast()

  function hasOpenOverlay() {
    if (document.querySelector('[data-vaul-overlay]')) return true
    if (document.querySelector('[role="dialog"][data-state="open"]')) return true
    if (document.body.style.overflow === 'hidden') return true
    return false
  }

  function waitForCleanBody(): Promise<void> {
    if (typeof document === 'undefined') return Promise.resolve()
    if (!hasOpenOverlay()) return Promise.resolve()

    return new Promise((resolve) => {
      let settled = false
      const finish = () => {
        if (settled) return
        settled = true
        observer.disconnect()
        clearTimeout(timeout)
        resolve()
      }

      const observer = new MutationObserver(() => {
        if (!hasOpenOverlay()) finish()
      })

      observer.observe(document.body, {
        attributes: true,
        attributeFilter: ['data-state', 'style'],
        childList: true,
        subtree: true,
      })

      const timeout = setTimeout(() => finish(), 500)
    })
  }

  async function show(type: NotifyType, title: string, description?: string) {
    await nextTick()
    await waitForCleanBody()
    const config = notifyConfig[type]
    getToast().add({
      title,
      ...(description === undefined ? {} : { description }),
      icon: config.icon,
      color: config.color,
      duration: config.duration,
      progress: {
        color: config.color,
      },
    })
  }

  function success(title: string, description?: string) {
    return show('success', title, description)
  }

  function error(title: string, description?: string) {
    return show('error', title, description)
  }

  function warning(title: string, description?: string) {
    return show('warning', title, description)
  }

  function info(title: string, description?: string) {
    return show('info', title, description)
  }

  function dismiss() {
    const toast = getToast()
    toast.toasts.value[0]?.id && toast.remove(toast.toasts.value[0].id)
  }

  const fallbackState = initialToast ? initialToast.toasts : resolveToast().toasts

  return {
    current: computed(() => getToast().toasts.value[0] ?? null),
    toasts: fallbackState,
    show,
    success,
    error,
    warning,
    info,
    dismiss,
    clear: () => getToast().clear(),
  }
}

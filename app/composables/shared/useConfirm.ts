import type { ConfirmOptions } from '~/types/ui';

type ConfirmStateOptions = Required<Pick<ConfirmOptions, 'title' | 'content' | 'confirmText' | 'cancelText'>> &
  Omit<ConfirmOptions, 'title' | 'content' | 'confirmText' | 'cancelText'>;

const defaultOptions: ConfirmStateOptions = {
  title: "Confirm",
  content: "",
  confirmText: "Confirm",
  cancelText: "Cancel",
};

const confirmResolvers = new WeakMap<object, (value: boolean) => void>();

export function useConfirm() {
  const nuxtApp = useNuxtApp();
  const isVisible = useState<boolean>("confirm:visible", () => false);
  const options = useState<ConfirmStateOptions>("confirm:options", () => ({ ...defaultOptions }));

  const finish = (value: boolean) => {
    const resolve = confirmResolvers.get(nuxtApp);
    confirmResolvers.delete(nuxtApp);
    isVisible.value = false;
    resolve?.(value);
  };

  const confirm = (opts: ConfirmOptions): Promise<boolean> => {
    const previousResolve = confirmResolvers.get(nuxtApp);
    if (previousResolve) {
      confirmResolvers.delete(nuxtApp);
      previousResolve(false);
    }

    options.value = {
      ...defaultOptions,
      ...opts,
    };
    isVisible.value = true;

    return new Promise((resolve) => {
      confirmResolvers.set(nuxtApp, resolve);
    });
  };

  const onConfirm = () => {
    finish(true);
  };

  const onCancel = () => {
    finish(false);
  };

  return {
    confirm,
    isVisible,
    options,
    onConfirm,
    onCancel,
  };
}

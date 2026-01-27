import { useState, useEffect, useCallback } from 'react';
import { toastStore, toast as toastFn, Toast, ToastOptions } from '../lib/toast';

/**
 * Hook to subscribe to toast notifications
 */
export function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    const unsubscribe = toastStore.subscribe(setToasts);
    return unsubscribe;
  }, []);

  const dismiss = useCallback((id: string) => {
    toastStore.dismiss(id);
  }, []);

  const dismissAll = useCallback(() => {
    toastStore.dismissAll();
  }, []);

  return { toasts, dismiss, dismissAll };
}

/**
 * Hook to create toast notifications
 */
export function useToast() {
  const success = useCallback((options: ToastOptions | string) => {
    return toastFn.success(options);
  }, []);

  const error = useCallback((options: ToastOptions | string) => {
    return toastFn.error(options);
  }, []);

  const warning = useCallback((options: ToastOptions | string) => {
    return toastFn.warning(options);
  }, []);

  const info = useCallback((options: ToastOptions | string) => {
    return toastFn.info(options);
  }, []);

  const dismiss = useCallback((id: string) => {
    toastFn.dismiss(id);
  }, []);

  const dismissAll = useCallback(() => {
    toastFn.dismissAll();
  }, []);

  return {
    success,
    error,
    warning,
    info,
    dismiss,
    dismissAll,
  };
}

// Re-export the toast function for direct use
export { toast } from '../lib/toast';



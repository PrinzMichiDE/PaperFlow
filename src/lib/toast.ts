/**
 * Toast Notification System
 * A centralized toast store with pub/sub pattern for notifications
 */

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface Toast {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
  duration?: number;
  dismissible?: boolean;
}

export interface ToastOptions {
  title: string;
  message?: string;
  duration?: number;
  dismissible?: boolean;
}

type ToastListener = (toasts: Toast[]) => void;

class ToastStore {
  private toasts: Toast[] = [];
  private listeners: Set<ToastListener> = new Set();
  private idCounter = 0;

  private generateId(): string {
    return `toast-${++this.idCounter}-${Date.now()}`;
  }

  private notify(): void {
    this.listeners.forEach((listener) => listener([...this.toasts]));
  }

  subscribe(listener: ToastListener): () => void {
    this.listeners.add(listener);
    // Immediately call with current state
    listener([...this.toasts]);
    
    return () => {
      this.listeners.delete(listener);
    };
  }

  add(type: ToastType, options: ToastOptions): string {
    const id = this.generateId();
    const toast: Toast = {
      id,
      type,
      title: options.title,
      message: options.message,
      duration: options.duration ?? this.getDefaultDuration(type),
      dismissible: options.dismissible ?? true,
    };

    this.toasts = [...this.toasts, toast];
    this.notify();

    // Auto-dismiss if duration is set
    if (toast.duration && toast.duration > 0) {
      setTimeout(() => {
        this.dismiss(id);
      }, toast.duration);
    }

    return id;
  }

  private getDefaultDuration(type: ToastType): number {
    switch (type) {
      case 'error':
        return 8000; // Errors stay longer
      case 'warning':
        return 6000;
      case 'success':
        return 4000;
      case 'info':
      default:
        return 5000;
    }
  }

  dismiss(id: string): void {
    this.toasts = this.toasts.filter((t) => t.id !== id);
    this.notify();
  }

  dismissAll(): void {
    this.toasts = [];
    this.notify();
  }

  getToasts(): Toast[] {
    return [...this.toasts];
  }
}

// Singleton instance
export const toastStore = new ToastStore();

// Convenience functions
export const toast = {
  success: (options: ToastOptions | string) => {
    const opts = typeof options === 'string' ? { title: options } : options;
    return toastStore.add('success', opts);
  },
  error: (options: ToastOptions | string) => {
    const opts = typeof options === 'string' ? { title: options } : options;
    return toastStore.add('error', opts);
  },
  warning: (options: ToastOptions | string) => {
    const opts = typeof options === 'string' ? { title: options } : options;
    return toastStore.add('warning', opts);
  },
  info: (options: ToastOptions | string) => {
    const opts = typeof options === 'string' ? { title: options } : options;
    return toastStore.add('info', opts);
  },
  dismiss: (id: string) => toastStore.dismiss(id),
  dismissAll: () => toastStore.dismissAll(),
};



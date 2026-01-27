import { useEffect, useState } from 'react';
import { X, CheckCircle, AlertCircle, AlertTriangle, Info } from 'lucide-react';
import { cn } from '../../lib/utils';
import type { Toast as ToastType, ToastType as ToastVariant } from '../../lib/toast';

interface ToastProps {
  toast: ToastType;
  onDismiss: (id: string) => void;
}

const icons: Record<ToastVariant, typeof CheckCircle> = {
  success: CheckCircle,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
};

const styles: Record<ToastVariant, string> = {
  success: 'bg-success-500/10 border-success-500/30 text-success-400',
  error: 'bg-error-500/10 border-error-500/30 text-error-400',
  warning: 'bg-warning-500/10 border-warning-500/30 text-warning-400',
  info: 'bg-primary-500/10 border-primary-500/30 text-primary-400',
};

const iconStyles: Record<ToastVariant, string> = {
  success: 'text-success-400',
  error: 'text-error-400',
  warning: 'text-warning-400',
  info: 'text-primary-400',
};

const progressStyles: Record<ToastVariant, string> = {
  success: 'bg-success-500',
  error: 'bg-error-500',
  warning: 'bg-warning-500',
  info: 'bg-primary-500',
};

export default function Toast({ toast, onDismiss }: ToastProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [progress, setProgress] = useState(100);

  const Icon = icons[toast.type];
  const duration = toast.duration || 5000;

  useEffect(() => {
    // Animate in
    requestAnimationFrame(() => {
      setIsVisible(true);
    });

    // Progress bar animation
    if (duration > 0) {
      const startTime = Date.now();
      const interval = setInterval(() => {
        const elapsed = Date.now() - startTime;
        const remaining = Math.max(0, 100 - (elapsed / duration) * 100);
        setProgress(remaining);
        
        if (remaining <= 0) {
          clearInterval(interval);
        }
      }, 50);

      return () => clearInterval(interval);
    }
  }, [duration]);

  const handleDismiss = () => {
    setIsLeaving(true);
    setTimeout(() => {
      onDismiss(toast.id);
    }, 200);
  };

  // Handle Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && toast.dismissible) {
        handleDismiss();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toast.dismissible]);

  return (
    <div
      role="alert"
      aria-live={toast.type === 'error' ? 'assertive' : 'polite'}
      aria-atomic="true"
      className={cn(
        // Base styles
        'relative w-full max-w-sm overflow-hidden',
        'rounded-xl border backdrop-blur-xl',
        'shadow-xl shadow-black/20',
        'transition-all duration-200 ease-out',
        // Variant styles
        styles[toast.type],
        // Animation states
        isVisible && !isLeaving
          ? 'translate-x-0 opacity-100'
          : 'translate-x-full opacity-0',
      )}
    >
      <div className="flex items-start gap-3 p-4">
        {/* Icon */}
        <div className={cn('flex-shrink-0 mt-0.5', iconStyles[toast.type])}>
          <Icon className="w-5 h-5" />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-dark-text">
            {toast.title}
          </p>
          {toast.message && (
            <p className="mt-1 text-sm text-dark-textMuted">
              {toast.message}
            </p>
          )}
        </div>

        {/* Dismiss button */}
        {toast.dismissible && (
          <button
            onClick={handleDismiss}
            className={cn(
              'flex-shrink-0 p-1 rounded-lg',
              'text-dark-textMuted hover:text-dark-text',
              'hover:bg-dark-surface/50',
              'transition-colors duration-150',
              'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500',
            )}
            aria-label="Benachrichtigung schließen"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Progress bar */}
      {duration > 0 && (
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-dark-surface/30">
          <div
            className={cn(
              'h-full transition-all duration-100 ease-linear',
              progressStyles[toast.type],
            )}
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
    </div>
  );
}



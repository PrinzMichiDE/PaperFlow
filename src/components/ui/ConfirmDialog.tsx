import { ReactNode, useCallback, useState } from 'react';
import { AlertTriangle, Trash2, Info, HelpCircle } from 'lucide-react';
import { LucideIcon } from 'lucide-react';
import Dialog, { DialogFooter } from './Dialog';
import Button from './Button';

type DialogVariant = 'danger' | 'warning' | 'info' | 'confirm' | 'default';

interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: DialogVariant;
  icon?: LucideIcon;
  loading?: boolean;
  children?: ReactNode;
}

const variantConfig: Record<DialogVariant, {
  icon: LucideIcon;
  iconBg: string;
  iconColor: string;
  confirmVariant: 'danger' | 'primary' | 'success';
}> = {
  danger: {
    icon: Trash2,
    iconBg: 'bg-error-500/10',
    iconColor: 'text-error-400',
    confirmVariant: 'danger',
  },
  warning: {
    icon: AlertTriangle,
    iconBg: 'bg-warning-500/10',
    iconColor: 'text-warning-400',
    confirmVariant: 'primary',
  },
  info: {
    icon: Info,
    iconBg: 'bg-primary-500/10',
    iconColor: 'text-primary-400',
    confirmVariant: 'primary',
  },
  confirm: {
    icon: HelpCircle,
    iconBg: 'bg-primary-500/10',
    iconColor: 'text-primary-400',
    confirmVariant: 'primary',
  },
  default: {
    icon: Info,
    iconBg: 'bg-primary-500/10',
    iconColor: 'text-primary-400',
    confirmVariant: 'primary',
  },
};

/**
 * ConfirmDialog - Confirmation modal for destructive or important actions
 */
export default function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Bestätigen',
  cancelLabel = 'Abbrechen',
  variant = 'confirm',
  icon: CustomIcon,
  loading: externalLoading,
  children,
}: ConfirmDialogProps) {
  const [isLoading, setIsLoading] = useState(false);
  const config = variantConfig[variant];
  const Icon = CustomIcon || config.icon;
  const loading = externalLoading ?? isLoading;

  const handleConfirm = useCallback(async () => {
    setIsLoading(true);
    try {
      await onConfirm();
      onClose();
    } catch (error) {
      console.error('Confirmation action failed:', error);
    } finally {
      setIsLoading(false);
    }
  }, [onConfirm, onClose]);

  return (
    <Dialog
      isOpen={isOpen}
      onClose={loading ? () => {} : onClose}
      size="sm"
      showCloseButton={!loading}
    >
      <div className="text-center">
        {/* Icon */}
        <div className={`mx-auto w-14 h-14 rounded-full ${config.iconBg} flex items-center justify-center mb-4`}>
          <Icon className={`w-7 h-7 ${config.iconColor}`} aria-hidden="true" />
        </div>

        {/* Title */}
        <h3 className="text-lg font-semibold text-dark-text mb-2">
          {title}
        </h3>

        {/* Description */}
        {description && (
          <p className="text-sm text-dark-textMuted mb-4">
            {description}
          </p>
        )}

        {/* Custom content */}
        {children}
      </div>

      <DialogFooter className="justify-center">
        <Button
          variant="secondary"
          onClick={onClose}
          disabled={loading}
        >
          {cancelLabel}
        </Button>
        <Button
          variant={config.confirmVariant}
          onClick={handleConfirm}
          loading={loading}
          glow
        >
          {confirmLabel}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

/**
 * Hook to manage confirm dialog state
 */
export function useConfirmDialog() {
  const [isOpen, setIsOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<(() => void | Promise<void>) | null>(null);
  const [config, setConfig] = useState<Partial<ConfirmDialogProps>>({});

  const confirm = useCallback(
    (options: {
      title: string;
      description?: string;
      variant?: DialogVariant;
      confirmLabel?: string;
      cancelLabel?: string;
      customContent?: ReactNode;
      onConfirm: () => void | Promise<void>;
    }) => {
      setConfig({
        title: options.title,
        description: options.description,
        variant: options.variant,
        confirmLabel: options.confirmLabel,
        cancelLabel: options.cancelLabel,
        children: options.customContent,
      });
      setPendingAction(() => options.onConfirm);
      setIsOpen(true);
    },
    []
  );

  const close = useCallback(() => {
    setIsOpen(false);
    setPendingAction(null);
  }, []);

  const handleConfirm = useCallback(async () => {
    if (pendingAction) {
      await pendingAction();
    }
  }, [pendingAction]);

  return {
    isOpen,
    confirm,
    close,
    dialogProps: {
      isOpen,
      onClose: close,
      onConfirm: handleConfirm,
      ...config,
    } as ConfirmDialogProps,
  };
}



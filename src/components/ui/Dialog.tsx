import { ReactNode, useEffect, useRef, useCallback } from 'react';
import { Dialog as FluentDialog, DialogSurface, DialogTitle, DialogBody, DialogActions, DialogContent } from '@fluentui/react-components';
import { Dismiss24Regular } from '@fluentui/react-icons';
import { cn } from '../../lib/utils';
import { useFocusTrap } from '../../hooks/useKeyboardShortcuts';
import Button from './Button';

interface DialogProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showCloseButton?: boolean;
  closeOnBackdrop?: boolean;
  closeOnEscape?: boolean;
  className?: string;
}

const sizeStyles = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
};

/**
 * Dialog - Modal dialog component with accessibility support
 */
export default function Dialog({
  isOpen,
  onClose,
  title,
  description,
  children,
  size = 'md',
  showCloseButton = true,
  closeOnBackdrop = true,
  closeOnEscape = true,
  className,
}: DialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  // Handle focus trap
  useFocusTrap(dialogRef, isOpen);

  // Handle escape key
  useEffect(() => {
    if (!isOpen || !closeOnEscape) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeOnEscape, onClose]);

  if (!isOpen) return null;

  return (
    <FluentDialog open={isOpen} onOpenChange={(_, data) => !data.open && onClose()}>
      <DialogSurface className={cn(sizeStyles[size], className)} data-fluent-component="true">
        <DialogBody>
          {(title || showCloseButton) && (
            <DialogTitle
              action={
                showCloseButton ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={onClose}
                    ariaLabel="Dialog schließen"
                    className="!min-w-0 !p-2"
                  >
                    <Dismiss24Regular />
                  </Button>
                ) : undefined
              }
            >
              {title}
            </DialogTitle>
          )}
          {description && <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{description}</p>}
          <DialogContent>
            {children}
          </DialogContent>
        </DialogBody>
      </DialogSurface>
    </FluentDialog>
  );
}

/**
 * DialogFooter - Actions section for dialog
 */
export function DialogFooter({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <DialogActions className={cn(className)}>
      {children}
    </DialogActions>
  );
}

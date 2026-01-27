import { HTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

interface SpinnerProps extends HTMLAttributes<HTMLDivElement> {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'primary' | 'white' | 'success' | 'warning' | 'error';
}

const sizeStyles = {
  xs: 'w-3 h-3 border',
  sm: 'w-4 h-4 border-2',
  md: 'w-6 h-6 border-2',
  lg: 'w-8 h-8 border-[3px]',
  xl: 'w-12 h-12 border-[3px]',
};

const variantStyles = {
  primary: 'border-primary-500/30 border-t-primary-500',
  white: 'border-white/30 border-t-white',
  success: 'border-success-500/30 border-t-success-500',
  warning: 'border-warning-500/30 border-t-warning-500',
  error: 'border-error-500/30 border-t-error-500',
};

export default function Spinner({
  size = 'md',
  variant = 'primary',
  className,
  ...props
}: SpinnerProps) {
  return (
    <div
      className={cn(
        'animate-spin rounded-full',
        sizeStyles[size],
        variantStyles[variant],
        className
      )}
      role="status"
      aria-label="Laden..."
      {...props}
    >
      <span className="sr-only">Laden...</span>
    </div>
  );
}

import { InputHTMLAttributes, ReactNode } from 'react';
import { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/utils';
import Icon from './Icon';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  icon?: LucideIcon;
  iconPosition?: 'left' | 'right';
  fullWidth?: boolean;
}

export default function Input({
  label,
  error,
  helperText,
  icon: IconComponent,
  iconPosition = 'left',
  fullWidth = true,
  className,
  id,
  ...props
}: InputProps) {
  const inputId = id || `input-${label?.toLowerCase().replace(/\s+/g, '-')}`;
  const hasError = !!error;

  return (
    <div className={cn('space-y-1.5', fullWidth && 'w-full')}>
      {label && (
        <label
          htmlFor={inputId}
          className="block text-sm font-medium text-dark-text"
        >
          {label}
        </label>
      )}
      <div className="relative">
        {IconComponent && iconPosition === 'left' && (
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-dark-textMuted">
            <Icon icon={IconComponent} size="sm" />
          </div>
        )}
        <input
          id={inputId}
          className={cn(
            'w-full rounded-md border bg-dark-bg px-3 py-2 text-dark-text',
            'placeholder:text-dark-textSubtle',
            'focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 focus:ring-offset-dark-bg',
            'transition-all duration-200',
            IconComponent && iconPosition === 'left' && 'pl-9',
            IconComponent && iconPosition === 'right' && 'pr-9',
            hasError
              ? 'border-error-500 focus:border-error-500 focus:ring-error-500'
              : 'border-dark-border focus:border-primary-500',
            'disabled:opacity-50 disabled:cursor-not-allowed',
            className
          )}
          aria-invalid={hasError}
          aria-describedby={
            error ? `${inputId}-error` : helperText ? `${inputId}-helper` : undefined
          }
          {...props}
        />
        {IconComponent && iconPosition === 'right' && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2 text-dark-textMuted">
            <Icon icon={IconComponent} size="sm" />
          </div>
        )}
      </div>
      {error && (
        <p
          id={`${inputId}-error`}
          className="text-sm text-error-500"
          role="alert"
        >
          {error}
        </p>
      )}
      {helperText && !error && (
        <p
          id={`${inputId}-helper`}
          className="text-sm text-dark-textMuted"
        >
          {helperText}
        </p>
      )}
    </div>
  );
}

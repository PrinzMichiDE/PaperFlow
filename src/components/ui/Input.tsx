import { InputHTMLAttributes, forwardRef } from 'react';
import { Input as FluentInput, Field, FieldProps } from '@fluentui/react-components';
import { LucideIcon, Check, AlertCircle } from 'lucide-react';
import { cn } from '../../lib/utils';
import Icon from './Icon';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  icon?: LucideIcon;
  iconPosition?: 'left' | 'right';
  fullWidth?: boolean;
  isValid?: boolean;
  showValidationIcon?: boolean;
}

const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    label,
    error,
    helperText,
    icon: IconComponent,
    iconPosition = 'left',
    fullWidth = true,
    isValid,
    showValidationIcon = true,
    className,
    id,
    required,
    ...props
  },
  ref
) {
  const inputId = id || `input-${label?.toLowerCase().replace(/\s+/g, '-')}`;
  const hasError = !!error;
  const showSuccess = isValid && showValidationIcon && !hasError;

  const fieldProps: FieldProps = {
    label: label ? { children: label, required } : undefined,
    validationMessage: error ? { children: error } : undefined,
    hint: helperText && !error ? helperText : undefined,
    validationState: hasError ? 'error' : showSuccess ? 'success' : 'none',
  };

  return (
    <Field {...fieldProps} className={cn(fullWidth && 'w-full')}>
      <div className="relative">
        {IconComponent && iconPosition === 'left' && (
          <div 
            className={cn(
              "absolute left-3 top-1/2 -translate-y-1/2 z-10 pointer-events-none",
              hasError 
                ? "text-error-500" 
                : showSuccess 
                  ? "text-success-500" 
                  : "text-gray-400"
            )}
            aria-hidden="true"
          >
            <Icon icon={IconComponent} size="sm" />
          </div>
        )}
        <FluentInput
          ref={ref}
          id={inputId}
          className={cn(
            IconComponent && iconPosition === 'left' && 'pl-10',
            IconComponent && iconPosition === 'right' && 'pr-10',
            showValidationIcon && (hasError || showSuccess) && 'pr-10',
            className
          )}
          data-fluent-component="true"
          {...props}
        />
        {IconComponent && iconPosition === 'right' && !showValidationIcon && (
          <div 
            className={cn(
              "absolute right-3 top-1/2 -translate-y-1/2 z-10 pointer-events-none",
              hasError 
                ? "text-error-500" 
                : showSuccess 
                  ? "text-success-500" 
                  : "text-gray-400"
            )}
            aria-hidden="true"
          >
            <Icon icon={IconComponent} size="sm" />
          </div>
        )}
        {showValidationIcon && hasError && (
          <div 
            className="absolute right-3 top-1/2 -translate-y-1/2 z-10 pointer-events-none text-error-500"
            aria-hidden="true"
          >
            <Icon icon={AlertCircle} size="sm" />
          </div>
        )}
        {showValidationIcon && showSuccess && (
          <div 
            className="absolute right-3 top-1/2 -translate-y-1/2 z-10 pointer-events-none text-success-500"
            aria-hidden="true"
          >
            <Icon icon={Check} size="sm" />
          </div>
        )}
      </div>
    </Field>
  );
});

export default Input;

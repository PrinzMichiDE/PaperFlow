import { ButtonHTMLAttributes, ReactNode, forwardRef } from 'react';
import { Button as FluentButton, ButtonProps as FluentButtonProps } from '@fluentui/react-components';
import { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/utils';
import Icon from './Icon';
import Spinner from './Spinner';

interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'size'> {
  variant?: 'primary' | 'secondary' | 'success' | 'danger' | 'ghost' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  icon?: LucideIcon;
  iconPosition?: 'left' | 'right';
  fullWidth?: boolean;
  loading?: boolean;
  glow?: boolean;
  /** Screen reader label for icon-only buttons */
  ariaLabel?: string;
  children: ReactNode;
}

const variantMap: Record<string, FluentButtonProps['appearance']> = {
  primary: 'primary',
  secondary: 'secondary',
  success: 'primary', // Fluent doesn't have success, use primary with custom styling
  danger: 'primary', // Fluent doesn't have danger, use primary with custom styling
  ghost: 'subtle',
  outline: 'outline',
};

const sizeMap: Record<string, FluentButtonProps['size']> = {
  sm: 'small',
  md: 'medium',
  lg: 'large',
};

const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    icon: IconComponent,
    iconPosition = 'left',
    fullWidth = false,
    loading = false,
    glow = false,
    ariaLabel,
    disabled,
    className,
    children,
    ...props
  },
  ref
) {
  const isDisabled = disabled || loading;
  const fluentAppearance = variantMap[variant] || 'primary';
  const fluentSize = sizeMap[size] || 'medium';

  // Custom styling for success/danger variants
  const customVariantStyles = {
    success: variant === 'success' ? 'bg-success-600 hover:bg-success-500 active:bg-success-700' : '',
    danger: variant === 'danger' ? 'bg-error-600 hover:bg-error-500 active:bg-error-700' : '',
  };

  return (
    <FluentButton
      ref={ref}
      appearance={fluentAppearance}
      size={fluentSize}
      disabled={isDisabled}
      className={cn(
        fullWidth && 'w-full',
        glow && 'shadow-lg',
        customVariantStyles.success,
        customVariantStyles.danger,
        className
      )}
      aria-busy={loading}
      aria-disabled={isDisabled}
      aria-label={ariaLabel}
      data-fluent-component="true"
      {...props}
    >
      {loading ? (
        <>
          <Spinner size="sm" aria-hidden="true" />
          <span>{children}</span>
          <span className="sr-only">Wird geladen...</span>
        </>
      ) : (
        <>
          {IconComponent && iconPosition === 'left' && (
            <Icon icon={IconComponent} size={size === 'sm' ? 'sm' : 'md'} aria-hidden="true" />
          )}
          <span>{children}</span>
          {IconComponent && iconPosition === 'right' && (
            <Icon icon={IconComponent} size={size === 'sm' ? 'sm' : 'md'} aria-hidden="true" />
          )}
        </>
      )}
    </FluentButton>
  );
});

export default Button;

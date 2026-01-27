import { HTMLAttributes, ReactNode } from 'react';
import { Badge as FluentBadge } from '@fluentui/react-components';
import { cn } from '../../lib/utils';

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'secondary' | 'success' | 'warning' | 'error' | 'info' | 'gradient';
  size?: 'sm' | 'md' | 'lg';
  dot?: boolean;
  children: ReactNode;
}

const variantMap: Record<string, 'filled' | 'outlined' | 'tint' | 'ghost'> = {
  default: 'filled',
  secondary: 'outlined',
  success: 'filled',
  warning: 'filled',
  error: 'filled',
  info: 'filled',
  gradient: 'filled',
};

const colorMap: Record<string, 'brand' | 'danger' | 'important' | 'informative' | 'severe' | 'subtle' | 'success' | 'warning'> = {
  default: 'subtle',
  secondary: 'subtle',
  success: 'success',
  warning: 'warning',
  error: 'danger',
  info: 'brand',
  gradient: 'brand',
};

export default function Badge({
  variant = 'default',
  size = 'md',
  dot = false,
  className,
  children,
  ...props
}: BadgeProps) {
  const fluentAppearance = variantMap[variant] || 'filled';
  const fluentColor = colorMap[variant] || 'subtle';

  return (
    <FluentBadge
      appearance={fluentAppearance}
      color={fluentColor}
      size={size === 'sm' ? 'tiny' : size === 'lg' ? 'large' : 'medium'}
      className={cn(dot && 'flex items-center gap-1', className)}
      data-fluent-component="true"
      {...props}
    >
      {dot && <span className="w-1.5 h-1.5 rounded-full bg-current" />}
      {children}
    </FluentBadge>
  );
}

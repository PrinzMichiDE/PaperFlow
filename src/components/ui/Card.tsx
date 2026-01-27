import { HTMLAttributes, ReactNode } from 'react';
import { Card as FluentCard } from '@fluentui/react-components';
import { cn } from '../../lib/utils';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'glass' | 'gradient' | 'outlined';
  padding?: 'none' | 'sm' | 'md' | 'lg' | 'xl';
  clickable?: boolean;
  glow?: boolean;
  animate?: boolean;
  children: ReactNode;
}

const paddingStyles = {
  none: '',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
  xl: 'p-8',
};

export default function Card({
  variant = 'default',
  padding = 'md',
  clickable = false,
  glow = false,
  animate = false,
  className,
  children,
  ...props
}: CardProps) {
  return (
    <FluentCard
      className={cn(
        paddingStyles[padding],
        clickable && 'cursor-pointer hover:shadow-md transition-all',
        animate && 'animate-fadeInUp',
        className
      )}
      data-fluent-component="true"
      {...props}
    >
      {children}
    </FluentCard>
  );
}

// Sub-components for better structure
interface CardHeaderProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

export function CardHeader({ className, children, ...props }: CardHeaderProps) {
  return (
    <div
      className={cn(
        'flex items-center justify-between',
        'pb-4 mb-4',
        'border-b border-gray-200 dark:border-gray-800',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

interface CardTitleProps extends HTMLAttributes<HTMLHeadingElement> {
  children: ReactNode;
}

export function CardTitle({ className, children, ...props }: CardTitleProps) {
  return (
    <h3
      className={cn(
        'text-lg font-semibold text-gray-900 dark:text-gray-50',
        'tracking-tight',
        className
      )}
      {...props}
    >
      {children}
    </h3>
  );
}

interface CardContentProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

export function CardContent({ className, children, ...props }: CardContentProps) {
  return (
    <div className={cn('text-gray-600 dark:text-gray-400', className)} {...props}>
      {children}
    </div>
  );
}

interface CardFooterProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

export function CardFooter({ className, children, ...props }: CardFooterProps) {
  return (
    <div
      className={cn(
        'flex items-center gap-3',
        'pt-4 mt-4',
        'border-t border-gray-200 dark:border-gray-800',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

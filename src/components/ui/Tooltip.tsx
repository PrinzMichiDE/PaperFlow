import { HTMLAttributes, ReactNode } from 'react';
import { Tooltip as FluentTooltip } from '@fluentui/react-components';
import { cn } from '../../lib/utils';

interface TooltipProps extends HTMLAttributes<HTMLDivElement> {
  content: ReactNode;
  position?: 'top' | 'bottom' | 'left' | 'right';
  delay?: number;
  children: ReactNode;
}

const positionMap: Record<string, 'above' | 'below' | 'before' | 'after'> = {
  top: 'above',
  bottom: 'below',
  left: 'before',
  right: 'after',
};

/**
 * Tooltip - Shows contextual information on hover/focus
 * Accessible: supports keyboard focus and screen readers
 */
export default function Tooltip({
  content,
  position = 'top',
  delay = 200,
  children,
  className,
}: TooltipProps) {
  return (
    <FluentTooltip
      content={content}
      positioning={positionMap[position] || 'above'}
      relationship="label"
      withArrow
      data-fluent-component="true"
    >
      <div className={cn('inline-block', className)}>
        {children}
      </div>
    </FluentTooltip>
  );
}

/**
 * HelpText - Inline help text with optional tooltip icon
 */
interface HelpTextProps {
  children: ReactNode;
  className?: string;
}

export function HelpText({ children, className }: HelpTextProps) {
  return (
    <p className={cn('text-xs text-gray-600 dark:text-gray-400', className)}>
      {children}
    </p>
  );
}

/**
 * InfoTooltip - Icon with tooltip for contextual help
 */
interface InfoTooltipProps {
  content: ReactNode;
  position?: 'top' | 'bottom' | 'left' | 'right';
  className?: string;
}

export function InfoTooltip({ content, position = 'top', className }: InfoTooltipProps) {
  return (
    <Tooltip content={content} position={position}>
      <button
        type="button"
        className={cn(
          'inline-flex items-center justify-center',
          'w-5 h-5 rounded-full',
          'bg-gray-100 dark:bg-gray-800 border border-gray-300 dark:border-gray-600',
          'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100',
          'transition-colors duration-200',
          'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500',
          className
        )}
        aria-label="Mehr Informationen"
      >
        <svg 
          className="w-3 h-3" 
          fill="none" 
          viewBox="0 0 24 24" 
          stroke="currentColor"
          aria-hidden="true"
        >
          <path 
            strokeLinecap="round" 
            strokeLinejoin="round" 
            strokeWidth={2} 
            d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" 
          />
        </svg>
      </button>
    </Tooltip>
  );
}

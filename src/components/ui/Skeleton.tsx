import { HTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  /** Predefined skeleton variants */
  variant?: 'text' | 'circular' | 'rectangular' | 'card';
  /** Width of the skeleton (CSS value) */
  width?: string | number;
  /** Height of the skeleton (CSS value) */
  height?: string | number;
  /** Enable shimmer animation */
  animate?: boolean;
}

/**
 * Skeleton - Loading placeholder component
 */
export default function Skeleton({
  variant = 'rectangular',
  width,
  height,
  animate = true,
  className,
  ...props
}: SkeletonProps) {
  const variantStyles = {
    text: 'h-4 rounded',
    circular: 'rounded-full aspect-square',
    rectangular: 'rounded-xl',
    card: 'rounded-none min-h-[200px]',
  };

  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Wird geladen..."
      className={cn(
        // Base styles
        'bg-dark-surface/60',
        'overflow-hidden',
        // Animation
        animate && 'relative before:absolute before:inset-0 before:bg-gradient-to-r before:from-transparent before:via-dark-surfaceHover/50 before:to-transparent before:-translate-x-full before:animate-shimmer',
        // Variant styles
        variantStyles[variant],
        className
      )}
      style={{
        width: typeof width === 'number' ? `${width}px` : width,
        height: typeof height === 'number' ? `${height}px` : height,
      }}
      {...props}
    >
      <span className="sr-only">Inhalt wird geladen...</span>
    </div>
  );
}

/**
 * SkeletonText - Multiple lines of skeleton text
 */
export function SkeletonText({
  lines = 3,
  className,
}: {
  lines?: number;
  className?: string;
}) {
  return (
    <div 
      className={cn('space-y-2', className)} 
      role="status" 
      aria-busy="true"
      aria-label="Text wird geladen..."
    >
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          variant="text"
          className={cn(
            'h-4',
            // Last line is shorter
            i === lines - 1 && 'w-3/4'
          )}
        />
      ))}
      <span className="sr-only">Inhalt wird geladen...</span>
    </div>
  );
}

/**
 * SkeletonCard - Profile/Card skeleton
 */
export function SkeletonCard({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'p-6 rounded-none',
        'bg-dark-surface/40',
        'border border-dark-border/30',
        'space-y-4',
        className
      )}
      role="status"
      aria-busy="true"
      aria-label="Karte wird geladen..."
    >
      {/* Header */}
      <div className="flex items-center gap-4">
        <Skeleton variant="circular" width={48} height={48} />
        <div className="flex-1 space-y-2">
          <Skeleton variant="text" width="60%" />
          <Skeleton variant="text" width="40%" className="h-3" />
        </div>
      </div>
      
      {/* Content */}
      <SkeletonText lines={2} />
      
      {/* Footer */}
      <div className="flex gap-3 pt-2">
        <Skeleton variant="rectangular" width={100} height={36} />
        <Skeleton variant="rectangular" width={80} height={36} />
      </div>
      
      <span className="sr-only">Karte wird geladen...</span>
    </div>
  );
}

/**
 * SkeletonList - List of skeleton items
 */
export function SkeletonList({
  count = 3,
  className,
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div 
      className={cn('space-y-4', className)}
      role="status"
      aria-busy="true"
      aria-label="Liste wird geladen..."
    >
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-4 p-4 rounded-xl bg-dark-surface/40 border border-dark-border/30"
        >
          <Skeleton variant="circular" width={40} height={40} />
          <div className="flex-1 space-y-2">
            <Skeleton variant="text" width="50%" />
            <Skeleton variant="text" width="30%" className="h-3" />
          </div>
          <Skeleton variant="rectangular" width={60} height={32} />
        </div>
      ))}
      <span className="sr-only">Liste wird geladen...</span>
    </div>
  );
}

/**
 * SkeletonTable - Table skeleton
 */
export function SkeletonTable({
  rows = 5,
  columns = 4,
  className,
}: {
  rows?: number;
  columns?: number;
  className?: string;
}) {
  return (
    <div 
      className={cn('space-y-3', className)}
      role="status"
      aria-busy="true"
      aria-label="Tabelle wird geladen..."
    >
      {/* Header */}
      <div className="flex gap-4 p-4 bg-dark-surface/60 rounded-t-xl border border-dark-border/30">
        {Array.from({ length: columns }).map((_, i) => (
          <Skeleton key={i} variant="text" className="flex-1 h-5" />
        ))}
      </div>
      
      {/* Rows */}
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div
          key={rowIndex}
          className="flex gap-4 p-4 bg-dark-surface/30 border-x border-dark-border/20"
        >
          {Array.from({ length: columns }).map((_, colIndex) => (
            <Skeleton key={colIndex} variant="text" className="flex-1 h-4" />
          ))}
        </div>
      ))}
      
      <span className="sr-only">Tabelle wird geladen...</span>
    </div>
  );
}


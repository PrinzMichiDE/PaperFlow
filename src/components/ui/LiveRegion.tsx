import { ReactNode, useEffect, useState } from 'react';
import { cn } from '../../lib/utils';

interface LiveRegionProps {
  /** The message to announce */
  message?: string;
  /** Politeness level for screen reader announcements */
  politeness?: 'polite' | 'assertive' | 'off';
  /** Whether to also announce atomic changes */
  atomic?: boolean;
  /** Whether the region is currently busy */
  busy?: boolean;
  /** Additional class names */
  className?: string;
  /** Children to render (optional - can use message prop instead) */
  children?: ReactNode;
  /** Visually hide the content but keep it accessible */
  visuallyHidden?: boolean;
}

/**
 * LiveRegion - Announces content changes to screen readers
 * 
 * Use politeness="polite" for non-urgent updates (default)
 * Use politeness="assertive" for critical errors or time-sensitive info
 */
export default function LiveRegion({
  message,
  politeness = 'polite',
  atomic = true,
  busy = false,
  className,
  children,
  visuallyHidden = true,
}: LiveRegionProps) {
  const [announcement, setAnnouncement] = useState(message || '');

  // Clear and re-set message to ensure it's announced again
  useEffect(() => {
    if (message) {
      setAnnouncement('');
      // Small delay to ensure the empty state is registered
      const timeout = setTimeout(() => {
        setAnnouncement(message);
      }, 50);
      return () => clearTimeout(timeout);
    }
  }, [message]);

  return (
    <div
      role="status"
      aria-live={politeness}
      aria-atomic={atomic}
      aria-busy={busy}
      className={cn(
        visuallyHidden && 'sr-only',
        className
      )}
    >
      {children || announcement}
    </div>
  );
}

/**
 * VisuallyHidden - Hide content visually but keep it accessible
 */
export function VisuallyHidden({ children }: { children: ReactNode }) {
  return (
    <span className="sr-only">
      {children}
    </span>
  );
}

/**
 * AriaDescribedBy - Provide additional description for an element
 */
export function AriaDescription({ 
  id, 
  children 
}: { 
  id: string; 
  children: ReactNode;
}) {
  return (
    <span id={id} className="sr-only">
      {children}
    </span>
  );
}



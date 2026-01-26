import { useState } from 'react';
import { X, ExternalLink } from 'lucide-react';
import Icon from './ui/Icon';
import { cn } from '../lib/utils';
import { ipc } from '../lib/ipc';

/**
 * Minimal advertisement banner for KI solutions
 * Displays a subtle banner at the bottom of the application
 */
export default function AdBanner() {
  const [isVisible, setIsVisible] = useState(true);

  if (!isVisible) {
    return null;
  }

  const handleClick = async () => {
    // Open link in external browser
    await ipc.app.openExternal('https://ki.join.de/');
  };

  return (
    <div
      className={cn(
        'fixed bottom-0 left-0 right-0 z-50',
        'bg-dark-surface border-t border-dark-border',
        'px-4 py-2 sm:px-6 sm:py-3',
        'animate-slideInUp',
        'shadow-lg'
      )}
      role="banner"
      aria-label="Werbung"
    >
      <div className="container mx-auto max-w-7xl">
        <div className="flex items-center justify-between gap-4">
          <a
            href="https://ki.join.de/"
            onClick={(e) => {
              e.preventDefault();
              handleClick();
            }}
            className={cn(
              'flex items-center gap-2 sm:gap-3',
              'text-sm sm:text-base text-dark-textMuted',
              'hover:text-dark-text transition-colors duration-200',
              'focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 focus:ring-offset-dark-surface rounded',
              'px-2 py-1 -mx-2 -my-1'
            )}
            aria-label="Besuchen Sie ki.join.de für innovative KI-Lösungen"
          >
            <span className="font-medium">Innovative KI-Lösungen für Unternehmen</span>
            <Icon icon={ExternalLink} size="sm" className="text-dark-textSubtle" />
          </a>

          <button
            onClick={() => setIsVisible(false)}
            className={cn(
              'p-1.5 rounded-md',
              'text-dark-textMuted hover:text-dark-text',
              'hover:bg-dark-surfaceHover',
              'transition-colors duration-200',
              'focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 focus:ring-offset-dark-surface',
              'flex-shrink-0'
            )}
            aria-label="Banner schließen"
          >
            <Icon icon={X} size="sm" />
          </button>
        </div>
      </div>
    </div>
  );
}

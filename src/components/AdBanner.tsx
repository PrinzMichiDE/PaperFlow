import { useState } from 'react';
import { X, ExternalLink, Sparkles } from 'lucide-react';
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
        'bg-gradient-to-r from-dark-surface/95 via-dark-surfaceHover/95 to-dark-surface/95',
        'backdrop-blur-xl',
        'border-t border-dark-border/30',
        'px-4 py-3 sm:px-6',
        'animate-fadeInUp',
        'shadow-[0_-10px_40px_rgba(0,0,0,0.3)]'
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
              'group flex items-center gap-3',
              'text-sm text-dark-textMuted',
              'hover:text-dark-text transition-all duration-300',
              'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 rounded-lg',
              'px-3 py-1.5 -mx-3 -my-1.5',
              'hover:bg-dark-surfaceHover/50'
            )}
            aria-label="Besuchen Sie ki.join.de für innovative KI-Lösungen"
          >
            <span className="flex items-center gap-2 px-2.5 py-1 bg-gradient-to-r from-primary-500/10 to-accent-500/10 rounded-full border border-primary-500/20">
              <Sparkles className="w-3.5 h-3.5 text-primary-400" />
              <span className="text-xs font-medium text-primary-400">KI</span>
            </span>
            <span className="font-medium">
              Innovative KI-Lösungen für Unternehmen
            </span>
            <ExternalLink className="w-4 h-4 text-dark-textSubtle group-hover:text-primary-400 transition-colors" />
          </a>

          <button
            onClick={() => setIsVisible(false)}
            className={cn(
              'p-2 rounded-xl',
              'text-dark-textMuted hover:text-dark-text',
              'hover:bg-dark-surfaceHover/80',
              'transition-all duration-200',
              'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500',
              'flex-shrink-0'
            )}
            aria-label="Banner schließen"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

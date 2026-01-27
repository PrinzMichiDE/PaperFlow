import { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/utils';
import Button from './Button';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
    icon?: LucideIcon;
  };
  actions?: Array<{
    label: string;
    onClick: () => void;
    icon?: LucideIcon;
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
  }>;
  className?: string;
}

export default function EmptyState({
  icon: IconComponent,
  title,
  description,
  action,
  actions,
  className,
}: EmptyStateProps) {
  // Use actions array if provided, otherwise fall back to single action
  const displayActions = actions || (action ? [action] : []);

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center',
        'py-16 px-6',
        'text-center',
        'animate-fadeInUp',
        className
      )}
    >
      {/* Icon */}
      <div className="relative mb-6">
        {/* Icon container */}
        <div className="relative p-5 bg-gray-100 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 shadow-md">
          <IconComponent className="w-10 h-10 text-gray-400 dark:text-gray-500" strokeWidth={1.5} />
        </div>
      </div>
      
      {/* Title */}
      <h3 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-3 tracking-tight">
        {title}
      </h3>
      
      {/* Description */}
      {description && (
        <p className="text-sm text-gray-600 dark:text-gray-400 max-w-sm mb-8 leading-relaxed">
          {description}
        </p>
      )}
      
      {/* Action buttons */}
      {displayActions.length > 0 && (
        <div className={cn(
          'flex flex-col sm:flex-row gap-3',
          displayActions.length > 1 ? 'w-full sm:w-auto' : ''
        )}>
          {displayActions.map((act, index) => (
            <Button 
              key={index}
              onClick={act.onClick} 
              variant={act.variant || (index === 0 ? 'primary' : 'secondary')}
              icon={act.icon}
              glow={index === 0}
              size="lg"
              className={displayActions.length > 1 ? 'w-full sm:w-auto' : ''}
            >
              {act.label}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

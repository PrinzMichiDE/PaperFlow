import { Component, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import Button from './ui/Button';
import Card from './ui/Card';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
}

/**
 * ErrorBoundary - Catches JavaScript errors in child components
 * Displays a user-friendly error message and recovery options
 */
export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    this.setState({ errorInfo });
    
    // Log the error
    console.error('ErrorBoundary caught an error:', error, errorInfo);
    
    // Call the optional onError callback
    this.props.onError?.(error, errorInfo);
  }

  handleRetry = (): void => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });
  };

  handleReload = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      // Custom fallback
      if (this.props.fallback) {
        return this.props.fallback;
      }

      // Default error UI
      return (
        <div 
          className="min-h-[400px] flex items-center justify-center p-8"
          role="alert"
          aria-live="assertive"
        >
          <Card variant="gradient" className="max-w-lg w-full p-8 text-center">
            {/* Icon */}
            <div className="mx-auto w-16 h-16 rounded-full bg-error-500/10 flex items-center justify-center mb-6">
              <AlertTriangle className="w-8 h-8 text-error-400" aria-hidden="true" />
            </div>

            {/* Title */}
            <h2 className="text-xl font-bold text-dark-text mb-2">
              Etwas ist schiefgelaufen
            </h2>

            {/* Description */}
            <p className="text-dark-textMuted mb-6">
              Ein unerwarteter Fehler ist aufgetreten. Sie können versuchen, die Aktion zu wiederholen 
              oder die Anwendung neu zu laden.
            </p>

            {/* Error details (collapsible) */}
            {this.state.error && (
              <details className="mb-6 text-left">
                <summary className="cursor-pointer text-sm text-dark-textMuted hover:text-dark-text transition-colors">
                  Technische Details anzeigen
                </summary>
                <div className="mt-3 p-4 rounded-lg bg-dark-bg/50 border border-dark-border overflow-auto max-h-40">
                  <p className="text-xs font-mono text-error-400 break-all">
                    {this.state.error.name}: {this.state.error.message}
                  </p>
                  {this.state.errorInfo?.componentStack && (
                    <pre className="mt-2 text-xs font-mono text-dark-textMuted whitespace-pre-wrap">
                      {this.state.errorInfo.componentStack}
                    </pre>
                  )}
                </div>
              </details>
            )}

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button
                variant="primary"
                icon={RefreshCw}
                onClick={this.handleRetry}
                glow
              >
                Erneut versuchen
              </Button>
              <Button
                variant="secondary"
                icon={Home}
                onClick={this.handleReload}
              >
                Neu laden
              </Button>
            </div>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}

/**
 * Smaller inline error component for sections
 */
interface InlineErrorProps {
  message?: string;
  onRetry?: () => void;
}

export function InlineError({ 
  message = 'Ein Fehler ist aufgetreten.', 
  onRetry 
}: InlineErrorProps) {
  return (
    <div 
      className="p-4 rounded-xl bg-error-500/10 border border-error-500/20"
      role="alert"
    >
      <div className="flex items-center gap-3">
        <AlertTriangle className="w-5 h-5 text-error-400 flex-shrink-0" aria-hidden="true" />
        <p className="text-sm text-error-400 flex-1">{message}</p>
        {onRetry && (
          <Button variant="ghost" size="sm" onClick={onRetry}>
            Wiederholen
          </Button>
        )}
      </div>
    </div>
  );
}



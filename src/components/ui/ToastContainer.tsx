import { useToasts } from '../../hooks/useToast';
import Toast from './Toast';

/**
 * ToastContainer - Renders all active toasts
 * Should be placed at the root of the app (in App.tsx)
 */
export default function ToastContainer() {
  const { toasts, dismiss } = useToasts();

  if (toasts.length === 0) {
    return null;
  }

  return (
    <div
      aria-label="Benachrichtigungen"
      className="fixed top-4 right-4 z-[100] flex flex-col gap-3 pointer-events-none"
    >
      {toasts.map((toast) => (
        <div key={toast.id} className="pointer-events-auto">
          <Toast toast={toast} onDismiss={dismiss} />
        </div>
      ))}
    </div>
  );
}



import type { ToastMessage } from '../types';

interface Props {
  toasts: ToastMessage[];
}

export function Toast({ toasts }: Props) {
  const visibleToasts = toasts.filter((toast) => toast.type !== 'success');
  if (visibleToasts.length === 0) return null;
  return (
    <div className="toast-container" role="status" aria-live="polite">
      {visibleToasts.map((t) => (
        <div key={t.id} className={`toast ${t.type}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}
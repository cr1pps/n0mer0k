import React from 'react';
import type { ToastMessage } from '../types';

interface Props {
  toasts: ToastMessage[];
}

export function Toast({ toasts }: Props) {
  if (toasts.length === 0) return null;
  return (
    <div className="toast-container" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.type}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}
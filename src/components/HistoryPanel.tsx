import React from 'react';
import type { HistoryEntry } from '../types';
import { hapticSelect } from '../lib/telegram';

interface Props {
  history: HistoryEntry[];
  onLoad: (entry: HistoryEntry) => void;
  onClear: () => void;
}

function formatDate(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function HistoryPanel({ history, onLoad, onClear }: Props) {
  if (history.length === 0) return null;

  return (
    <div className="section">
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
        <div className="section-title" style={{ margin: 0 }}>История</div>
        <button
          className="btn danger"
          type="button"
          onClick={() => {
            hapticSelect();
            onClear();
          }}
        >
          Очистить
        </button>
      </div>

      {history.map((h) => (
        <div
          key={h.id}
          className="history-item"
          role="button"
          tabIndex={0}
          onClick={() => {
            hapticSelect();
            onLoad(h);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              hapticSelect();
              onLoad(h);
            }
          }}
        >
          <div>
            <strong>{h.plates.length}</strong> номеров · {h.params.mode} ·{' '}
            {h.params.regions.slice(0, 3).join(', ')}
            {h.params.regions.length > 3 ? '…' : ''}
          </div>
          <div className="history-meta">{formatDate(h.timestamp)}</div>
        </div>
      ))}
    </div>
  );
}
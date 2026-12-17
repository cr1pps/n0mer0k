import React from 'react';
import type { PlateMode } from '../config/plateConfig';
import { hapticSelect } from '../lib/telegram';

interface Props {
  value: PlateMode;
  onChange: (mode: PlateMode) => void;
}

const MODES: Array<{ value: PlateMode; label: string }> = [
  { value: 'random', label: '🎲 Случайно' },
  { value: 'sequential', label: '🔢 Последовательно' },
  { value: 'mask', label: '🧩 По маске' },
];

export function ModeSelector({ value, onChange }: Props) {
  return (
    <div className="section">
      <div className="section-title">Режим генерации</div>
      <div className="chips" role="radiogroup">
        {MODES.map((m) => (
          <button
            key={m.value}
            role="radio"
            aria-checked={value === m.value}
            className={`chip ${value === m.value ? 'selected' : ''}`}
            onClick={() => {
              hapticSelect();
              onChange(m.value);
            }}
            type="button"
          >
            {m.label}
          </button>
        ))}
      </div>
    </div>
  );
}
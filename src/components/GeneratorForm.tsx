import React from 'react';
import { PLATE_CONFIG, type PlateMode } from '../config/plateConfig';
import { hapticSelect } from '../lib/telegram';

interface Props {
  mode: PlateMode;
  count: number;
  onCountChange: (n: number) => void;
  crypto: boolean;
  onCryptoChange: (v: boolean) => void;
  unique: boolean;
  onUniqueChange: (v: boolean) => void;
  mask: string;
  onMaskChange: (v: string) => void;
}

export function GeneratorForm({
  mode,
  count,
  onCountChange,
  crypto,
  onCryptoChange,
  unique,
  onUniqueChange,
  mask,
  onMaskChange,
}: Props) {
  const clampCount = (v: number) => {
    if (Number.isNaN(v)) return PLATE_CONFIG.limits.minCount;
    return Math.max(PLATE_CONFIG.limits.minCount, Math.min(PLATE_CONFIG.limits.maxCount, v));
  };

  return (
    <div className="section">
      <div className="section-title">Параметры</div>

      <label className="label" htmlFor="count">Количество номеров (1–{PLATE_CONFIG.limits.maxCount})</label>
      <input
        id="count"
        className="input"
        type="number"
        inputMode="numeric"
        min={PLATE_CONFIG.limits.minCount}
        max={PLATE_CONFIG.limits.maxCount}
        value={count}
        onChange={(e) => onCountChange(clampCount(Number(e.target.value)))}
      />

      {mode === 'mask' && (
        <>
          <label className="label" htmlFor="mask" style={{ marginTop: 12 }}>
            Маска — «шаблон регион». <code>?</code> буква, <code>#</code> цифра.
          </label>
          <input
            id="mask"
            className="input mono"
            placeholder={PLATE_CONFIG.mask.defaultPattern}
            value={mask}
            onChange={(e) => onMaskChange(e.target.value)}
          />
        </>
      )}

      {mode === 'random' && (
        <div className="toggle">
          <span>Криптостойкая случайность</span>
          <button
            type="button"
            className={`switch ${crypto ? 'on' : ''}`}
            aria-pressed={crypto}
            onClick={() => {
              hapticSelect();
              onCryptoChange(!crypto);
            }}
          />
        </div>
      )}

      <div className="toggle">
        <span>Только уникальные (без дублей)</span>
        <button
          type="button"
          className={`switch ${unique ? 'on' : ''}`}
          aria-pressed={unique}
          onClick={() => {
            hapticSelect();
            onUniqueChange(!unique);
          }}
        />
      </div>
    </div>
  );
}
import React, { useMemo, useState } from 'react';
import { REGIONS } from '../data/regions';
import { hapticSelect } from '../lib/telegram';

interface Props {
  selected: string[];
  onChange: (codes: string[]) => void;
}

export function RegionSelector({ selected, onChange }: Props) {
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(selected.length <= 3);
  const selectedSet = useMemo(() => new Set(selected), [selected]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return REGIONS;
    return REGIONS.filter(
      (r) => r.code.toLowerCase().includes(q) || r.name.toLowerCase().includes(q),
    );
  }, [query]);

  const toggle = (code: string) => {
    hapticSelect();
    const next = selectedSet.has(code)
      ? selected.filter((c) => c !== code)
      : [...selected, code];
    onChange(next);
  };

  const selectAllFiltered = () => {
    hapticSelect();
    const merged = new Set(selected);
    filtered.forEach((r) => merged.add(r.code));
    onChange(Array.from(merged));
  };

  const clearAll = () => {
    hapticSelect();
    onChange([]);
  };

  return (
    <div className="section">
      <div className="section-title">Регионы ({selected.length} выбрано)</div>

      {selected.length > 0 && (
        <div className="chips" style={{ marginBottom: 10 }}>
          {selected.map((code) => (
            <button key={code} className="chip selected" onClick={() => toggle(code)} type="button">
              {code} ✕
            </button>
          ))}
        </div>
      )}

      <input
        className="input"
        placeholder="Поиск по коду или названию…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="Поиск региона"
      />

      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn" onClick={selectAllFiltered} type="button">
          + Все ({filtered.length})
        </button>
        <button className="btn danger" onClick={clearAll} type="button">
          Очистить
        </button>
        <button className="btn" onClick={() => setExpanded((v) => !v)} type="button">
          {expanded ? 'Свернуть' : 'Развернуть'}
        </button>
      </div>

      {expanded && (
        <div className="region-list" role="listbox" aria-multiselectable="true">
          {filtered.length === 0 ? (
            <div className="empty">Ничего не найдено</div>
          ) : (
            filtered.map((r) => {
              const isSel = selectedSet.has(r.code);
              return (
                <div
                  key={r.code}
                  className={`region-item ${isSel ? 'selected' : ''}`}
                  onClick={() => toggle(r.code)}
                  role="option"
                  aria-selected={isSel}
                >
                  <div>
                    <span className="code">{r.code}</span>
                    <span>{r.name}</span>
                  </div>
                  <span>{isSel ? '✓' : ''}</span>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
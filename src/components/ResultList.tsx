import React from 'react';
import { copyToClipboard, downloadFile, toCSV, toJSON } from '../lib/export';
import { hapticImpact, hapticNotify, hapticSelect } from '../lib/telegram';

interface Props {
  plates: string[];
  onClear: () => void;
  onToast: (text: string, type?: 'info' | 'success' | 'error') => void;
}

export function ResultList({ plates, onClear, onToast }: Props) {
  if (plates.length === 0) {
    return (
      <div className="section">
        <div className="section-title">Результат</div>
        <div className="empty">
          Здесь появятся номера. Выберите регионы и нажмите «Сгенерировать».
        </div>
      </div>
    );
  }

  const handleCopyOne = async (plate: string) => {
    const ok = await copyToClipboard(plate);
    hapticNotify(ok ? 'success' : 'error');
    onToast(ok ? `Скопировано: ${plate}` : 'Не удалось скопировать', ok ? 'success' : 'error');
  };

  const handleCopyAll = async () => {
    const ok = await copyToClipboard(plates.join('\n'));
    hapticNotify(ok ? 'success' : 'error');
    onToast(ok ? `Скопировано ${plates.length} номеров` : 'Не удалось скопировать', ok ? 'success' : 'error');
  };

  const handleExportCSV = () => {
    hapticImpact('light');
    downloadFile(`plates-${Date.now()}.csv`, toCSV(plates), 'text/csv;charset=utf-8');
    onToast('CSV выгружен', 'success');
  };

  const handleExportJSON = () => {
    hapticImpact('light');
    downloadFile(`plates-${Date.now()}.json`, toJSON(plates), 'application/json');
    onToast('JSON выгружен', 'success');
  };

  const handleClear = () => {
    hapticSelect();
    onClear();
  };

  return (
    <div className="section">
      <div className="section-title">Результат — {plates.length}</div>

      <div className="row" style={{ flexWrap: 'wrap', marginBottom: 10 }}>
        <button className="btn primary" onClick={handleCopyAll} type="button">
          📋 Копировать все
        </button>
        <button className="btn" onClick={handleExportCSV} type="button">CSV</button>
        <button className="btn" onClick={handleExportJSON} type="button">JSON</button>
        <button className="btn danger" onClick={handleClear} type="button">Очистить</button>
      </div>

      <div className="result-list">
        {plates.map((p, i) => (
          <div key={`${p}-${i}`} className="result-item">
            <span className="plate">{p}</span>
            <button
              type="button"
              className="icon-btn"
              aria-label={`Копировать ${p}`}
              onClick={() => handleCopyOne(p)}
            >
              📋
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
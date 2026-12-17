import React from 'react';

export function Header() {
  return (
    <header className="header">
      <h1>🚗 Генератор номеров</h1>
      <p>Случайные, последовательные и по маске — с выбором региона.</p>
      <div className="disclaimer">
        ⚠️ Номера генерируются как тестовые/дизайнерские и не являются официальными документами.
      </div>
    </header>
  );
}
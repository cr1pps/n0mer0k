import React from 'react';

export function Header() {
  return (
    <header className="header">
      <div className="brand-row">
        <div className="brand-mark" aria-hidden="true">N</div>
        <div className="brand-copy">
          <span className="brand-name">N0MEROK</span>
          <span className="brand-caption">PLATE LAB · PREMIUM EDITION</span>
        </div>
        <div className="live-pill"><span /> ONLINE</div>
      </div>

      <div className="hero-copy">
        <div className="hero-kicker">ТВОЙ НОМЕР. ТВОИ ПРАВИЛА.</div>
        <h1>Найди свой<br /><span>идеальный номер</span></h1>
        <p>Генерируй комбинации, собирай редкие номера и создавай собственную коллекцию.</p>
      </div>

      <div className="hero-plate-wrap" aria-label="Пример автомобильного номера">
        <div className="hero-plate">
          <div className="hero-plate-main"><span>А</span><strong>777</strong><span>АА</span></div>
          <div className="hero-plate-region"><strong>77</strong><span className="mini-flag"><i /><i /><i /></span><small>RUS</small></div>
        </div>
        <div className="plate-glow" />
      </div>

      <div className="hero-foot">
        <span><i className="status-dot" /> ГЕНЕРАТОР ГОТОВ</span>
        <span>ВЕРСИЯ 1.0</span>
      </div>
      <div className="disclaimer">
        Номера создаются для развлечения и дизайна. Они не являются официальными регистрационными знаками.
      </div>
    </header>
  );
}

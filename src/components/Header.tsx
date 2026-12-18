export function Header() {
  return (
    <header className="header">
      <div className="brand-row">
        <div className="brand-mark" aria-hidden="true">N</div>
        <div className="brand-copy">
          <span className="brand-name">N0MEROK</span>
          <span className="brand-caption">YOUR PLATE STUDIO</span>
        </div>
        <div className="live-pill"><span /> LIVE</div>
      </div>

      <div className="hero-copy">
        <div className="hero-kicker">АВТОМОБИЛЬНЫЙ НОМЕР — ЭТО СТИЛЬ</div>
        <h1>Создай номер<br /><span>с характером</span></h1>
        <p>Открывай редкие комбинации, собирай коллекцию и находи тот самый номер.</p>
      </div>

      <div className="hero-plate-wrap" aria-label="Пример автомобильного номера">
        <div className="hero-plate">
          <div className="hero-plate-main"><span>А</span><strong>777</strong><span>АА</span></div>
          <div className="hero-plate-region"><strong>77</strong><span className="mini-flag"><i /><i /><i /></span><small>RUS</small></div>
        </div>
        <div className="plate-glow" />
      </div>

      <div className="hero-foot">
        <span><i className="status-dot" /> СТУДИЯ НОМЕРОВ</span>
        <span>EDITION 2026</span>
      </div>
      <div className="disclaimer">
        Все комбинации создаются для развлечения и дизайна и не являются официальными регистрационными знаками.
      </div>
    </header>
  );
}

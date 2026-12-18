import type { Rarity } from '../config/rarities';
import { parsePlate } from '../lib/tapGenerator';

interface Props {
  plate: string;
  rarity: Rarity;
  size?: 'small' | 'medium' | 'large';
  animated?: boolean;
}

export function PlateCard({ plate, rarity, size = 'medium', animated = false }: Props) {
  const isNewYearGrandPrize = plate.replace(/\s/g, '') === 'Ё2027ЁЁ77';
  const parsed = parsePlate(plate);
  if (isNewYearGrandPrize) {
    return (
      <div className={`plate-card new-year-grand-prize-card rarity-${rarity} size-${size}${animated ? ' animated' : ''}`} aria-label={`Новогодняя главная награда ${plate}`}>
        <div className="plate-body">
          <span className="plate-letter">Ё</span>
          <span className="plate-digits">2027</span>
          <span className="plate-letter">Ё</span>
          <span className="plate-letter">Ё</span>
        </div>
        <div className="plate-region">
          <span className="region-code">77</span>
          <span className="region-flag">
            <i style={{ background: '#ffffff' }} />
            <i style={{ background: '#0039a6' }} />
            <i style={{ background: '#d52b1e' }} />
          </span>
        </div>
        <span className="new-year-garland" aria-hidden="true" />
        <span className="new-year-tree" aria-hidden="true"><i /><i /><i /></span>
      </div>
    );
  }
  if (!parsed) return <div className="plate-card-fallback">{plate}</div>;

  return (
    <div
      className={`plate-card rarity-${rarity} size-${size}${animated ? ' animated' : ''}`}
      aria-label={`${rarity} ${plate}`}
    >
      <div className="plate-body">
        <span className="plate-letter">{parsed.letter1}</span>
        <span className="plate-digits">{parsed.digits}</span>
        <span className="plate-letter">{parsed.letter2}</span>
        <span className="plate-letter">{parsed.letter3}</span>
      </div>
      <div className="plate-region">
        <span className="region-code">{parsed.region}</span>
        <span className="region-flag">
          <i style={{ background: '#ffffff' }} />
          <i style={{ background: '#0039a6' }} />
          <i style={{ background: '#d52b1e' }} />
        </span>
      </div>
    </div>
  );
}
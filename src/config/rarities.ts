// Legacy local TapGame catalogue. Do not import for server-backed plate generation.
// Its historical six IDs are retained for compatibility; active plates use plateRarities.ts.
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'secret';

export interface RarityInfo {
  id: Rarity;
  name: string;
  emoji: string;
  color: string;
  glow: string;
  weight: number;
  tier: number;
}

export const RARITIES: Record<Rarity, RarityInfo> = {
  common:    { id: 'common',    name: 'Обычный',    emoji: '⚪', color: '#8e8e93', glow: 'rgba(142,142,147,0.4)', weight: 60,  tier: 0 },
  uncommon:  { id: 'uncommon',  name: 'Необычный',  emoji: '🟢', color: '#4ade80', glow: 'rgba(74,222,128,0.5)',  weight: 25,  tier: 1 },
  rare:      { id: 'rare',      name: 'Редкий',     emoji: '🔵', color: '#3b82f6', glow: 'rgba(59,130,246,0.6)',  weight: 10,  tier: 2 },
  epic:      { id: 'epic',      name: 'Эпический',  emoji: '🟣', color: '#a855f7', glow: 'rgba(168,85,247,0.7)',  weight: 3.5, tier: 3 },
  legendary: { id: 'legendary', name: 'Легендарный', emoji: '🟠', color: '#f59e0b', glow: 'rgba(245,158,11,0.85)', weight: 1.2, tier: 4 },
  secret:    { id: 'secret',    name: 'Секретный',  emoji: '🔴', color: '#ef4444', glow: 'rgba(239,68,68,0.95)', weight: 0.3, tier: 5 },
};

export const RARITY_LIST: RarityInfo[] = Object.values(RARITIES);

export const RARITY_ORDER: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'secret'];
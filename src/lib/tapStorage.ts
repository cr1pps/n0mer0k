import type { Rarity } from '../config/rarities';

export interface TapState {
  totalTaps: number;
  bestRarity: Rarity;
  stats: Record<Rarity, number>;
  recent: Array<{ plate: string; rarity: Rarity; ts: number }>;
  soundEnabled: boolean;
}

const KEY = 'car-plate-generator:tap:v1';
const EMPTY: TapState = {
  totalTaps: 0,
  bestRarity: 'common',
  stats: { common: 0, uncommon: 0, rare: 0, epic: 0, legendary: 0, secret: 0 },
  recent: [],
  soundEnabled: true,
};

export function loadTapState(): TapState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...EMPTY, stats: { ...EMPTY.stats }, recent: [] };
    const parsed = JSON.parse(raw) as Partial<TapState>;
    return {
      ...EMPTY,
      ...parsed,
      stats: { ...EMPTY.stats, ...(parsed.stats ?? {}) },
      recent: Array.isArray(parsed.recent) ? parsed.recent.slice(0, 60) : [],
    };
  } catch {
    return { ...EMPTY, stats: { ...EMPTY.stats }, recent: [] };
  }
}

export function saveTapState(state: TapState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...state, recent: state.recent.slice(0, 60) }));
  } catch {
    /* quota */
  }
}

export function clearTapState(): TapState {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  return { ...EMPTY, stats: { ...EMPTY.stats }, recent: [] };
}
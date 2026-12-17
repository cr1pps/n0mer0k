import type { HistoryEntry } from '../types';
import { PLATE_CONFIG } from '../config/plateConfig';

const KEY = 'car-plate-generator:history:v1';

function isValidEntry(x: unknown): x is HistoryEntry {
  if (!x || typeof x !== 'object') return false;
  const e = x as Record<string, unknown>;
  return (
    typeof e.id === 'string' &&
    typeof e.timestamp === 'number' &&
    Array.isArray(e.plates) &&
    e.plates.every((p) => typeof p === 'string') &&
    typeof e.params === 'object' &&
    e.params !== null
  );
}

export function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidEntry).slice(0, PLATE_CONFIG.limits.historySize);
  } catch {
    return [];
  }
}

export function saveHistory(entries: HistoryEntry[]): void {
  try {
    const trimmed = entries.slice(0, PLATE_CONFIG.limits.historySize);
    localStorage.setItem(KEY, JSON.stringify(trimmed));
  } catch {
    /* quota — ignore */
  }
}

export function addHistoryEntry(entry: HistoryEntry): HistoryEntry[] {
  const next = [entry, ...loadHistory()].slice(0, PLATE_CONFIG.limits.historySize);
  saveHistory(next);
  return next;
}

export function clearHistory(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
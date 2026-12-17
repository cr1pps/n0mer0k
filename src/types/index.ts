import type { PlateMode } from '../config/plateConfig';

export interface Region {
  code: string;
  name: string;
}

export interface GeneratorParams {
  mode: PlateMode;
  regions: string[];
  count: number;
  mask?: string;
  cryptoRandom: boolean;
  unique: boolean;
}

export interface HistoryEntry {
  id: string;
  timestamp: number;
  params: GeneratorParams;
  plates: string[];
}

export interface ToastMessage {
  id: string;
  text: string;
  type: 'info' | 'success' | 'error';
}
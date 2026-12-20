import { gameApi } from './gameApi';

export type PaidGenerationPayload = {
  count: number;
  rarity: string;
  unitCost: number;
  plateKind: string;
  themeDay?: string;
  region: string;
  regions: string[];
};
export type PendingGeneration = { requestId: string; payload: PaidGenerationPayload };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Account comes from a successfully authorized server profile, not initDataUnsafe.
// The origin scopes localStorage; namespace also separates this production API from test builds.
const key = (account: string) => 'n0merok:gudimsstrxjfoawmggab:paid-roll:v1:' + account;

export function readPendingGeneration(account: string): PendingGeneration | null {
  const raw = window.localStorage.getItem(key(account));
  if (raw === null) return null;
  const value = JSON.parse(raw) as PendingGeneration;
  const p = value?.payload;
  if (!value || !UUID.test(value.requestId) || !p ||
      ![1, 5, 10].includes(p.count) || !Number.isSafeInteger(p.unitCost) || p.unitCost <= 0 ||
      typeof p.rarity !== 'string' || typeof p.plateKind !== 'string' ||
      typeof p.region !== 'string' || !Array.isArray(p.regions) ||
      !p.regions.every(r => typeof r === 'string') ||
      (p.themeDay !== undefined && typeof p.themeDay !== 'string')) {
    throw new Error('Не удалось прочитать незавершённую генерацию. Обратись в поддержку; не очищай данные приложения.');
  }
  return value;
}

export function startPendingGeneration(account: string, payload: PaidGenerationPayload): PendingGeneration {
  if (readPendingGeneration(account)) throw new Error('Сначала восстанови предыдущую генерацию.');
  const value: PendingGeneration = { requestId: crypto.randomUUID(), payload };
  // No network request is permitted if the intent cannot be persisted.
  window.localStorage.setItem(key(account), JSON.stringify(value));
  if (readPendingGeneration(account)?.requestId !== value.requestId) throw new Error('Не удалось сохранить запрос.');
  return value;
}

export function clearPendingGeneration(account: string, requestId: string): void {
  if (readPendingGeneration(account)?.requestId === requestId) window.localStorage.removeItem(key(account));
}

export class GenerationRejected extends Error {}

export type GenerationHistoryRow={requestId:string;createdAt:string;acknowledged:boolean;spent:number;plates:string[]};

export async function fetchGenerationHistory(initData:string):Promise<GenerationHistoryRow[]> {
  const rows=await gameApi<GenerationHistoryRow[]>(initData,'generation_history_v1');
  if(!Array.isArray(rows)||!rows.every(r=>r&&UUID.test(r.requestId)&&typeof r.acknowledged==='boolean'&&typeof r.createdAt==='string'&&Array.isArray(r.plates)&&r.plates.every(p=>typeof p==='string'))) throw new Error('Некорректная история генераций.');
  return rows;
}

export async function acknowledgeGeneration(initData:string,requestId:string):Promise<void> {
  const response=await gameApi<{requestId:string;acknowledged:boolean}>(initData,'generation_ack_v1',{requestId});
  if(response.requestId!==requestId||response.acknowledged!==true)throw new Error('Подтверждение результата не получено.');
}

export async function executePendingGeneration<T extends { items: unknown[] }>(
  initData: string, pending: PendingGeneration,
): Promise<T> {
  const response = await gameApi<{requestId?: string; result?: T; rejected?: string}>(
    initData, 'generate_paid_v1', {...pending.payload, requestId: pending.requestId},
  );
  if (response.requestId !== pending.requestId) throw new Error('Не удалось подтвердить ответ сервера.');
  const messages: Record<string,string> = {
    PRICE_CHANGED: 'Цена изменилась. Обнови игру перед открытием.',
    INSUFFICIENT_FUNDS: 'Недостаточно монет.',
    THEME_EXPIRED: 'Тема дня изменилась. Обнови игру.',
    PREVIOUS_UNACKNOWLEDGED: 'Сначала просмотри предыдущий результат в истории генераций.',
  };
  if (response.rejected && Object.prototype.hasOwnProperty.call(messages,response.rejected)) throw new GenerationRejected(messages[response.rejected]);
  if (!response.result || !Array.isArray(response.result.items) || response.result.items.length !== pending.payload.count) throw new Error('Неполный ответ генерации.');
  return response.result;
}

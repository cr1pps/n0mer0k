const SUPABASE_URL = 'https://gudimsstrxjfoawmggab.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_wp66SL1XaMugLqx_d7ZJEQ_uht4fIoj';

export interface GamePlayer {
  id: number;
  telegram_id: number;
  username: string | null;
  coins: number;
  xp: number;
  level: number;
  total_plates: number;
  achievements: Record<string, boolean>;
  daily_bonus_at?: string | null;
  four_hour_bonus_at?: string | null;
  luck_until?: string | null;
  vault_slots?: number;
  plate_auto_sell?: boolean;
  season_tickets?: number;
}

export interface LuckProgress {
  total_spins: number;
  until_100: number;
  until_500: number;
}

export interface SavedPlate {
  id: number;
  plate: string;
  rarity: string;
  reward: number;
  plate_kind: string;
  created_at: string;
  seasonal_event_id?: string | null;
  is_vault?: boolean;
}

export async function gameApi<T>(
  initData: string,
  action: string,
  payload: Record<string, unknown> = {},
): Promise<T> {
  if (!initData) throw new Error('Открой приложение через Telegram');
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(`${SUPABASE_URL}/functions/v1/game-api`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
      },
      // Keep authentication and action fields authoritative even if payload contains
      // keys with the same names.
      body: JSON.stringify({ ...payload, initData, action }),
      signal: controller.signal,
    });

    // Read the body before clearing the timeout: a server that sends headers but
    // stalls while streaming its JSON response must still be covered by the limit.
    const responseText = await response.text();
    let result: (T & { error?: string }) | null;
    try {
      result = responseText ? JSON.parse(responseText) as T & { error?: string } : null;
    } catch {
      throw new Error(`Сервер вернул некорректный ответ (HTTP ${response.status})`);
    }

    if (!response.ok) {
      throw Object.assign(new Error(result?.error || `Ошибка сервера (HTTP ${response.status})`), {status:response.status});
    }
    if (result === null) throw new Error('Сервер вернул пустой ответ');
    return result;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error(`Запрос «${action}» не завершился за 15 секунд. Проверь подключение и попробуй снова.`);
    }
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
}

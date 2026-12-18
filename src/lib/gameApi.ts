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
}

export interface SavedPlate {
  id: number;
  plate: string;
  rarity: string;
  reward: number;
  plate_kind: string;
  created_at: string;
}

export async function gameApi<T>(
  initData: string,
  action: string,
  payload: Record<string, unknown> = {},
): Promise<T> {
  if (!initData) throw new Error('Открой приложение через Telegram');
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 15000);
  let response: Response;
  try {
    response = await fetch(`${SUPABASE_URL}/functions/v1/game-api`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
      },
      body: JSON.stringify({ initData, action, ...payload }),
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('Сервер не ответил за 15 секунд. Проверь подключение и попробуй снова.');
    }
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
  const result = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(result.error || 'Ошибка сохранения профиля');
  return result;
}

import { useEffect, useState } from 'react';
import { getTelegram, type TelegramWebApp } from '../lib/telegram';

export function useTelegram(): { tg: TelegramWebApp | null; ready: boolean } {
  const [tg, setTg] = useState<TelegramWebApp | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const w = getTelegram();
    setTg(w);
    setReady(true);
  }, []);

  return { tg, ready };
}
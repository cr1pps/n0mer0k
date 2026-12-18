import { useCallback, useEffect, useRef, useState } from 'react';
import { PLATE_CONFIG, type PlateMode } from './config/plateConfig';
import type { ToastMessage } from './types';
import { useTelegram } from './hooks/useTelegram';
import { Toast } from './components/Toast';
import { generatePlates } from './lib/generator';
import { hapticImpact, hapticNotify } from './lib/telegram';

type BottomTab = 'play' | 'garage' | 'market' | 'friends' | 'more';
type TopTab = 'numbers' | 'cars' | 'shop' | 'season';
type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'secret';

const RARITIES: Record<Rarity, { name: string; reward: number }> = {
  common: { name: 'Обычный', reward: 50 },
  uncommon: { name: 'Необычный', reward: 100 },
  rare: { name: 'Редкий', reward: 250 },
  epic: { name: 'Эпический', reward: 750 },
  legendary: { name: 'Легендарный', reward: 2500 },
  secret: { name: 'Секретный', reward: 10000 },
};

function getPlateRarity(plate: string): Rarity {
  const compact = plate.replace(/\\s/g, '');
  const digits = compact.slice(1, 4);
  const letters = compact.slice(0, 1) + compact.slice(4, 6);
  const digitCounts = [...digits].map((ch) => [...digits].filter((x) => x === ch).length);
  const letterCounts = [...letters].map((ch) => [...letters].filter((x) => x === ch).length);
  const maxDigits = Math.max(...digitCounts);
  const maxLetters = Math.max(...letterCounts);
  if (digits === '777' || digits === '000') return 'secret';
  if (maxDigits === 3) return 'legendary';
  if (maxDigits === 2 && maxLetters === 2) return 'epic';
  if (maxDigits === 2) return 'rare';
  if (maxLetters === 2) return 'uncommon';
  return 'common';
}

export default function App() {
  const { tg, ready } = useTelegram();
  const [bottomTab, setBottomTab] = useState<BottomTab>('play');
  const [topTab, setTopTab] = useState<TopTab>('numbers');
  const mode: PlateMode = PLATE_CONFIG.defaultParams.mode;
  const regions = ['77'];
  const [plates, setPlates] = useState<string[]>([]);
  const [isRolling, setIsRolling] = useState(false);
  const [dropRarity, setDropRarity] = useState<Rarity>('common');
  const [dropReward, setDropReward] = useState(50);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [bet, setBet] = useState(1);
  const [batch, setBatch] = useState(5);
  const [balance] = useState(100000);
  const [level] = useState(1);
  const [luckActive, setLuckActive] = useState(false);
  const [eventInfo, setEventInfo] = useState('Событие дня');
  const generatingRef = useRef(false);

  const pushToast = useCallback((text: string, type: ToastMessage['type'] = 'info') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, text, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 2200);
  }, []);

  const handleGenerate = useCallback(() => {
    if (generatingRef.current) return;
    generatingRef.current = true;
    setIsRolling(true);
    hapticImpact('medium');
    window.setTimeout(() => {
      try {
        const result = generatePlates({ mode, count: batch, mask: PLATE_CONFIG.defaultParams.mask, crypto: PLATE_CONFIG.defaultParams.cryptoRandom, unique: PLATE_CONFIG.defaultParams.unique, regionCodes: regions });
        if (!result.ok) {
          hapticNotify('error');
          setIsRolling(false);
          return;
        }
        setPlates(result.plates);
        const rarity = getPlateRarity(result.plates[0]);
        setDropRarity(rarity);
        setDropReward(RARITIES[rarity].reward);
        setIsRolling(false);
        hapticNotify('success');
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Неизвестная ошибка';
        console.error(msg);
        setIsRolling(false);
        hapticNotify('error');
      } finally { generatingRef.current = false; }
    }, 1750);
  }, [mode, batch]);

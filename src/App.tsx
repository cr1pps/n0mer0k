import { TapGame } from './components/TapGame';
import './styles/tap.css';
  const [tab, setTab] = useState<'tap' | 'generator'>('tap');
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PLATE_CONFIG, type PlateMode } from './config/plateConfig';
import type { GeneratorParams, HistoryEntry, ToastMessage } from './types';
import { useTelegram } from './hooks/useTelegram';
import { Header } from './components/Header';
import { ModeSelector } from './components/ModeSelector';
import { RegionSelector } from './components/RegionSelector';
import { GeneratorForm } from './components/GeneratorForm';
import { ResultList } from './components/ResultList';
import { HistoryPanel } from './components/HistoryPanel';
import { Toast } from './components/Toast';
import { generatePlates } from './lib/generator';
import { addHistoryEntry, clearHistory, loadHistory } from './lib/storage';
import { hapticImpact, hapticNotify } from './lib/telegram';

export default function App() {
  const { tg, ready } = useTelegram();

  const [mode, setMode] = useState<PlateMode>(PLATE_CONFIG.defaultParams.mode);
  const [regions, setRegions] = useState<string[]>(['77']);
  const [count, setCount] = useState<number>(PLATE_CONFIG.defaultParams.count);
  const [mask, setMask] = useState<string>(PLATE_CONFIG.defaultParams.mask);
  const [crypto, setCrypto] = useState<boolean>(PLATE_CONFIG.defaultParams.cryptoRandom);
  const [unique, setUnique] = useState<boolean>(PLATE_CONFIG.defaultParams.unique);

  const [plates, setPlates] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const generatingRef = useRef(false);

  const pushToast = useCallback((text: string, type: ToastMessage['type'] = 'info') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, text, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2200);
  }, []);

  const handleGenerate = useCallback(() => {
    if (generatingRef.current) return;
    generatingRef.current = true;
    setError(null);

    // отдаём WebView кадр, чтобы MainButton показал прогресс
    hapticImpact('medium');

    setTimeout(() => {
      try {
        const params: GeneratorParams = {
          mode,
          regions,
          count,
          mask: mode === 'mask' ? mask : undefined,
          cryptoRandom: crypto,
          unique,
        };
        const result = generatePlates({
          mode,
          count,
          mask: mode === 'mask' ? mask : undefined,
          crypto,
          unique,
          regionCodes: regions,
        });

        if (!result.ok) {
          setError(result.error);
          hapticNotify('error');
          pushToast(result.error, 'error');
          return;
        }

        setPlates(result.plates);
        const entry: HistoryEntry = {
          id: `${Date.now()}`,
          timestamp: Date.now(),
          params,
          plates: result.plates,
        };
        setHistory(addHistoryEntry(entry));
        hapticNotify('success');
        pushToast(`Готово: ${result.plates.length} номеров`, 'success');
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Неизвестная ошибка';
        setError(msg);
        hapticNotify('error');
        pushToast(msg, 'error');
      } finally {
        generatingRef.current = false;
      }
    }, 10);
  }, [mode, regions, count, mask, crypto, unique, pushToast]);

  // MainButton управление
  useEffect(() => {
  if (!ready || !tg) return;
  const mb = tg.MainButton;
  if (tab === 'tap') {
    mb.hide();
    return;
  }
  mb.setText('Сгенерировать');
  mb.show();
  const onClick = () => handleGenerate();
  mb.onClick(onClick);
  return () => mb.offClick(onClick);
}, [tg, ready, tab, handleGenerate]);

  // BackButton — прячем
  useEffect(() => {
    if (!ready || !tg) return;
    tg.BackButton.hide();
  }, [tg, ready]);

  // Регионы игнорируются в режиме маски — предупреждаем заранее
  const regionsWarning = useMemo(() => {
    if (mode !== 'mask') return null;
    return 'В режиме «по маске» код региона берётся из маски — выбор регионов не используется.';
  }, [mode]);

  const handleClearResult = () => {
    setPlates([]);
    setError(null);
  };

  const handleLoadHistory = (entry: HistoryEntry) => {
    setMode(entry.params.mode);
    setRegions(entry.params.regions);
    setCount(entry.params.count);
    setMask(entry.params.mask ?? PLATE_CONFIG.defaultParams.mask);
    setCrypto(entry.params.cryptoRandom);
    setUnique(entry.params.unique);
    setPlates(entry.plates);
    setError(null);
    hapticNotify('success');
    pushToast('Загружено из истории', 'success');
  };

  const handleClearHistory = () => {
    clearHistory();
    setHistory([]);
    pushToast('История очищена', 'info');
  };

  return (
  <div className="app">
    <Header />

    <div className="tabs" role="tablist">
      <button
        type="button"
        role="tab"
        aria-selected={tab === 'tap'}
        className={tab === 'tap' ? 'active' : ''}
        onClick={() => setTab('tap')}
      >
        🎰 Тапалка
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={tab === 'generator'}
        className={tab === 'generator' ? 'active' : ''}
        onClick={() => setTab('generator')}
      >
        ⚙️ Генератор
      </button>
    </div>

    {tab === 'tap' ? (
      <TapGame />
    ) : (
      <>
        <ModeSelector value={mode} onChange={setMode} />
        {mode !== 'mask' && <RegionSelector selected={regions} onChange={setRegions} />}
        {regionsWarning && (
          <div className="section" style={{ fontSize: 13, color: 'var(--tg-hint)' }}>
            ℹ️ {regionsWarning}
          </div>
        )}
        <GeneratorForm
          mode={mode}
          count={count}
          onCountChange={setCount}
          crypto={crypto}
          onCryptoChange={setCrypto}
          unique={unique}
          onUniqueChange={setUnique}
          mask={mask}
          onMaskChange={setMask}
        />
        {error && <div className="section error">{error}</div>}
        <ResultList plates={plates} onClear={handleClearResult} onToast={pushToast} />
        <HistoryPanel history={history} onLoad={handleLoadHistory} onClear={handleClearHistory} />
      </>
    )}

    <Toast toasts={toasts} />
  </div>
);
}
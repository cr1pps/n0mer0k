import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PLATE_CONFIG, type PlateMode } from './config/plateConfig';
import type { GeneratorParams, HistoryEntry, ToastMessage } from './types';
import { useTelegram } from './hooks/useTelegram';
import { RegionSelector } from './components/RegionSelector';
import { GeneratorForm } from './components/GeneratorForm';
import { ResultList } from './components/ResultList';
import { HistoryPanel } from './components/HistoryPanel';
import { Toast } from './components/Toast';
import { TapGame } from './components/TapGame';
import { generatePlates } from './lib/generator';
import { addHistoryEntry, clearHistory, loadHistory } from './lib/storage';
import { hapticImpact, hapticNotify } from './lib/telegram';

type BottomTab = 'play' | 'garage' | 'market' | 'friends' | 'more';
type TopTab = 'numbers' | 'cars' | 'shop' | 'season';

export default function App() {
  const { tg, ready } = useTelegram();
  const [bottomTab, setBottomTab] = useState<BottomTab>('play');
  const [topTab, setTopTab] = useState<TopTab>('numbers');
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
    setError(null);
    hapticImpact('medium');
    setTimeout(() => {
      try {
        const params: GeneratorParams = { mode, regions, count: batch, mask: mode === 'mask' ? mask : undefined, cryptoRandom: crypto, unique };
        const result = generatePlates({ mode, count: batch, mask: mode === 'mask' ? mask : undefined, crypto, unique, regionCodes: regions });
        if (!result.ok) {
          setError(result.error); hapticNotify('error'); pushToast(result.error, 'error'); return;
        }
        setPlates(result.plates);
        const entry: HistoryEntry = { id: `${Date.now()}`, timestamp: Date.now(), params, plates: result.plates };
        setHistory(addHistoryEntry(entry));
        hapticNotify('success');
        pushToast(`Готово: ${result.plates.length} номеров`, 'success');
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Неизвестная ошибка';
        setError(msg); hapticNotify('error'); pushToast(msg, 'error');
      } finally { generatingRef.current = false; }
    }, 10);
  }, [mode, regions, batch, mask, crypto, unique, pushToast]);

  useEffect(() => {
    if (!ready || !tg) return;
    const mb = tg.MainButton;
    if (bottomTab !== 'play' || topTab !== 'numbers') { mb.hide(); return; }
    mb.setText('Сгенерировать номер'); mb.show();
    const onClick = () => handleGenerate();
    mb.onClick(onClick);
    return () => mb.offClick(onClick);
  }, [tg, ready, bottomTab, topTab, handleGenerate]);

  useEffect(() => { if (ready && tg) tg.BackButton.hide(); }, [tg, ready]);

  const handleLoadHistory = (entry: HistoryEntry) => {
    setMode(entry.params.mode); setRegions(entry.params.regions); setCount(entry.params.count);
    setMask(entry.params.mask ?? PLATE_CONFIG.defaultParams.mask); setCrypto(entry.params.cryptoRandom);
    setUnique(entry.params.unique); setPlates(entry.plates); setError(null);
    setBottomTab('play'); setTopTab('numbers'); hapticNotify('success'); pushToast('Загружено из истории', 'success');
  };
  const handleClearHistory = () => { clearHistory(); setHistory([]); pushToast('История очищена'); };
  const plate = plates[0] ?? 'А 777 АА';
  const region = regions[0] ?? '77';

  const topItems: {id:TopTab;label:string;icon:string}[] = [
    {id:'numbers',label:'Номера',icon:'▤'}, {id:'cars',label:'Машины',icon:'🚘'},
    {id:'shop',label:'Магазин',icon:'⭐'}, {id:'season',label:'Сезон',icon:'🏆'}
  ];
  const bottomItems: {id:BottomTab;label:string;icon:string}[] = [
    {id:'play',label:'Играть',icon:'▷'}, {id:'garage',label:'Гараж',icon:'⌂'},
    {id:'market',label:'Рынок',icon:'▣'}, {id:'friends',label:'Друзья',icon:'♧'},
    {id:'more',label:'Ещё',icon:'•••'}
  ];

  const renderTopPage = () => {
    if (topTab === 'numbers') return (
      <>
        <button className="daily-lottery" onClick={() => pushToast('Лотерея дня скоро начнётся!')}>🎟️ <span><b>Лотерея дня · <em>идёт сейчас</em></b><small>Банк 0 ⭐ · до розыгрыша 08:37:37 · билет 29 ⭐</small></span><strong>›</strong></button>
        <button className={`luck-banner ${luckActive ? 'is-active' : ''}`} onClick={() => {setLuckActive(!luckActive);pushToast(luckActive ? 'Удача отключена' : 'Удача x5 активирована на 1 час');}}>🎁 <span><b>🍀 Удача x5 БЕСПЛАТНО</b><small>🎁 Удача ×5 на 1 час</small></span><strong>›</strong></button>
        <button className="hunt-banner" onClick={() => pushToast('Розыск — специальное игровое событие')}>🚨 <b>РОЗЫСК</b><span>{plate.replace(/\s/g,'')} {region}</span><strong>ПОЙМАТЬ ▸</strong></button>
        <div className="rarity-progress"><span>Обычный</span><b>50 ₽</b><div><i/></div></div>
        <div className="main-plate-card">
          <div className="main-plate">
            <div className="main-plate-letters">{plate.replace(/\s/g,'').slice(0,6) || 'А777АА'}</div>
            <div className="main-plate-region"><b>{region}</b><small>RUS 🇷🇺</small></div>
          </div>
        </div>
        <div className="plate-meta">Регион {region} · {region === '77' ? 'Москва' : 'Выбранный регион'}</div>
        <div className="plate-bonus">2 одинаковые буквы <b>×1,8</b></div>
        <div className="plate-bonus muted">Ноль впереди <b>×2</b></div>
        <div className="game-controls">
          <button onClick={() => pushToast('Выбор страны: Россия')}>🇷🇺 Россия <span>Гражданский⌄</span></button>
          <button onClick={() => setBet(bet === 1 ? 2 : bet === 2 ? 5 : 1)}>Ставка ×{bet}⌄</button>
          <button onClick={() => setBatch(batch === 5 ? 10 : batch === 10 ? 1 : 5)}>{batch}×</button>
        </div>
        <button className="skip-button" onClick={handleGenerate}>Пропустить</button>
        {error && <div className="error">{error}</div>}
        {plates.length > 1 && <ResultList plates={plates.slice(1)} onClear={() => setPlates([])} onToast={pushToast}/>}
      </>
    );
    if (topTab === 'cars') return <div className="feature-page"><div className="feature-icon">🚘</div><h2>Машины</h2><p>Собирай автомобили и подбирай к ним красивые номера.</p><button className="gold-action" onClick={() => setBottomTab('garage')}>Открыть гараж</button></div>;
    if (topTab === 'shop') return <div className="feature-page"><div className="feature-icon">⭐</div><h2>Магазин</h2><p>Игровые предметы, оформление и бонусы.</p><div className="coming-soon">Раздел магазина подключается</div></div>;
    return <div className="feature-page"><div className="feature-icon">🏆</div><h2>Сезон</h2><p>Сезонные задания, награды и таблица лидеров.</p><div className="season-timer">🎄 До конца сезона · 14 дней</div></div>;
  };

  return (
    <div className="app reference-app">
      <header className="game-topbar">
        <button className="menu-circle" onClick={() => setBottomTab('more')}>☰<i/></button>
        <div className="level-pill"><b>Ур. {level}</b><span><i/></span></div>
        <div className="clover-pill">🍀 <b>99</b></div>
        <div className="balance"><small>Баланс ›</small><b>{balance.toLocaleString('ru-RU')} ₽</b></div>
      </header>
      <nav className="top-game-tabs">
        {topItems.map(item => <button key={item.id} className={topTab===item.id?'selected '+item.id:''} onClick={() => {setTopTab(item.id);setBottomTab('play')}}><span>{item.icon}</span>{item.label}</button>)}
      </nav>
      <div className="event-pills">
        <button onClick={() => setEventInfo('Итоги 2026')}>🎁 Итоги 2026</button>
        <button onClick={() => setEventInfo('До Нового года — 14 дней')}>🎄 14 дней до НГ</button>
      </div>
      <div className="event-caption">{eventInfo}</div>

      {bottomTab === 'play' ? renderTopPage() : (
        <section className="bottom-page">
          {bottomTab === 'garage' ? <><h2>🚗 Гараж и коллекция</h2><p>Твои выпавшие номера и редкости</p><TapGame/></> :
          bottomTab === 'market' ? <><h2>▣ Рынок</h2><p>Обменивайся и следи за предложениями игроков.</p><div className="coming-soon">Рынок скоро откроется</div></> :
          bottomTab === 'friends' ? <><h2>♧ Друзья</h2><p>Приглашай друзей и получай игровые бонусы.</p><button className="gold-action" onClick={() => pushToast('Приглашение друзей скоро станет доступно')}>Пригласить друзей</button></> :
          <><h2>••• Ещё</h2><button className="more-row" onClick={() => {setBottomTab('play');setTopTab('numbers')}}>🎰 Играть</button><button className="more-row" onClick={() => setBottomTab('garage')}>🚗 Гараж</button><button className="more-row" onClick={() => setBottomTab('market')}>▣ Рынок</button><button className="more-row" onClick={() => setBottomTab('friends')}>♧ Друзья</button><button className="more-row" onClick={() => pushToast('Настройки скоро появятся')}>⚙️ Настройки</button></>}
        </section>
      )}

      {bottomTab === 'play' && topTab === 'numbers' && (
        <section className="generator-drawer">
          <div className="drawer-title">Настройки генерации <span>⌄</span></div>
          <RegionSelector selected={regions} onChange={setRegions}/>
          <GeneratorForm mode={mode} count={count} onCountChange={setCount} crypto={crypto} onCryptoChange={setCrypto} unique={unique} onUniqueChange={setUnique} mask={mask} onMaskChange={setMask}/>
          <HistoryPanel history={history} onLoad={handleLoadHistory} onClear={handleClearHistory}/>
        </section>
      )}
      <nav className="bottom-game-nav">
        {bottomItems.map(item=><button key={item.id} className={bottomTab===item.id?'active':''} onClick={()=>setBottomTab(item.id)}><span>{item.icon}</span><b>{item.label}</b></button>)}
      </nav>
      <Toast toasts={toasts}/>
    </div>
  );
}

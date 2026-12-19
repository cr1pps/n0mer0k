/// <reference types="vite/client" />
import { useEffect, useRef, useState } from 'react';
import { gameApi } from '../lib/gameApi';
import { getTelegram } from '../lib/telegram';
import './CarCollectionPreview.css';

type CarRarity = 'common' | 'rare' | 'epic' | 'legendary';
const tiers: Record<CarRarity, {label: string; color: string; coins: number; stars: number}> = {
  common: {label: 'Обычный', color: '#8899a6', coins: 100000, stars: 15},
  rare: {label: 'Редкий', color: '#00aaff', coins: 500000, stars: 35},
  epic: {label: 'Эпический', color: '#aa55ff', coins: 2500000, stars: 75},
  legendary: {label: 'Легендарный', color: '#ffaa00', coins: 10000000, stars: 149},
};
const cars: {id: string; name: string; rarity: CarRarity}[] = [
  {id:'lada_niva',name:'Lada Niva',rarity:'common'},
  {id:'uaz_bukhanka',name:'UAZ Bukhanka',rarity:'common'},
  {id:'vw_transporter_t1',name:'Volkswagen Transporter T1',rarity:'rare'},
  {id:'bmw_e30',name:'BMW E30',rarity:'rare'},
  {id:'ford_mustang_gt',name:'Ford Mustang GT',rarity:'epic'},
  {id:'toyota_supra_mk4',name:'Toyota Supra MK4',rarity:'epic'},
  {id:'tesla_cybertruck',name:'Tesla Cybertruck',rarity:'legendary'},
  {id:'chevrolet_impala_1967',name:'Chevrolet Impala 1967',rarity:'legendary'},
];
const containers: {id:string; name:string; rarity:CarRarity}[] = [
  {id:'toolbox_common',name:'Ящик для инструментов',rarity:'common'},
  {id:'garage_box_rare',name:'Гаражный бокс',rarity:'rare'},
  {id:'trailer_epic',name:'Автомобильный трейлер',rarity:'epic'},
  {id:'vault_legendary',name:'Автомобильный сейф',rarity:'legendary'},
];

function Sprite({folder,id,name}:{folder:'cars'|'containers';id:string;name:string}) {
  const [failed,setFailed] = useState(false);
  return <div className="cc-sprite">
    {failed ? <span className="cc-fallback" role="img" aria-label={name}>{folder==='cars'?'🚘':'📦'}</span>
      : <img src={import.meta.env.BASE_URL+'assets/'+folder+'/'+id+'.png'} alt={name} width={512} height={512} loading="lazy" decoding="async" onError={()=>setFailed(true)} />}
  </div>;
}

type Collection = { coins?: number; stars_enabled?: boolean; owned: Record<string, number>; boxes: {rarity: CarRarity; count: number; next_id: string}[] };
type OpenResult = { ok: boolean; car_id: string; already_opened: boolean; collection: Collection };

type CoinPurchase = {rarity:CarRarity; id:string};
type CoinResult = {ok:boolean; error?:string; coins:number; collection:Collection};
function purchaseKey(initData:string) {
  try {
    const id=JSON.parse(new URLSearchParams(initData).get('user')??'{}').id;
    return Number.isSafeInteger(id) ? 'n0merok-car-coin-pending:'+id : '';
  } catch {return '';}
}
function readPending(key:string):CoinPurchase|null {
  try {
    const value=JSON.parse(key?localStorage.getItem(key)??'null':'null');
    return value && Object.prototype.hasOwnProperty.call(tiers,value.rarity) && typeof value.id==='string' && /^[0-9a-f-]{36}$/i.test(value.id) ? value : null;
  } catch {return null;}
}
export function CarCollectionPreview({ initData,onBalance,onBack }: {initData:string;onBalance:(coins:number)=>void;onBack:()=>void}) {
  const [view,setView]=useState<'cars'|'containers'>('cars');
  const [activeBox,setActiveBox]=useState(0);
  const track=useRef<HTMLDivElement>(null);
  function showBox(index:number){
    const target=Math.max(0,Math.min(containers.length-1,index));
    const el=track.current;
    if(el)el.scrollTo({left:el.clientWidth*target,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
    else setActiveBox(target);
  }
  function changeView(next:'cars'|'containers'){
    if(next===view)return;
    setView(next);setActiveBox(0);
  }

  const key=purchaseKey(initData);
  const [coinPending,setCoinPending]=useState<CoinPurchase|null>(()=>readPending(key));
  const [confirm,setConfirm]=useState<{rarity:CarRarity;currency:'coins'|'stars'}|null>(null);
  const [notice,setNotice]=useState('');
  function remember(value:CoinPurchase|null){
    setCoinPending(value);
    try {if(key){if(value)localStorage.setItem(key,JSON.stringify(value));else localStorage.removeItem(key);}} catch {/* memory retry remains */}
  }

  const [collection,setCollection] = useState<Collection|null>(null);
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [reward,setReward] = useState<string|null>(null);
  const [pending,setPending] = useState<{id:string;rarity:CarRarity}|null>(null);
  const lock = useRef(false);
  const request = useRef(0);

  async function refresh() {
    if(lock.current || !initData) return;
    lock.current = true;
    const token = ++request.current;
    setBusy(true);setError('');
    try {
      const result = await gameApi<Collection>(initData,'car_collection');
      if(request.current===token) {setCollection(result);if(typeof result.coins==='number')onBalance(result.coins);}
    } catch(e) { if(request.current===token) setError(e instanceof Error?e.message:'Не удалось загрузить коллекцию'); }
    finally { if(request.current===token){lock.current=false;setBusy(false);} }
  }
  useEffect(()=>{
    lock.current=false;
    setCollection(null);setPending(null);setReward(null);setCoinPending(readPending(key));setConfirm(null);setNotice('');setBusy(false);
    void refresh();
    return ()=>{++request.current;lock.current=false;};
  },[initData]);

  async function openBox(box:{id:string;rarity:CarRarity}) {
    if(lock.current || !initData) return;
    lock.current=true;
    const token=++request.current;
    setPending(box);setBusy(true);setError('');setReward(null);
    try {
      const result = await gameApi<OpenResult>(initData,'open_car_container',{containerId:box.id});
      if(request.current!==token) return;
      setCollection(old=>({...result.collection,coins:old?.coins,stars_enabled:old?.stars_enabled}));setReward(result.car_id);setPending(null);
    } catch(e) {
      if(request.current===token) setError((e instanceof Error?e.message:'Не удалось открыть контейнер')+'. Повтори открытие того же контейнера.');
    } finally { if(request.current===token){lock.current=false;setBusy(false);} }
  }
  async function buyCoins(order:CoinPurchase){
    if(lock.current||!initData)return;
    lock.current=true;const token=++request.current;
    remember(order);setConfirm(null);setBusy(true);setError('');setNotice('');
    try {
      const result=await gameApi<CoinResult>(initData,'buy_car_container_coins',{rarity:order.rarity,requestId:order.id});
      if(request.current!==token)return;
      if(!result.ok){remember(null);setError(result.error??'Покупка отклонена');return;}
      setCollection(old=>({...result.collection,coins:result.coins,stars_enabled:old?.stars_enabled}));
      onBalance(result.coins);remember(null);setNotice('Контейнер добавлен в инвентарь.');
    }catch(e){if(request.current===token)setError((e instanceof Error?e.message:'Ошибка покупки')+'. Повтори тот же запрос — повторного списания не будет.');}
    finally{if(request.current===token){lock.current=false;setBusy(false);}}
  }

  async function buyStars(rarity:CarRarity){
    if(lock.current||!initData||!collection?.stars_enabled)return;
    const tg=getTelegram();
    if(!tg||typeof tg.openInvoice!=='function'){setError('Открой игру в Telegram для оплаты Stars.');return;}
    lock.current=true;const token=++request.current;
    setConfirm(null);setBusy(true);setError('');setNotice('');
    try{
      const result=await gameApi<{invoice_url:string}>(initData,'car_create_invoice',{rarity});
      if(request.current!==token)return;
      const status=await new Promise<string>(resolve=>tg.openInvoice(result.invoice_url,resolve));
      if(request.current!==token)return;
      setNotice(status==='paid'||status==='pending'?'Ожидаем подтверждение сервера. Если контейнер ещё не появился, обнови коллекцию.':status==='cancelled'?'Оплата отменена.':'Оплата не завершена.');
    }catch(e){if(request.current===token)setError(e instanceof Error?e.message:'Ошибка оплаты Stars');}
    finally{if(request.current===token){lock.current=false;setBusy(false);void refresh();}}
  }
  const [filter,setFilter] = useState<CarRarity|'all'>('all');
  const visible = cars.filter(car=>filter==='all'||car.rarity===filter);
  return <section className="cc-panel" aria-label="Каталог автомобилей">
    <div className="cc-screen-header"><button type="button" className="cc-back" disabled={busy} onClick={onBack} aria-label="Назад в гараж">‹ Назад</button><h2>Коллекция машин</h2></div>
    <div className="cc-tabs" role="group" aria-label="Раздел коллекции"><button type="button" aria-pressed={view==='cars'} disabled={busy} onClick={()=>changeView('cars')}>Машины</button><button type="button" aria-pressed={view==='containers'} disabled={busy} onClick={()=>changeView('containers')}>Контейнеры</button></div>
    <div className="cc-heading"><h3>{view==='cars'?'Мои машины':'Магазин контейнеров'}</h3><span>{view==='cars'?(collection?cars.filter(c=>(collection.owned[c.id]??0)>0).length:'—')+' / '+cars.length:(activeBox+1)+' / '+containers.length}</span></div>
    
    {view==='containers'&&<p className="cc-note cc-balance">Баланс: <b>{collection?.coins?.toLocaleString('ru-RU')??'—'}</b> монет</p>}
    {notice && <p className="cc-note" role="status">{notice}</p>}
    {coinPending && !busy && <button className="cc-action" type="button" onClick={()=>void buyCoins(coinPending)}>Проверить / повторить покупку за монеты</button>}
    {confirm && <div className="cc-reward" role="group" aria-label="Подтверждение покупки">
      <b>{tiers[confirm.rarity].label} контейнер: {confirm.currency==='coins'?tiers[confirm.rarity].coins.toLocaleString('ru-RU')+' монет':tiers[confirm.rarity].stars+' Stars'}</b>
      <p className="cc-note">{cars.filter(c=>c.rarity===confirm.rarity).map(c=>c.name+' — 50%').join(' · ')}. Возможен дубликат, без обмена на деньги.</p>
      <button className="cc-action" type="button" disabled={busy} onClick={()=>{if(confirm.currency==='coins')void buyCoins({rarity:confirm.rarity,id:crypto.randomUUID()});else void buyStars(confirm.rarity);}}>Подтвердить покупку</button>
      <button className="cc-action" type="button" onClick={()=>setConfirm(null)}>Отмена</button>
    </div>}
    {busy && <p className="cc-note" role="status">Загрузка…</p>}
    {error && <p className="cc-error" role="alert">{error}</p>}
    {!initData && <p className="cc-note">Открой игру через Telegram для доступа к коллекции.</p>}
    {(error||view==='containers')&&<button className="cc-refresh" type="button" disabled={busy||!initData||!!pending} onClick={()=>void refresh()}>↻ Обновить</button>}
    {pending && !busy && <button className="cc-action" type="button" onClick={()=>void openBox(pending)}>Повторить открытие</button>}
    {reward && <div className="cc-reward cc-car-drop" style={{borderColor:tiers[cars.find(c=>c.id===reward)?.rarity??'common'].color,boxShadow:'0 0 24px '+tiers[cars.find(c=>c.id===reward)?.rarity??'common'].color+'66'}} role="status"><Sprite key={reward} folder="cars" id={reward} name={cars.find(c=>c.id===reward)?.name??reward}/><b>Получена машина: {cars.find(c=>c.id===reward)?.name??reward}</b></div>}
    {view==='cars' ? <><div className="cc-filters" aria-label="Редкость автомобилей">
      <button type="button" aria-pressed={filter==='all'} onClick={()=>setFilter('all')}>Все</button>
      {(Object.keys(tiers) as CarRarity[]).map(r=><button type="button" key={r} aria-pressed={filter===r} onClick={()=>setFilter(r)}>{tiers[r].label}</button>)}
    </div>
    <div className="cc-grid cc-car-grid">{visible.map(car=><article key={car.id} className="cc-card" style={{borderColor:tiers[car.rarity].color}}>
      <div className={collection && !collection.owned[car.id]?'cc-locked':''}><Sprite folder="cars" id={car.id} name={car.name}/></div>
      <h4>{car.name}</h4><small style={{color:tiers[car.rarity].color}}>{tiers[car.rarity].label}</small><small>{collection ? (collection.owned[car.id] ? 'В коллекции: ×'+collection.owned[car.id] : 'Не получена') : '—'}</small>
    </article>)}</div>
    </> : <>
    <div className="cc-carousel-nav"><button type="button" aria-label="Предыдущий контейнер" disabled={activeBox===0} onClick={()=>showBox(activeBox-1)}>‹</button><div className="cc-dots">{containers.map((b,i)=><button type="button" key={b.id} aria-label={b.name} aria-current={activeBox===i?'true':undefined} onClick={()=>showBox(i)} />)}</div><button type="button" aria-label="Следующий контейнер" disabled={activeBox===containers.length-1} onClick={()=>showBox(activeBox+1)}>›</button></div>
    <div className="cc-swipe-hint">← Листай вправо и влево →</div>
    <div className="cc-carousel" ref={track} onScroll={e=>{const el=e.currentTarget;if(el.clientWidth)setActiveBox(Math.max(0,Math.min(containers.length-1,Math.round(el.scrollLeft/el.clientWidth))));}}>{containers.map(box=><div className="cc-slide" key={box.id}><article className="cc-card cc-box-card" style={{borderColor:tiers[box.rarity].color}}>
      <Sprite folder="containers" id={box.id} name={box.name}/><h4>{box.name}</h4>
      <small style={{color:tiers[box.rarity].color}}>{tiers[box.rarity].label}</small>
      <div className="cc-contents"><h4>Что внутри</h4><p>Один автомобиль этой редкости. Возможен дубликат.</p><div className="cc-drop-grid">{cars.filter(c=>c.rarity===box.rarity).map(c=><div key={c.id} className="cc-drop-car"><Sprite folder="cars" id={c.id} name={c.name}/><span>{c.name}</span><b>50%</b></div>)}</div></div><div className="cc-buy-row">
      <button className="cc-action" type="button" disabled={busy||!!pending||!!coinPending||!!confirm||!collection||typeof collection.coins!=='number'||collection.coins<tiers[box.rarity].coins} onClick={()=>setConfirm({rarity:box.rarity,currency:'coins'})}>🪙 {tiers[box.rarity].coins.toLocaleString('ru-RU')}</button>
      <button className="cc-action" type="button" disabled={busy||!!pending||!!coinPending||!!confirm||!collection?.stars_enabled} onClick={()=>setConfirm({rarity:box.rarity,currency:'stars'})}>⭐ {tiers[box.rarity].stars} Stars</button>
      </div><small>Доступно: {collection?.boxes.find(b=>b.rarity===box.rarity)?.count??'—'}</small>
      <button className="cc-action" type="button" disabled={busy||!!pending||!!coinPending||!!confirm||!collection?.boxes.find(b=>b.rarity===box.rarity)?.next_id} onClick={()=>{const entry=collection?.boxes.find(b=>b.rarity===box.rarity);if(entry)void openBox({id:entry.next_id,rarity:entry.rarity});}}>Открыть</button>
    </article></div>)}</div>
    <p className="cc-note">Каждый контейнер содержит одну из двух машин своего уровня с равными шансами. {collection?.stars_enabled ? 'Поддержка платежей: команда /paysupport в боте.' : 'Покупки за Stars пока не активированы.'}</p></>}
  </section>;
}

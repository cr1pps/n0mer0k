import {NightMarket} from './NightMarket';
import {CollectorShowcase,type Showcase} from './CollectorShowcase';
import { LicensePlate } from './LicensePlate';
import { MARKET_RARITY_NAMES as rarityNames, MARKET_RARITY_COLORS as rarityColors } from '../config/plateRarities';
import { CarThumbnail } from './CarVisual';
import { orderedMarketListings, marketServerSort, marketRarityAllowed, marketQuery, type MarketSort, type MarketTypeFilter } from '../lib/marketPresentation';
import './MarketRefresh.css';

import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { FriendsPage, TradeDialog } from './Social';
import { AuctionPage } from './AuctionPage';

const MARKET_URL =
  'https://gudimsstrxjfoawmggab.supabase.co/functions/v1/market';

function MarketPlate({value}:{value:string}){
 return <div className="mk-plate-frame" title={value}><LicensePlate plate={value}/></div>;
}

type Listing = {
  id: string;
  item_type: 'plate' | 'car';
  item_name: string;
  rarity: string;
  price: number;
  stars?: boolean;
  seller_name: string;
  is_mine: boolean;
  created_at?: string;
};

type PublicProfile = { showcase?:Showcase|null; username: string | null; level: number; joined_at: string | null; plate_count: number; car_count: number; active_count: number; lots: Listing[] };
type MarketProps = {
  openProfile?:boolean;
  initData: string;
  onRefresh: () => void | Promise<void>;
};



const money = (value: number) =>
  Number(value).toLocaleString('ru-RU');

export async function marketApi(
  initData: string,
  action: string,
  payload: Record<string, unknown> = {}
) {
  const response = await fetch(MARKET_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      ...payload,
      initData,
      action,
    }),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.error || 'Ошибка рынка');
  }

  return result.data;
}



type MarketTab = 'showcase' | 'bids' | 'mine' | 'trades' | 'night';
type MarketType = 'plate' | 'car';
type TypeFilter = MarketTypeFilter;
const pageSize = 30;

export function Market({ initData, onRefresh, openProfile }: MarketProps) {
  const [tab,setTab] = useState<MarketTab>('showcase');
  const [itemType,setItemType] = useState<TypeFilter>('all');
  const [search,setSearch] = useState('');
  const [rarity,setRarity] = useState('');
  const [sort,setSort] = useState<MarketSort>('newest');
  const [items,setItems] = useState<Listing[]>([]);
  const [next,setNext] = useState<Partial<Record<MarketType,number>>>({});
  const [loading,setLoading] = useState(true);
  const [moreLoading,setMoreLoading] = useState(false);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [actionError,setActionError] = useState('');
  const [notice,setNotice] = useState('');
  const [needsSync,setNeedsSync]=useState(false);
  async function syncInventory(){
    try{await onRefresh();setNeedsSync(false);}
    catch{setNeedsSync(true);}
  }
  const [reload,setReload] = useState(0);
  const [starsOnly,setStarsOnly]=useState(false);
  const [wallet,setWallet]=useState<number|null>(null);
  useEffect(()=>{
    let live=true;
    if(initData) marketApi(initData,'wallet').then(n=>{if(live)setWallet(Number(n))}).catch(()=>{if(live)setWallet(null)});
    return ()=>{live=false};
  },[initData,reload]);
  const [selected,setSelected] = useState<Listing|null>(null);
  const [tradeOpen,setTradeOpen]=useState(false);
  const [profileTarget,setProfileTarget] = useState<{listingId:string|null; name:string}|null>(openProfile?{listingId:null,name:'Мой профиль'}:null);
  const [profile,setProfile] = useState<PublicProfile|null>(null);
  const [profileLoading,setProfileLoading] = useState(false);
  const [profileError,setProfileError] = useState('');
  const [profileRetry,setProfileRetry] = useState(0);
  useEffect(()=>{
    let active=true;
    setProfile(null);setProfileError('');
    if(!profileTarget){setProfileLoading(false);return;}
    setProfileLoading(true);
    void (async()=>{
      try {
        const data = await marketApi(initData,'profile',{listingId:profileTarget.listingId});
        if(!data||typeof data!=='object'||!Array.isArray(data.lots)) throw new Error('Профиль недоступен');
        if(active)setProfile(data as PublicProfile);
      } catch(e){if(active)setProfileError(e instanceof Error?e.message:'Не удалось загрузить профиль');}
      finally{if(active)setProfileLoading(false);}
    })();
    return()=>{active=false;};
  },[initData,profileTarget,profileRetry,reload]);
  const generation = useRef(0);
  const moreLock = useRef(false);
  const confirmLock = useRef(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const dialogTitle = useId();

  async function fetchPage(type:MarketType, offset:number):Promise<Listing[]> {
    const data:unknown = await marketApi(initData,'list',{
      itemType:type, search:marketQuery(type,search), rarity:rarity||null, sort:marketServerSort(sort),
      v2:true, stars:starsOnly, mine:tab==='mine', offset, limit:pageSize,
    });
    if(!Array.isArray(data)) throw new Error('Некорректный ответ рынка');
    return data as Listing[];
  }

  useEffect(()=>{
    const token=++generation.current;
    moreLock.current=false;
    setMoreLoading(false);setError('');setNext({});setItems([]);
    if(tab==='bids'||tab==='trades'||tab==='night'){setLoading(false);return;}
    setLoading(true);
    const types:MarketType[]=itemType==='all'?['plate','car']:[itemType];
    const timer=setTimeout(async()=>{
      try{
        if(!initData)throw new Error('Открой игру через Telegram');
        const result=await Promise.all(types.map(async type=>({type,rows:await fetchPage(type,0)})));
        if(generation.current!==token)return;
        const offsets:Partial<Record<MarketType,number>>={};
        for(const entry of result)if(entry.rows.length>=pageSize)offsets[entry.type]=entry.rows.length;
        setNext(offsets);
        setItems(orderedMarketListings(result.flatMap(entry=>entry.rows),sort));
      }catch(e){if(generation.current===token)setError(e instanceof Error?e.message:'Ошибка загрузки рынка');}
      finally{if(generation.current===token)setLoading(false);}
    },search?180:0);
    return()=>{clearTimeout(timer);++generation.current;};
  },[initData,tab,itemType,search,rarity,sort,reload,starsOnly]);

  async function loadMore(){
    if(moreLock.current||loading||busy)return;
    const types=(Object.keys(next) as MarketType[]);
    if(!types.length)return;
    moreLock.current=true;
    const token=generation.current;
    setMoreLoading(true);setError('');
    try{
      const result=await Promise.all(types.map(async type=>({type,offset:next[type]!,rows:await fetchPage(type,next[type]!)})));
      if(generation.current!==token)return;
      const offsets:Partial<Record<MarketType,number>>={};
      for(const entry of result)if(entry.rows.length>=pageSize)offsets[entry.type]=entry.offset+entry.rows.length;
      setNext(offsets);
      setItems(previous=>{
        const combined=new Map(previous.map(item=>[item.id,item]));
        for(const entry of result)for(const item of entry.rows)combined.set(item.id,item);
        return orderedMarketListings([...combined.values()],sort);
      });
    }catch(e){if(generation.current===token)setError(e instanceof Error?e.message:'Не удалось загрузить ещё лоты');}
    finally{if(generation.current===token){moreLock.current=false;setMoreLoading(false);}}
  }

  useEffect(()=>{
    if(!selected)return;
    const dialog=dialogRef.current;
    if(!dialog)return;
    dialog.showModal();
    return()=>{if(dialog.open)dialog.close();};
  },[selected]);

  async function confirmAction(internal=false){
    if(!selected||confirmLock.current)return;
    confirmLock.current=true;
    setBusy(true);setActionError('');setNotice('');
    try{
      if(selected.stars && !selected.is_mine && !internal){
        const app=(window as unknown as {Telegram?:{WebApp?:{openInvoice?:(url:string,cb:(status:string)=>void)=>void}}}).Telegram?.WebApp;
        if(!app?.openInvoice)throw new Error('Для оплаты открой игру в Telegram');
        const invoice=await marketApi(initData,'starInvoice',{listingId:selected.id});
        const status=await new Promise<string>(resolve=>app.openInvoice!(invoice.url,resolve));
        if(status==='cancelled')return;
        if(status==='failed')throw new Error('Оплата не прошла');
        let done=false;
        for(let i=0;i<8;i++){
          if(await marketApi(initData,'starStatus',{payload:invoice.payload}).catch(()=>false)){done=true;break;}
          await new Promise(resolve=>setTimeout(resolve,1000));
        }
        if(!done){
          setSelected(null);setReload(n=>n+1);
          setNotice('Платёж пока не подтверждён. Проверь гараж и чек Telegram. Не оплачивай повторно. Поддержка — /paysupport в боте.');
          return;
        }
      } else await marketApi(initData,selected.is_mine?'cancel':internal?'payWallet':'buy',{listingId:selected.id});
      setNotice(selected.is_mine?'Объявление снято с продажи':'Покупка успешно завершена');
      setSelected(null);setReload(value=>value+1);
      await syncInventory();
    }catch(e){setActionError(e instanceof Error?e.message:'Не удалось выполнить операцию');}
    finally{confirmLock.current=false;setBusy(false);}
  }

  function renderLot(item:Listing, showSeller=true){
    return <article key={item.id} className="mk-row" data-mine={item.is_mine} style={{'--mk-lot-tone':rarityColors[item.rarity]||'#9CA3AF'} as CSSProperties}>
      <div className="mk-visual">{item.item_type==='plate'?<MarketPlate value={item.item_name} />:<CarThumbnail id={item.item_name} name={item.item_name.replace(/_/g,' ')} width={112} height={55} market/>}</div>
      <div className="mk-info"><span className="mk-lot-kind">{item.item_type==='plate'?'Номер':'Автомобиль'}{item.is_mine?' · Мой лот':''}</span><strong className="mk-price">{money(item.price)} {item.stars?'⭐':'₽'}</strong>{item.item_type==='car'&&<span className="mk-model">{item.item_name.replace(/_/g,' ').toUpperCase()}</span>}<span className="mk-rarity" style={{color:rarityColors[item.rarity]||'#bcbcbc'}}>{rarityNames[item.rarity]||item.rarity}</span>
      {showSeller&&<button type="button" className="mk-seller" title="Открыть профиль продавца" onClick={()=>setProfileTarget({listingId:item.id,name:item.seller_name||'Игрок'})}>{item.seller_name||'Игрок'}{item.is_mine?' · ты':''} ›</button>}</div>
      <button type="button" className={'mk-buy'+(item.is_mine?' mk-cancel':'')} disabled={busy} onClick={()=>{setActionError('');setSelected(item);}}>{item.is_mine?'Снять':'Купить'}</button>
    </article>;
  }
  return <section className="market-page market-compact" aria-label={profileTarget?'Профиль игрока':'Рынок игроков'}>
    {needsSync&&<div className="market-notice" role="status">Сделка завершена. Обнови баланс и гараж.
      <button type="button" className="sync-inventory" disabled={busy} onClick={async()=>{
        setBusy(true);try{await syncInventory();}finally{setBusy(false);}
      }}>{busy?'Обновляем…':'Обновить данные'}</button></div>}
    {!needsSync&&notice&&<div className="market-notice"  role="status">{notice}</div>}
    {wallet!==null&&<div className="mk-note">Игровые звёзды · {money(wallet)} ★</div>}
    {profileTarget?<>
      <div className="mk-profile-head"><button type="button" className="mk-profile-back" onClick={()=>setProfileTarget(null)}>‹ Рынок</button><h2>Профиль игрока</h2></div>
      {profileLoading?<div className="mk-empty" role="status">Загрузка профиля…</div>:profile?<>
        <div className="mk-profile-card"><div className="mk-profile-identity"><div className="mk-profile-avatar">{(profile.username||profileTarget.name||'И').replace(/^@/,'').slice(0,1).toUpperCase()}</div><div><strong>{profile.username||profileTarget.name}</strong><small>Уровень {profile.level}{profile.joined_at?' · В игре с '+new Date(profile.joined_at).toLocaleDateString('ru-RU'):''}</small></div></div><div className="mk-profile-stats"><div><strong>{money(profile.plate_count)}</strong><small>Вне сейфа</small></div><div><strong>{money(profile.car_count)}</strong><small>Машины</small></div><div><strong>{money(profile.active_count)}</strong><small>Лоты</small></div></div></div>
        {profile.showcase&&<CollectorShowcase data={profile.showcase} level={profile.level} save={async value=>{
          const updated=await marketApi(initData,'save_profile',value);
          if(!updated?.showcase)throw new Error('Проверь изменения после обновления');
          setProfile(updated);
        }}/>}
        {profileTarget.listingId&&<button type="button" className="mk-profile-back" onClick={()=>setTradeOpen(true)}>⇄ Обмен номерами</button>}
        {tradeOpen&&profileTarget.listingId&&<TradeDialog initData={initData} listingId={profileTarget.listingId} onClose={()=>setTradeOpen(false)}/>}
        <h3 className="mk-profile-lots-title">Активные лоты</h3>
        {profile.lots.length?<div className="mk-list">{profile.lots.map(item=>renderLot(item,false))}</div>:<div className="mk-empty">Нет активных объявлений</div>}
        {profile.active_count>profile.lots.length&&<p className="mk-note">Показано {profile.lots.length} из {profile.active_count} лотов.</p>}
      </>:<div className="mk-empty"><h3>{profileTarget.name}</h3><p role="alert">{profileError||'Профиль пока недоступен'}</p><button type="button" className="mk-profile-back" onClick={()=>setProfileRetry(n=>n+1)}>Повторить</button></div>}
    </>:<>
    <div className="mk-profile-head"><h2 className="mk-title">Рынок</h2><button type="button" className="mk-profile-back" onClick={()=>setProfileTarget({listingId:null,name:'Мой профиль'})}>Мой профиль</button></div>
    <div className="mk-tabs" role="group" aria-label="Раздел рынка">
      {([['showcase','Витрина','▦'],['bids','Аукцион','⚖'],['mine','Мои лоты','▤'],['trades','Обмены','⇄']] as const).map(([id,label,icon])=><button type="button" key={id} className={'mk-nav-'+id} aria-pressed={tab===id} onClick={()=>{setTab(id);setNotice('');}}><span aria-hidden="true">{icon}</span>{label}</button>)}
    </div>
    {(tab==='showcase'||tab==='night')&&<button type="button" className="nm-entry" aria-expanded={tab==='night'} onClick={()=>{setTab(tab==='night'?'showcase':'night');setNotice('');}}>
      {tab==='night'?'‹ Вернуться к витрине':'☾ Ночной рынок'}<small>{tab==='night'?'Рынок игроков':'22:00–06:00 МСК ›'}</small>
    </button>}
    {tab==='night'?<NightMarket key={initData} load={order=>marketApi(initData,order?'night_buy':'night_state',order)} sync={onRefresh}/>:tab==='trades'?<FriendsPage tradesOnly initData={initData} onBalance={()=>{}} onChanged={()=>{setReload(v=>v+1);return onRefresh();}}/>:tab==='bids'?<AuctionPage initData={initData} onChanged={()=>{setReload(v=>v+1);void onRefresh();}}/>:<>
      <div className="mk-searchbar">
        <input type="search" maxLength={100} aria-label="Поиск лотов" value={search} placeholder="Поиск: 777, BMW…" onChange={e=>setSearch(e.target.value)}/>
        <select aria-label="Сортировка" value={sort} onChange={e=>setSort(e.target.value as MarketSort)}>
          <option value="newest">Новые</option>
          <option value="price_asc">Дешевле</option>
          <option value="price_desc">Дороже</option>
          <option value="rarity_desc">По редкости</option>
        </select>
        <button type="button" aria-label="Обновить рынок" disabled={loading||moreLoading||busy} onClick={()=>setReload(n=>n+1)}>↻</button>
      </div>
      <details className="market-filters"><summary>Фильтры{(itemType!=='all'||starsOnly||rarity)?' · применены':''}</summary>
      <div className="mk-chips" role="group" aria-label="Тип лота">
        {([['all','Всё'],['plate','Номера'],['car','Машины']] as const).map(([id,label])=><button type="button" key={id} aria-pressed={itemType===id} onClick={()=>{setItemType(id);if(!marketRarityAllowed(id,rarity))setRarity('');}}>{label}</button>)}
        <button type="button" aria-pressed={starsOnly} onClick={()=>setStarsOnly(v=>!v)}>⭐ За звёзды</button>
      </div>
      <div className="mk-chips" role="group" aria-label="Редкость">
        <button type="button" aria-pressed={rarity===''} onClick={()=>setRarity('')}>Любая редкость</button>
        {Object.entries(rarityNames).filter(([id])=>marketRarityAllowed(itemType,id)).map(([id,label])=><button type="button" key={id} aria-pressed={rarity===id} onClick={()=>setRarity(id)}><span className="mk-dot" style={{background:rarityColors[id]}}/>{label}</button>)}
      </div>

      </details><div className="mk-summary"><span>{loading?'Поиск объявлений…':'Загружено: '+items.length+(Object.keys(next).length?' · есть ещё':'')}</span><button type="button" className="mk-reset" onClick={()=>{setSearch('');setRarity('');setItemType('all');setSort('newest');setStarsOnly(false);}}>Сбросить фильтры</button></div>
      {sort!=='newest'&&<p className="mk-note mk-sort-note">{sort==='rarity_desc'?'По редкости среди загруженных лотов.':'Стоимость сравнивается отдельно в ₽ и Stars среди загруженных лотов.'}</p>}
      {error&&<div className="market-error" role="alert">{error}</div>}
      {loading?<div className="mk-empty" role="status">Загрузка рынка…</div>:items.length===0?
        (!error&&<div className="mk-empty"><h3>Лотов пока нет</h3><p>{tab==='mine'?'Выстави номер или машину из гаража.':'Попробуй изменить фильтры.'}</p></div>):
        <div className="mk-list">
          {items.map(item=>renderLot(item))}
          {Object.keys(next).length>0&&<button type="button" className="mk-more" disabled={moreLoading||busy} onClick={()=>void loadMore()}>{moreLoading?'Загрузка…':'Показать ещё'}</button>}
        </div>}
      <p className="mk-note">Комиссия за монеты 5% · за звёзды 10%</p>
    </>}
    </>}
    {selected&&createPortal(
      <dialog ref={dialogRef} className="market-sell-dialog" aria-labelledby={dialogTitle} onCancel={e=>{e.preventDefault();if(!busy)setSelected(null);}} onClick={e=>{if(e.target===e.currentTarget&&!busy)setSelected(null);e.stopPropagation();}}>
        <div className="market-sell-body">
          <header className="market-sell-header"><div><small>РЫНОК ИГРОКОВ</small><h3 id={dialogTitle}>{selected.is_mine?'Снять объявление?':'Подтверждение покупки'}</h3></div><button type="button" className="market-sell-close" disabled={busy} aria-label="Закрыть" onClick={()=>setSelected(null)}>×</button></header>
          <div className="market-sell-preview">{selected.item_type==='plate'?<MarketPlate value={selected.item_name} />:<div className="mk-dialog-car"><CarThumbnail id={selected.item_name} name={selected.item_name.replace(/_/g,' ')} eager width={180} height={95} market/></div>}<strong className="market-price">{money(selected.price)} {selected.stars?'⭐':'₽'}</strong></div>
          <p className="market-sell-note">{selected.is_mine?'Предмет останется в твоей коллекции.':'Предмет будет добавлен в твою коллекцию.'}</p>
          {selected.stars&&!selected.is_mine&&<>
            <p className="market-sell-note">Игровые звёзды можно потратить только в игре. Вывода в Telegram нет.</p>
            {wallet!==null&&<button type="button" className="market-buy" disabled={busy||wallet<selected.price} onClick={()=>void confirmAction(true)}>Из игры · {money(selected.price)} ★ (есть {money(wallet)})</button>}
          </>}
          {actionError&&<div className="market-error" role="alert">{actionError}</div>}
          <div className="market-sell-actions"><button type="button" className="market-cancel" disabled={busy} onClick={()=>setSelected(null)}>Отмена</button><button type="button" className="market-buy" disabled={busy} onClick={()=>void confirmAction()}>{busy?'Подождите…':selected.stars&&!selected.is_mine?'Telegram ⭐':'Подтвердить'}</button></div>
        </div>
      </dialog>,document.body)}
  </section>;
}

export function MarketSellButton({
  initData,
  itemType,
  itemId,
  itemName,
  onListed,
  className,
}: {
  initData: string;
  itemType: 'plate' | 'car';
  itemId: string | number;
  itemName: string;
  onListed?: () => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [stars,setStars]=useState(false);
  const unit=stars?'★':'₽';
  const [price, setPrice] = useState('');
  const [busy, setBusy] = useState(false);
  const [listed, setListed] = useState(false);
  const [error, setError] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const amount = Number(price);
  const valid = Number.isSafeInteger(amount) && amount > 0 && (stars ? amount<=10000 && amount%10===0 : amount<=1000000000000);
  const commission = valid ? (stars ? amount/10 : Math.ceil(amount * 0.05)) : 0;

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      triggerRef.current?.focus({ preventScroll: true });
    };
  }, [open]);

  async function submit() {
    if (!valid || busy || listed || !initData) return;
    setBusy(true);
    setError('');
    try {
      await marketApi(initData, 'create', {
        itemType,
        itemId: String(itemId),
        price: amount, stars,
      });
      setListed(true);
      setOpen(false);
      onListed?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка выставления на рынок');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={['market-sell-trigger', className].filter(Boolean).join(' ')}
        aria-label={listed ? 'Предмет на рынке' : 'Выставить на рынок'}
        disabled={listed || !initData}
        onClick={() => {
          setStars(false);setPrice('');
          setError('');
          setOpen(true);
        }}
      >
        {listed ? 'На рынке' : 'Выставить'}
      </button>

      {open && createPortal(
        <dialog
          ref={dialogRef}
          className="market-sell-dialog"
          aria-labelledby={titleId}
          onCancel={e => {
            e.preventDefault();
            if (!busy) setOpen(false);
          }}
          onClick={e => {
            if (e.target === e.currentTarget && !busy) setOpen(false);
            e.stopPropagation();
          }}
        >
          <form className="market-sell-body" onSubmit={e => { e.preventDefault(); void submit(); }}>
            <header className="market-sell-header">
              <div>
                <small>РЫНОК ИГРОКОВ</small>
                <h3 id={titleId}>Выставить на рынок</h3>
              </div>
              <button type="button" className="market-sell-close" aria-label="Закрыть" disabled={busy} onClick={() => setOpen(false)}>×</button>
            </header>
            <div className="market-sell-preview">
              {itemType === 'plate' ? <MarketPlate value={itemName} /> : <strong>{itemName}</strong>}
              <small>{itemType === 'plate' ? 'Номерной знак' : 'Автомобиль'}</small>
            </div>
            <div className="mk-chips" role="group" aria-label="Валюта продажи">
              <button type="button" disabled={busy} aria-pressed={!stars} onClick={()=>{setStars(false);setPrice('')}}>₽ Монеты</button>
              <button type="button" disabled={busy} aria-pressed={stars} onClick={()=>{setStars(true);setPrice('')}}>⭐ Звёзды</button>
            </div>
            {stars&&<p className="market-sell-note">От 10 до 10 000 с шагом 10. Ты получишь игровые звёзды ★ для покупок на рынке. Вывода в Telegram нет.</p>}
            <label className="market-sell-label">
              Цена продажи
              <input
                type="number"
                inputMode="numeric"
                min={stars?10:1}
                max={stars?10000:1000000000000}
                step={stars?10:1}
                placeholder={stars?'Цена в звёздах':'Введите сумму в ₽'}
                value={price}
                disabled={busy}
                onChange={e => setPrice(e.target.value)}
              />
            </label>
            <div className="market-sell-totals">
              <div><span>Цена</span><b>{money(valid ? amount : 0)} {stars?'⭐':'₽'}</b></div>
              <div><span>Комиссия {stars?10:5}%</span><b>−{money(commission)} {unit}</b></div>
              <div><span>Ты получишь</span><b>{money(valid ? amount - commission : 0)} {unit}</b></div>
            </div>
            <p className="market-sell-note">Пока объявление активно, предмет нельзя продать или передать другим способом.</p>
            {error && <div className="market-error" role="alert">{error}</div>}
            <div className="market-sell-actions">
              <button type="button" className="market-cancel" disabled={busy} onClick={() => setOpen(false)}>Отмена</button>
              <button type="submit" className="market-buy" disabled={!valid || busy}>{busy ? 'Выставляем...' : 'Подтвердить'}</button>
            </div>
          </form>
        </dialog>,
        document.body
      )}
    </>
  );
}

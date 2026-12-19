
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const MARKET_URL =
  'https://gudimsstrxjfoawmggab.supabase.co/functions/v1/market';

type Listing = {
  id: string;
  item_type: 'plate' | 'car';
  item_name: string;
  rarity: string;
  price: number;
  seller_name: string;
  is_mine: boolean;
  created_at?: string;
};

type MarketProps = {
  initData: string;
  onRefresh: () => void | Promise<void>;
};

const rarityNames: Record<string, string> = {
  common: 'Обычный',
  uncommon: 'Необычный',
  rare: 'Редкий',
  epic: 'Эпический',
  legendary: 'Легендарный',
  mythic: 'Мифический',
  exclusive: 'Эксклюзивный',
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


const rarityColors: Record<string, string> = {
  common: '#a4a4a7', uncommon: '#42ca68', rare: '#4d9dff',
  epic: '#bd86ff', legendary: '#f5cb4e', mythic: '#ff527f', exclusive: '#ff9e22',
};
type MarketTab = 'showcase' | 'bids' | 'mine';
type MarketType = 'plate' | 'car';
type TypeFilter = MarketType | 'all';
const pageSize = 30;

function orderedListings(rows: Listing[], sort: string) {
  return [...rows].sort((a,b) => {
    if(sort === 'price_asc') return Number(a.price)-Number(b.price);
    if(sort === 'price_desc') return Number(b.price)-Number(a.price);
    return (Date.parse(b.created_at || '') || 0)-(Date.parse(a.created_at || '') || 0);
  });
}

export function Market({ initData, onRefresh }: MarketProps) {
  const [tab,setTab] = useState<MarketTab>('showcase');
  const [itemType,setItemType] = useState<TypeFilter>('all');
  const [search,setSearch] = useState('');
  const [rarity,setRarity] = useState('');
  const [sort,setSort] = useState('newest');
  const [items,setItems] = useState<Listing[]>([]);
  const [next,setNext] = useState<Partial<Record<MarketType,number>>>({});
  const [loading,setLoading] = useState(true);
  const [moreLoading,setMoreLoading] = useState(false);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [actionError,setActionError] = useState('');
  const [notice,setNotice] = useState('');
  const [reload,setReload] = useState(0);
  const [selected,setSelected] = useState<Listing|null>(null);
  const generation = useRef(0);
  const moreLock = useRef(false);
  const confirmLock = useRef(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const dialogTitle = useId();

  async function fetchPage(type:MarketType, offset:number):Promise<Listing[]> {
    const data:unknown = await marketApi(initData,'list',{
      itemType:type, search:search.trim(), rarity:rarity||null, sort,
      mine:tab==='mine', offset, limit:pageSize,
    });
    if(!Array.isArray(data)) throw new Error('Некорректный ответ рынка');
    return data as Listing[];
  }

  useEffect(()=>{
    const token=++generation.current;
    moreLock.current=false;
    setMoreLoading(false);setError('');setNext({});setItems([]);
    if(tab==='bids'){setLoading(false);return;}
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
        setItems(orderedListings(result.flatMap(entry=>entry.rows),sort));
      }catch(e){if(generation.current===token)setError(e instanceof Error?e.message:'Ошибка загрузки рынка');}
      finally{if(generation.current===token)setLoading(false);}
    },search?180:0);
    return()=>{clearTimeout(timer);++generation.current;};
  },[initData,tab,itemType,search,rarity,sort,reload]);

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
        return orderedListings([...combined.values()],sort);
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

  async function confirmAction(){
    if(!selected||confirmLock.current)return;
    confirmLock.current=true;
    setBusy(true);setActionError('');setNotice('');
    try{
      await marketApi(initData,selected.is_mine?'cancel':'buy',{listingId:selected.id});
      setNotice(selected.is_mine?'Объявление снято с продажи':'Покупка успешно завершена');
      setSelected(null);setReload(value=>value+1);
      try{await onRefresh();}
      catch{setNotice('Операция выполнена. Перезайди в игру для обновления гаража и баланса.');}
    }catch(e){setActionError(e instanceof Error?e.message:'Не удалось выполнить операцию');}
    finally{confirmLock.current=false;setBusy(false);}
  }

  return <section className="market-page market-compact" aria-label="Рынок игроков">
    <h2 className="mk-title">Рынок</h2>
    <div className="mk-tabs" role="group" aria-label="Раздел рынка">
      {([['showcase','Витрина'],['bids','Ставки'],['mine','Мои лоты']] as const).map(([id,label])=><button type="button" key={id} aria-pressed={tab===id} onClick={()=>{setTab(id);setNotice('');}}>{label}</button>)}
    </div>
    {tab==='bids'?<div className="mk-empty">
      <h3>Ставки и аукционы</h3>
      <p>Аукционы ещё не подключены к серверу. Здесь будут активные лоты и твои ставки.</p>
    </div>:<>
      <div className="mk-searchbar">
        <input aria-label="Поиск лотов" value={search} placeholder="Поиск: 777, BMW…" onChange={e=>setSearch(e.target.value)}/>
        <select aria-label="Сортировка" value={sort} onChange={e=>setSort(e.target.value)}>
          <option value="newest">Новые</option>
          <option value="price_asc">Дешевле</option>
          <option value="price_desc">Дороже</option>
        </select>
        <button type="button" aria-label="Обновить рынок" disabled={loading||moreLoading||busy} onClick={()=>setReload(n=>n+1)}>↻</button>
      </div>
      <div className="mk-chips" role="group" aria-label="Тип лота">
        {([['all','Всё'],['plate','Номера'],['car','Машины']] as const).map(([id,label])=><button type="button" key={id} aria-pressed={itemType===id} onClick={()=>setItemType(id)}>{label}</button>)}
        <button type="button" disabled title="Продажа за Stars ещё не подключена">⭐ За звёзды</button>
      </div>
      <div className="mk-chips" role="group" aria-label="Редкость">
        <button type="button" aria-pressed={rarity===''} onClick={()=>setRarity('')}>Любая редкость</button>
        {Object.entries(rarityNames).map(([id,label])=><button type="button" key={id} aria-pressed={rarity===id} onClick={()=>setRarity(id)}><span className="mk-dot" style={{background:rarityColors[id]}}/>{label}</button>)}
      </div>
      {notice&&<div className="market-notice" role="status">{notice}</div>}
      {error&&<div className="market-error" role="alert">{error}</div>}
      {loading?<div className="mk-empty" role="status">Загрузка рынка…</div>:items.length===0?
        (!error&&<div className="mk-empty"><h3>Лотов пока нет</h3><p>{tab==='mine'?'Выстави номер или машину из гаража.':'Попробуй изменить фильтры.'}</p></div>):
        <div className="mk-list">
          {items.map(item=><article key={item.id} className="mk-row">
            <div className="mk-visual">
              {item.item_type==='plate'?<div className="market-plate" title={item.item_name}>{item.item_name}</div>:
                <img width={112} height={55} loading="lazy" decoding="async" src={import.meta.env.BASE_URL+'assets/cars/'+encodeURIComponent(item.item_name)+'.png'} alt={item.item_name.replace(/_/g,' ')} onError={e=>{e.currentTarget.style.visibility='hidden';}}/>}
            </div>
            <div className="mk-info">
              <strong className="mk-price">{money(item.price)} ₽</strong>
              {item.item_type==='car'&&<span className="mk-model">{item.item_name.replace(/_/g,' ').toUpperCase()}</span>}
              <span className="mk-rarity" style={{color:rarityColors[item.rarity]||'#bcbcbc'}}>{rarityNames[item.rarity]||item.rarity}</span>
              <span className="mk-seller" title={item.seller_name||'Игрок'}>{item.seller_name||'Игрок'}{item.is_mine?' · ты':''}</span>
            </div>
            <button type="button" className={'mk-buy'+(item.is_mine?' mk-cancel':'')} disabled={busy} onClick={()=>{setActionError('');setSelected(item);}}>{item.is_mine?'Снять':'Купить'}</button>
          </article>)}
          {Object.keys(next).length>0&&<button type="button" className="mk-more" disabled={moreLoading||busy} onClick={()=>void loadMore()}>{moreLoading?'Загрузка…':'Показать ещё'}</button>}
        </div>}
      <p className="mk-note">Комиссия рынка — 5%</p>
    </>}
    {selected&&createPortal(
      <dialog ref={dialogRef} className="market-sell-dialog" aria-labelledby={dialogTitle} onCancel={e=>{e.preventDefault();if(!busy)setSelected(null);}} onClick={e=>{if(e.target===e.currentTarget&&!busy)setSelected(null);e.stopPropagation();}}>
        <div className="market-sell-body">
          <header className="market-sell-header"><div><small>РЫНОК ИГРОКОВ</small><h3 id={dialogTitle}>{selected.is_mine?'Снять объявление?':'Подтверждение покупки'}</h3></div><button type="button" className="market-sell-close" disabled={busy} aria-label="Закрыть" onClick={()=>setSelected(null)}>×</button></header>
          <div className="market-sell-preview">{selected.item_type==='plate'?<div className="market-plate">{selected.item_name}</div>:<strong>{selected.item_name.replace(/_/g,' ')}</strong>}<strong className="market-price">{money(selected.price)} ₽</strong></div>
          <p className="market-sell-note">{selected.is_mine?'Предмет останется в твоей коллекции.':'Предмет будет добавлен в твою коллекцию.'}</p>
          {actionError&&<div className="market-error" role="alert">{actionError}</div>}
          <div className="market-sell-actions"><button type="button" className="market-cancel" disabled={busy} onClick={()=>setSelected(null)}>Отмена</button><button type="button" className="market-buy" disabled={busy} onClick={()=>void confirmAction()}>{busy?'Подождите…':'Подтвердить'}</button></div>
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
  const [price, setPrice] = useState('');
  const [busy, setBusy] = useState(false);
  const [listed, setListed] = useState(false);
  const [error, setError] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const amount = Number(price);
  const valid = Number.isSafeInteger(amount) && amount > 0 && amount <= 1000000000000;
  const commission = valid ? Math.ceil(amount * 0.05) : 0;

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
        price: amount,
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
          setPrice('');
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
              {itemType === 'plate' ? <div className="market-plate">{itemName}</div> : <strong>{itemName}</strong>}
              <small>{itemType === 'plate' ? 'Номерной знак' : 'Автомобиль'}</small>
            </div>
            <label className="market-sell-label">
              Цена продажи
              <input
                type="number"
                inputMode="numeric"
                min="1"
                max="1000000000000"
                step="1"
                placeholder="Введите сумму в ₽"
                value={price}
                disabled={busy}
                onChange={e => setPrice(e.target.value)}
              />
            </label>
            <div className="market-sell-totals">
              <div><span>Цена</span><b>{money(valid ? amount : 0)} ₽</b></div>
              <div><span>Комиссия 5%</span><b>−{money(commission)} ₽</b></div>
              <div><span>Ты получишь</span><b>{money(valid ? amount - commission : 0)} ₽</b></div>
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

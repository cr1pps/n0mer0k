import {MARKET_RARITY_NAMES as rarityNames, MARKET_RARITY_COLORS as colors} from '../config/plateRarities';
import {useCallback,useEffect,useRef,useState,type CSSProperties} from 'react';
import {gameApi} from '../lib/gameApi';
import {CompactGaragePlate} from './GaragePlate';
import {GameDialog} from './GameDialog';
import './AuctionPage.css';

type Lot={id:string;plate:string;plate_kind?:string;rarity:string;opening_price:number;bid:number;ends_at:string;status:string;mine:boolean;leading:boolean|null;has_bid:boolean;seller_name:string;min_bid:number};
type Plate={id:number;plate:string;reward:number;rarity?:string;plate_kind?:string};
type State={coins:number;items:Lot[];plates:Plate[]};
type Panel={mode:'create'}|{mode:'bid'|'cancel';id:string;previousBid:number;wasLeading:boolean};
const tabs=[['all','Торги'],['mine','Продаю'],['leading','Лидирую'],['history','Итоги']] as const;
const money=(n:number)=>Number(n).toLocaleString('ru-RU')+' ₽';
const normalize=(s:string)=>s.toUpperCase().replace(/[\s-]/g,'').replace(/[ABEKMHOPCTYX]/g,c=>'АВЕКМНОРСТУХ'['ABEKMHOPCTYX'.indexOf(c)]);
const current=(l:Lot)=>l.bid||l.opening_price;
const active=(l:Lot,now:number)=>l.status==='active'&&Date.parse(l.ends_at)>now;
const proceeds=(n:number)=>n-Math.ceil(n/20);
function countdown(l:Lot,now:number){
 const s=Math.max(0,Math.ceil((Date.parse(l.ends_at)-now)/1000));
 return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(v=>String(v).padStart(2,'0')).join(':');
}
function outcome(l:Lot){
 if(l.status==='sold')return l.mine?'Продан':'Выигран';
 if(l.status==='expired')return 'Без ставок';
 return l.status==='cancelled'?'Отменён':'Подведение итогов';
}
function Face({item}:{item:Plate|Lot}){
 return <div className="au-plate"><CompactGaragePlate plate={item.plate} kind={item.plate_kind}/></div>;
}

export function AuctionPage({initData,onChanged}:{initData:string;onChanged:()=>void}){
 const [state,setState]=useState<State|null>(null);
 const [busy,setBusy]=useState(false),[loading,setLoading]=useState(false);
 const [error,setError]=useState(''),[syncError,setSyncError]=useState(''),[notice,setNotice]=useState('');
 const [panel,setPanel]=useState<Panel|null>(null);
 const [plate,setPlate]=useState(''),[price,setPrice]=useState('');
 const [clock,setClock]=useState(Date.now);
 const [view,setView]=useState<typeof tabs[number][0]>('all'),[search,setSearch]=useState(''),[sort,setSort]=useState('time');
 const lock=useRef(false),sequence=useRef(0),expired=useRef(new Set<string>());
 const load=useCallback(async()=>{
  const token=++sequence.current;
  setLoading(true);
  try{
   const fresh=await gameApi<State>(initData,'auction_state');
   if(token!==sequence.current)return;
   setState(fresh);setClock(Date.now());setSyncError('');
   return fresh;
  }catch(e){
   if(token===sequence.current)setSyncError(e instanceof Error?e.message:'Не удалось обновить торги');
  }finally{if(token===sequence.current)setLoading(false);}
 },[initData]);
 useEffect(()=>{
  const refresh=()=>{if(!document.hidden&&!lock.current)void load();};
  void load();
  const timer=window.setInterval(refresh,15000);
  const tick=window.setInterval(()=>setClock(Date.now()),1000);
  document.addEventListener('visibilitychange',refresh);
  return()=>{++sequence.current;window.clearInterval(timer);window.clearInterval(tick);document.removeEventListener('visibilitychange',refresh);};
 },[load]);
 useEffect(()=>{
  if(!state||busy||loading||document.hidden)return;
  const ended=state.items.filter(l=>l.status==='active'&&!active(l,clock)&&!expired.current.has(l.id));
  if(ended.length){ended.forEach(l=>expired.current.add(l.id));void load();}
 },[state,clock,busy,loading,load]);
 useEffect(()=>{
  if(!notice)return;
  const timer=window.setTimeout(()=>setNotice(''),4000);
  return()=>window.clearTimeout(timer);
 },[notice]);

 const open=(next:Panel|null,value='')=>{
  setPanel(next);setPlate('');setPrice(value);setError('');setNotice('');
 };
 const selected=state?.plates.find(p=>String(p.id)===plate);
 const lot=panel&&panel.mode!=='create'?state?.items.find(l=>l.id===panel.id):undefined;
 const amount=Number(price),valid=Number.isSafeInteger(amount)&&amount>=1000&&amount<=1e12;
 const available=!!lot&&active(lot,clock);
 const debit=amount-(lot?.leading?lot.bid:0);
 const changed=panel?.mode==='bid'&&lot&&(panel.previousBid!==lot.bid||panel.wasLeading!==!!lot.leading);
 const canBid=available&&!lot.mine&&!changed&&valid&&amount>=lot.min_bid&&debit<=(state?.coins??0);
 const canCancel=available&&lot.mine&&!lot.has_bid;
 const allowed=panel?.mode==='create'?valid&&!!selected:panel?.mode==='bid'?canBid:canCancel;
 const lots=(state?.items??[]).filter(l=>{
  const live=active(l,clock);
  if(view==='history'?live||!(l.mine||l.leading):!live)return false;
  if(view==='mine'&&!l.mine||view==='leading'&&!l.leading)return false;
  return normalize(l.plate).includes(normalize(search));
 }).sort((a,b)=>sort==='low'?current(a)-current(b):sort==='high'?current(b)-current(a):
    (Date.parse(a.ends_at)-Date.parse(b.ends_at))*(view==='history'?-1:1));

 async function submit(){
  if(lock.current||!panel||!allowed)return;
  lock.current=true;setBusy(true);setError('');
  try{
   // Recheck the terms without changing the player's chosen amount.
   const fresh=await load();
   if(!fresh)return;
   if(panel.mode==='create'){
    if(!fresh.plates.some(p=>String(p.id)===plate)){setError('Этот номер уже недоступен. Выбери другой.');return;}
    await gameApi(initData,'auction_create',{plateId:Number(plate),price:amount});
    setView('mine');setSearch('');setSort('time');
   }else{
    const now=fresh.items.find(l=>l.id===panel.id);
    if(!now||!active(now,Date.now())){setError('Торги уже завершены.');return;}
    if(panel.mode==='bid'){
     if(now.mine||now.bid!==panel.previousBid||!!now.leading!==panel.wasLeading||amount<now.min_bid||
        amount-(now.leading?now.bid:0)>fresh.coins){
      setError('Условия изменились. Проверь сумму перед подтверждением.');return;
     }
     await gameApi(initData,'auction_bid',{auctionId:now.id,price:amount});
    }else{
     if(!now.mine||now.has_bid){setError('На лот уже сделали ставку. Снять его нельзя.');return;}
     await gameApi(initData,'auction_cancel',{auctionId:now.id});
    }
   }
   setPanel(null);setPrice('');
   setNotice(panel.mode==='bid'?'Ставка принята · '+money(amount):panel.mode==='create'?'Лот выставлен':'Лот снят');
   await load();onChanged();
  }catch(e){
   setError(e instanceof Error?e.message:'Не удалось выполнить действие');
   await load();
  }finally{lock.current=false;setBusy(false);}
 }
 const amountInput=(title:string)=><label>{title}<input inputMode="numeric" autoComplete="off" disabled={busy} value={price} placeholder="От 1 000 ₽"
  onChange={e=>{const v=e.target.value.replace(/\s/g,'');if(/^\d{0,13}$/.test(v)){setPrice(v);setError('');}}}/></label>;

 return <section className="au-page" aria-label="Аукцион номеров">
  <header className="au-toolbar">
   <div><small>Баланс</small><b>{state?money(state.coins):'—'}</b></div>
   <button type="button" className="au-gold" disabled={busy||!state} onClick={()=>open({mode:'create'})}>+ Выставить</button>
   <button type="button" className="au-refresh" aria-label="Обновить аукцион" disabled={busy||loading} onClick={()=>void load()}>↻</button>
  </header>
  <div className="au-tabs" role="group" aria-label="Раздел аукциона">{tabs.map(([v,label])=>
   <button type="button" key={v} aria-pressed={view===v} onClick={()=>setView(v)}>{label}</button>)}</div>
  <div className="au-search">
   <input type="search" value={search} maxLength={60} onChange={e=>setSearch(e.target.value)} placeholder="Номер или регион" aria-label="Поиск номера"/>
   <select value={sort} onChange={e=>setSort(e.target.value)} aria-label="Сортировка аукциона">
    <option value="time">{view==='history'?'Сначала новые':'Скоро конец'}</option><option value="low">Дешевле</option><option value="high">Дороже</option>
   </select>
  </div>
  <details className="au-rules"><summary>Правила · до 24 ч · комиссия 5%</summary>
   <p>Перебитые ставки не возвращаются. Если ты лидируешь, при повышении списывается разница. Шаг ставки — 5%, минимум 1 000 ₽.</p>
   <p>Снять лот можно до первой ставки. Продавец получает сумму за вычетом комиссии. Торги заканчиваются не позднее конца сезона.</p>
  </details>
  {notice&&<div className="au-notice" role="status">{notice}</div>}
  {!panel&&syncError&&<div className="au-error" role="alert">{syncError}</div>}
  {state?<div className="au-lots">
   {lots.map(l=><article key={l.id} className="au-card" style={{'--au-rarity':colors[l.rarity]??'#b9bec8'} as CSSProperties}>
    <div className="au-line"><span className="au-rarity">{rarityNames[l.rarity]??l.rarity}</span>
     <span className="au-time" data-soon={active(l,clock)&&Date.parse(l.ends_at)-clock<300000}>{active(l,clock)?countdown(l,clock):outcome(l)}</span></div>
    <div className="au-card-main"><Face item={l}/><div><small>{l.status==='sold'?'Цена продажи':l.has_bid?'Ставка':'Старт'}</small><strong>{money(current(l))}</strong></div></div>
    <div className="au-line au-seller"><span>{l.mine?'Твой лот':l.seller_name}</span>
     {active(l,clock)&&l.leading&&<b>Лидируешь</b>}
     {l.mine&&l.has_bid&&<b>{l.status==='sold'?'Получено':'После комиссии'} {money(proceeds(l.bid))}</b>}
    </div>
    {active(l,clock)&&(l.mine?(l.has_bid?<small>Снять лот после ставки нельзя</small>:
     <button type="button" disabled={busy} onClick={()=>open({mode:'cancel',id:l.id,previousBid:l.bid,wasLeading:false})}>Снять лот</button>):
     <button type="button" className="au-gold" disabled={busy||l.min_bid>1e12} onClick={()=>open({mode:'bid',id:l.id,previousBid:l.bid,wasLeading:!!l.leading},String(l.min_bid))}>
      {l.min_bid>1e12?'Предел ставки':(l.leading?'Повысить до ':'Ставка от ')+money(l.min_bid)}
     </button>)}
   </article>)}
   {!lots.length&&<div className="au-empty">{search?'Номера не найдены':view==='leading'?'Ты пока не лидируешь':view==='mine'?'У тебя нет активных лотов':view==='history'?'Нет завершённых торгов':'Сейчас нет активных лотов'}
    {search&&<button type="button" onClick={()=>setSearch('')}>Сбросить поиск</button>}</div>}
  </div>:!syncError&&<div className="au-empty">Загрузка аукциона…</div>}
  {panel&&state&&<GameDialog title={panel.mode==='create'?'Новый лот':panel.mode==='bid'?'Сделать ставку':'Снять лот?'} locked={busy} onClose={()=>open(null)} variant="au-dialog">
   {panel.mode==='create'?<>
    <label>Номер из гаража<select value={selected?plate:''} disabled={busy} onChange={e=>{setPlate(e.target.value);setError('');}}>
     <option value="">Выбери номер</option>{state.plates.map(p=><option key={p.id} value={p.id}>{p.plate} · {money(p.reward)}</option>)}
    </select></label>
    {selected&&<Face item={selected}/>}
    {state.plates.length?<>
     {amountInput('Начальная цена')}
     {selected&&<button className="au-fill" type="button" disabled={busy} onClick={()=>setPrice(String(selected.reward))}>По оценке · {money(selected.reward)}</button>}
     {valid?<div className="au-line">При продаже за эту цену<b>{money(proceeds(amount))}</b></div>:<small>От 1 000 до 1 000 000 000 000 ₽</small>}
     <small>Комиссия 5% · до 24 ч, в пределах сезона</small>
    </>:<p>Нет доступных номеров для продажи.</p>}
   </>:!available?<div role="status">Лот больше недоступен.</div>:<>
    <Face item={lot}/>
    {panel.mode==='cancel'?<p>{canCancel?'Номер останется в гараже.':'Появилась ставка. Снятие недоступно.'}</p>:<>
     <div className="au-line">До конца торгов<b>{countdown(lot,clock)}</b></div>
     {amountInput('Сумма ставки')}
     <button type="button" className="au-fill" disabled={busy} onClick={()=>{setPrice(String(lot.min_bid));setPanel({...panel,previousBid:lot.bid,wasLeading:!!lot.leading});setError('');}}>Минимум · {money(lot.min_bid)}</button>
     {changed?<div role="alert" className="au-error">Ставка изменилась. Нажми «Минимум», чтобы обновить сумму.</div>:
      !valid||amount<lot.min_bid?<small>Ставка от {money(lot.min_bid)} до 1 000 000 000 000 ₽</small>:<>
       <div className="au-line">{lot.leading?'Доплата':'Спишется'}<b>{money(debit)}</b></div>
       <div className="au-line">{debit>state.coins?'Не хватает':'Останется'}<b>{money(Math.abs(state.coins-debit))}</b></div>
      </>}
     <div className="au-risk">Если ставку перебьют, монеты не вернутся.{lot.leading?' Если лидер сменится до списания, может списаться вся сумма ставки.':''}</div>
    </>}
   </>}
   {(error||syncError)&&<div className="au-error" role="alert">{error||syncError}</div>}
   <div className="dialog-actions">
    <button type="button" disabled={busy} onClick={()=>open(null)}>Отмена</button>
    <button type="button" className="gold-action" disabled={busy||!allowed} onClick={()=>void submit()}>{busy?'Проверяем…':panel.mode==='bid'?'Подтвердить':panel.mode==='create'?'Выставить':'Снять лот'}</button>
   </div>
  </GameDialog>}
 </section>;
}

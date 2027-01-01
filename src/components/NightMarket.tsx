import {useEffect,useRef,useState} from 'react';
import {PLATE_RARITIES,type PlateRarity} from '../config/plateRarities';
import {availability,clock,type NightLot,type NightState} from '../lib/nightMarket';
import {GaragePlate} from './GaragePlate';
import './NightMarket.css';

type Props={load:(order?:{slot:number;period:string;plate:string;price:number})=>Promise<NightState>;sync:()=>void|Promise<void>};
const cash=(value:number)=>value.toLocaleString('ru-RU')+' ₽';
export function NightMarket({load,sync}:Props){
 const [state,setState]=useState<NightState|null>(null);
 const [seconds,setSeconds]=useState(0);
 const [busy,setBusy]=useState(0);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const pending=useRef(false),generation=useRef(0),deadline=useRef(0);
 const noticeRef=useRef<HTMLDivElement>(null);
 function display(next:NightState){
   if(!next||typeof next.open!=='boolean'||!Number.isFinite(next.seconds)||!Array.isArray(next.offers))throw Error('Витрина недоступна');
   deadline.current=Date.now()+Math.max(0,next.seconds)*1000;
   setState(next);setSeconds(Math.max(0,Math.ceil(next.seconds)));
 }
 async function refresh(manual=false){
   if(pending.current||(!manual&&document.hidden))return;
   const n=++generation.current;
   if(manual){setNotice('');setError('');}
   try{const next=await load();if(generation.current===n)display(next);}
   catch(e){if(generation.current===n)setError(e instanceof Error?e.message:'Обнови витрину');}
 }
 useEffect(()=>{
   void refresh(true);
   function resume(){if(!document.hidden)void refresh();}
   document.addEventListener('visibilitychange',resume);
   const poll=window.setInterval(()=>void refresh(),30000);
   const tick=window.setInterval(()=>{
     if(!deadline.current)return;
     const remaining=Math.max(0,Math.ceil((deadline.current-Date.now())/1000));
     setSeconds(remaining);
     if(!remaining&&!pending.current){deadline.current=0;void refresh();}
   },1000);
   return ()=>{++generation.current;clearInterval(tick);clearInterval(poll);document.removeEventListener('visibilitychange',resume);};
 },[]);
 async function buy(lot:NightLot){
   if(pending.current||!state?.period||!state.open||!seconds||availability(lot,state.offers.some(o=>o.mine)))return;
   if(!window.confirm('Купить '+lot.plate+' за '+cash(lot.price)+'? Базовая оценка — '+cash(lot.base)+'. До смены витрины это единственная покупка.'))return;
   pending.current=true;
   const n=++generation.current;
   setError('');setNotice('');setBusy(lot.slot);
   try{
     const next=await load({slot:lot.slot,period:state.period,plate:lot.plate,price:lot.price});
     if(!next.garageId)throw Error('Проверь результат покупки в гараже');
     if(n===generation.current){display(next);setNotice(lot.plate+' добавлен в гараж');}
     try{await sync();}catch{if(n===generation.current)setError('Покупка прошла. Обнови гараж для сверки баланса.');}
   }catch(e){
     if(n===generation.current)setError(e instanceof Error?e.message:'Проверь результат покупки в гараже');
     try{
       const next=await load();
       if(n===generation.current)display(next);
       if(next.offers.some(o=>o.mine&&o.plate===lot.plate))await sync();
     }catch{/* Do not retry a purchase on a network failure. */}
   }finally{
     pending.current=false;
     if(n===generation.current){setBusy(0);noticeRef.current?.scrollIntoView({block:'nearest'});}
   }
 }
 const bought=!!state?.offers.some(o=>o.mine);
 const remaining=state?.offers.filter(o=>!o.sold&&!o.taken).length??0;
 return <section className="nm-page" aria-label="Ночной рынок">
  <div className="nm-cover">
    <div><small>22:00 — 06:00 МСК</small><h3>Ночной рынок</h3></div>
    <button type="button" aria-label="Обновить витрину" disabled={!!busy} onClick={()=>void refresh(true)}>↻</button>
    {state&&<div className="nm-time"><span>{state.open?(state.period?.endsWith('04')?'До закрытия':'До смены номеров'):'До открытия'}</span><b>{clock(seconds)}</b></div>}
  </div>
  <div ref={noticeRef}>{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}</div>
  {!state&&!error&&<p>Загружаем витрину…</p>}
  {state&&!state.open&&<article><h3>Рынок закрыт</h3><p>Загляни в 22:00 по Москве. Каждые два часа до утра появляется новая подборка номеров.</p></article>}
  {state?.open&&<div className="nm-head"><strong>{bought?'Лимит этой подборки исчерпан':'Доступно · '+remaining+' из '+state.offers.length}</strong>
    <small>Один экземпляр на всех. Можно купить один номер из каждой подборки за игровые рубли.</small></div>}
  {state?.open&&state.offers.map(lot=>{
   const label=availability(lot,bought);
   const rarity=PLATE_RARITIES[lot.rarity as PlateRarity];
   return <article key={state.period+'-'+lot.slot} data-taken={lot.sold||lot.taken}>
     <div className="nm-line"><strong style={{color:rarity?.color}}>{rarity?.name}</strong><b>−{lot.discount}%</b></div>
     <div className="nm-line">
       <GaragePlate plate={lot.plate} kind="civilian"/>
       <div className="nm-price"><s>{cash(lot.base*3)}</s><strong>{cash(lot.price)}</strong></div>
     </div>
     <small>Базовая оценка · {cash(lot.base)}</small>
     <button type="button" disabled={!!label||!!busy||!seconds} onClick={()=>void buy(lot)}>{busy===lot.slot?'Покупаем…':label||'Купить за '+cash(lot.price)}</button>
   </article>;
  })}
  <details><summary>Правила ночного рынка</summary>
   <p>Подборки меняются в 22:00, 00:00, 02:00 и 04:00 МСК. Открытие карточки не резервирует номер.</p>
   <p>Скидка 10–25% действует от каталожной цены, равной тройной базовой оценке. При продаже из гаража действует игровая оценка. Покупка не засчитывается как открытие для альбома.</p>
  </details>
 </section>;
}

import {useEffect,useRef,useState} from 'react';
import {marketApi} from './Market';
import {GameDialog} from './GameDialog';
import {CarThumbnail} from './CarVisual';
import './Expeditions.css';

type Unit={id:string;car_id:string;rarity:string;is_listed:boolean;plate:string|null};
type Route={hours:number;coins:number;tickets:number;box:boolean};
type Trip=Route & {id:string;unit_id:string;model:string;ends_at:string;tier:string};
type State={routes:Record<string,Route[]>;trip:Trip|null;now:string;paid:null|{coins:number;tickets:number}};
const titles:Record<number,string>={1:'По городу',4:'За город',8:'В горы',12:'К морю'};
const tiers:Record<string,string>={common:'Обычный',rare:'Редкий',epic:'Эпический',legendary:'Легендарный'};
function reward(r:Route){
 return [r.coins.toLocaleString('ru-RU')+' ₽',r.tickets?r.tickets+' '+(r.tickets===1?'билет':'билета'):'',r.box?'обычный контейнер':''].filter(Boolean).join(' · ');
}
function clock(ms:number){
 const sec=Math.ceil(ms/1000);
 return [Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60].map(x=>String(x).padStart(2,'0')).join(':');
}

export function Expeditions({initData,units,nameOf,lockCar,paid,reload}:{
 initData:string;units?:Unit[];nameOf:(id:string)=>string;lockCar:(id:string)=>void;
 paid:(coins:number,tickets:number)=>void;reload:()=>void;
}){
 const [open,setOpen]=useState(false),[state,setState]=useState<State>();
 const [selected,select]=useState(''),[hours,pick]=useState(1);
 const [error,fail]=useState(''),[receipt,showReceipt]=useState('');
 const [busy,setBusy]=useState(false),[left,setLeft]=useState(0);
 const active=useRef(false),alive=useRef(false),deadline=useRef(0);
 const trip=state?.trip;
 const cars=units?.filter(c=>!c.is_listed)??[];
 const car=cars.find(c=>c.id===selected)??(!selected?cars[0]:undefined);
 const routes=car?state?.routes[car.rarity]??[]:[];
 const offer=routes.find(r=>r.hours===hours);
 async function send(op:'state'|'start'|'claim'){
   if(active.current||!initData)return;
   active.current=true;setBusy(true);fail('');
   try{
     const next:State=await marketApi(initData,'expedition',{op,target:op==='start'?car?.id:trip?.id,hours});
     if(!alive.current)return;
     const remaining=next.trip?Math.max(0,Date.parse(next.trip.ends_at)-Date.parse(next.now)):0;
     deadline.current=performance.now()+remaining;
     setLeft(remaining);setState(next);
     lockCar(remaining&&next.trip?next.trip.unit_id:'');
     if(op==='start'){showReceipt('');setOpen(false);}
     if(next.paid&&trip){
       showReceipt(reward(trip));paid(next.paid.coins,next.paid.tickets);
     }
   }catch(e){
     if(alive.current)fail(e instanceof Error?e.message:'Нет связи. Обнови статус поездки.');
   }finally{active.current=false;if(alive.current)setBusy(false);}
 }
 useEffect(()=>{
   alive.current=true;
   const sync=()=>{if(!document.hidden)void send('state');};
   sync();document.addEventListener('visibilitychange',sync);
   return ()=>{alive.current=false;document.removeEventListener('visibilitychange',sync);};
 },[initData]);
 useEffect(()=>{
   if(!trip)return;
   const timer=window.setInterval(()=>{
     const rest=Math.max(0,deadline.current-performance.now());
     setLeft(rest);
     if(!rest){clearInterval(timer);lockCar('');}
   },500);
   return ()=>clearInterval(timer);
 },[trip]);
 const model=trip?.model??car?.car_id;
 const label=trip?(left?clock(left):'Забрать награду'):error?'Обновить':state?'Выбрать маршрут':'Загрузка…';
 return <>
  <button type="button" className="xp-entry" onClick={()=>{setOpen(true);showReceipt('');}}>
   <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M17 7l-3 7-7 3 3-7z"/></svg>
   <span>Экспедиции<small>{trip?nameOf(trip.model):'От 1 до 12 часов'}</small></span>
   <b>{label} ›</b>
  </button>
  {open&&<GameDialog title="Экспедиции" locked={busy} onClose={()=>setOpen(false)}>
   <div className="xp-panel">
    {receipt?<><strong role="status">Получено · {receipt}</strong><button onClick={()=>showReceipt('')}>Новая поездка</button></>:
     error?<><p role="alert">{error}</p><button disabled={busy} onClick={()=>{select('');reload();void send('state');}}>Обновить данные</button></>:
     !state?<p>Загрузка…</p>:<>
      {model&&<div className="xp-car"><CarThumbnail id={model} name=""/><div><b>{nameOf(model)}</b><small>{tiers[trip?.tier??car?.rarity??'']}</small></div></div>}
      {trip?<><strong>{titles[trip.hours]} · {left?clock(left):'Машина вернулась'}</strong>
        <progress aria-label="Пройдено" value={trip.hours*3600000-left} max={trip.hours*3600000}/>
        <p>{reward(trip)}</p>
        {left>0?<p>Поездка продолжится после закрытия игры. По возвращении забери награду здесь.</p>:
          <button className="gold-action" disabled={busy} onClick={()=>void send('claim')}>{busy?'Получаем…':'Забрать награду'}</button>}
      </>:!units?<><p>Нет данных о машинах.</p><button onClick={reload}>Обновить</button></>:!cars.length?
        <p>Нужна машина из коллекции, которую ты не выставил на рынок.</p>:<>
        <select aria-label="Машина для экспедиции" value={car?.id??''} disabled={busy} onChange={e=>select(e.target.value)}>
         {!car&&<option value="" disabled>Выбери машину</option>}
         {cars.map((c,i)=><option key={c.id} value={c.id}>{i+1}. {nameOf(c.car_id)}{c.plate?' · '+c.plate:''}</option>)}
        </select>
        {routes.map(r=><button key={r.hours} className="xp-route" aria-pressed={hours===r.hours} disabled={busy} onClick={()=>pick(r.hours)}>
          <b>{r.hours} ч</b><span>{titles[r.hours]}<small>{reward(r)}</small></span></button>)}
        <p>Одна машина за раз. В пути недоступны продажа, апгрейд и гонки.</p>
        <button className="gold-action" disabled={busy||!offer} onClick={()=>void send('start')}>{busy?'Отправляем…':'Отправить на '+hours+' ч'}</button>
      </>}
     </>}
   </div>
  </GameDialog>}
 </>;
}

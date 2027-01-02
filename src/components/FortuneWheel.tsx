import {useEffect,useRef,useState} from 'react';
import {GameDialog} from './GameDialog';
import {marketApi} from './Market';
import './FortuneWheel.css';

type Prize={coins:number}|{tickets:number}|{box:'common'};
type WheelState={now:string;next:string|null;sector:number|null;prizes:Prize[];coins:number;tickets:number;awarded:boolean};
function name(prize:Prize){
 if('coins' in prize)return prize.coins.toLocaleString('ru-RU')+' ₽';
 if('tickets' in prize)return prize.tickets===1?'1 билет':prize.tickets+' билета';
 return 'Обычный контейнер';
}
function clock(ms:number){
 const t=Math.ceil(ms/1000);
 return [Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(n=>String(n).padStart(2,'0')).join(':');
}
function Disc({prizes,angle,spinning,winner}:{winner:number|null;prizes:Prize[];angle:number;spinning:boolean}){
 return <div className="fw-disc" aria-hidden="true">
   <svg viewBox="-150 -150 300 300"  style={{transformBox:"view-box",transformOrigin:"center",transform:'rotate('+angle+'deg)',transition:spinning?'transform 3.9s cubic-bezier(.17,.68,.16,1)':'none'}}>
    <circle r="146" fill="#201b18" stroke="#ca9954" strokeWidth="3"/>
    <g>
     {prizes.map((prize,i)=><g key={i} transform={'rotate('+i*45+')'}>
       <path className={winner===i?"fw-gold-sector":undefined} d="M0 0L-52.04 -125.65A136 136 0 0 1 52.04 -125.65Z" fill={['#61432a','#20394b','#422e27','#58316e','#61432a','#20394b','#422e27','#83511f'][i]} stroke="#dbb47c" strokeWidth="1"/>
       <circle cy="-141" r="2.2" fill="#ffe2a1"/>
       <g transform="translate(0 -92)" textAnchor="middle" fill="#fff3dc" fontWeight="750">
         <text fontSize="15" y="1">{'coins' in prize?prize.coins.toLocaleString('ru-RU'):'tickets' in prize?prize.tickets:'1'}</text>
         <text fontSize="10" y="16" fill="#ffdb96">{'coins' in prize?'₽':'tickets' in prize?prize.tickets===1?'билет':'билета':'ящик'}</text>
       </g>
     </g>)}
    </g>
   </svg>
   <svg className="fw-hub" viewBox="-150 -150 300 300">
    <circle r="29" fill="#191517" stroke="#efbe76" strokeWidth="4"/>
    <path d="M0 -16 4 -5 16 -5 7 3 10 14 0 8 -10 14 -7 3 -16 -5 -4 -5Z" fill="#ffe0a3"/>
   </svg>
   <i/>
 </div>
}

export function FortuneWheel({initData,animate,onReward}:{initData:string;animate:boolean;onReward:(coins:number,tickets:number)=>void}){
 const [state,setState]=useState<WheelState>();
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[spinning,setSpinning]=useState(false);
 const [wait,setWait]=useState(0),[angle,rotate]=useState(0),[error,setError]=useState('');
 const [won,setWon]=useState(false);
 const running=useRef(false),serial=useRef(0),deadline=useRef(0),timer=useRef<number>();
 async function load(spin=false){
   if(running.current||!initData)return;
   const id=++serial.current;
   running.current=true;setBusy(true);setError('');setWon(false);
   try{
     const data:WheelState=await marketApi(initData,spin?'fortune_spin':'fortune_state');
     if(id!==serial.current)return;
     const left=data.next?Math.max(0,Date.parse(data.next)-Date.parse(data.now)):0;
     deadline.current=performance.now()+left;
     setWait(left);setState(data);
     if(spin||error)onReward(data.coins,data.tickets);
     const target=-(data.sector??0)*45;
     if(data.awarded&&animate&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
       setSpinning(true);
       rotate(a=>a+5*360+((target-a)%360+360)%360);
       timer.current=window.setTimeout(()=>{
         setSpinning(false);setWon(true);setBusy(false);running.current=false;
       },3950);
       return;
     }
     rotate(target);setWon(data.awarded);
   }catch{
     if(id!==serial.current)return;
     setError(spin?'Связь прервалась. Проверь результат вращения.':'Не удалось загрузить колесо.');
   }
   running.current=false;setBusy(false);
 }
 useEffect(()=>{
   const sync=()=>{if(!document.hidden)void load();};
   void load();
   document.addEventListener('visibilitychange',sync);
   const tick=window.setInterval(()=>setWait(Math.max(0,deadline.current-performance.now())),1000);
   return ()=>{serial.current++;running.current=false;window.clearInterval(tick);window.clearTimeout(timer.current);document.removeEventListener('visibilitychange',sync);};
 },[initData]);
 const prize=state&&state.sector!=null?state.prizes[state.sector]:null;
 const status=error?'Обновить':!state?'Загрузка…':wait?clock(wait):'Крутить бесплатно';
 return <>
   <button className="fw-banner" onClick={()=>{setOpen(true);setWon(false);}}>
     <span>Колесо фортуны<small>{status}</small></span>
     <i aria-hidden="true">✦</i>
   </button>
   {open&&<GameDialog variant="fw-dialog" title="Колесо фортуны" locked={busy} onClose={()=>setOpen(false)}>
     <div className="fw-body">
      {state&&<Disc winner={!spinning&&wait>0?state.sector:null} prizes={state.prizes} angle={angle} spinning={spinning}/>}
      <div role="status">{error|| (spinning?'Колесо вращается…':prize&&wait?
        <>{won?'Получено':'Последний приз'} · <b>{name(prize)}</b>{'box' in prize&&<small>Гараж → Контейнеры</small>}</>:'Одно бесплатное вращение каждые 24 часа')}</div>
      {error?<button className="gold-action" onClick={()=>void load()}>Проверить результат</button>:
       wait&&!busy?<strong>До вращения · {clock(wait)}</strong>:
       <button className="gold-action" disabled={busy||!state} onClick={()=>void load(true)}>{busy?'Подожди…':'Крутить бесплатно'}</button>}
      {state&&<details><summary>Призы и шансы</summary>{state.prizes.map((p,i)=><div key={i}>{name(p)}<span>12,5%</span></div>)}</details>}
     </div>
   </GameDialog>}
 </>;
}

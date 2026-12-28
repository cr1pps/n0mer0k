import {useEffect,useRef,useState} from 'react';
import {gameApi} from '../lib/gameApi';
import {carImageUrl} from '../lib/carImages';
import {LicensePlate} from './LicensePlate';
import './LiveFeed.css';

const types={plate:'Выпал номер',car:'Из контейнера',auction:'Продано на аукционе',upgrade:'Успешный апгрейд'};
const ranks:Record<string,string>={common:'Обычный',uncommon:'Необычный',rare:'Редкий',superrare:'Сверхредкий',epic:'Эпический',legendary:'Легендарный',mythic:'Мифический'};
type Row={id:number;profile:number;nickname:string;level:number;category:keyof typeof types;kind:string;label:string;amount:number;rarity:string;happened:string;chance?:number;mine?:string;counts?:Record<string,number>};
const price=(r:Row)=>r.amount.toLocaleString('ru-RU')+' ₽';
const nameOf=(r:Row)=>r.kind==='car'?r.label.replace(/_/g,' ').toUpperCase():r.label;
function Face({r}:{r:Row}){
 if(r.kind==='coins')return <b>Игровые рубли</b>;
 if(r.kind==='car')return <img src={carImageUrl(r.label)} alt={nameOf(r)}/>;
 return <LicensePlate plate={r.label} kind={r.kind||'civilian'}/>;
}
export function LiveFeed({initData}:{initData:string}){
 const [rows,setRows]=useState<Row[]>([]),[more,setMore]=useState(false);
 const [status,setStatus]=useState('Загрузка…'),[busy,setBusy]=useState(false);
 const [person,setPerson]=useState<number>(),[detail,setDetail]=useState<number>();
 const dialog=useRef<HTMLDialogElement>(null),lock=useRef(false);
 async function read(before?:number,target?:number,reaction?:string){
  if(lock.current||!initData)return;
  lock.current=true;setBusy(true);
  try{
   const {items}=await gameApi<{items:Row[]}>(initData,'live_feed',{before,target,reaction});
   if(target)setRows(old=>old.map(x=>x.id===target?items[0]??x:x));
   else{
    setMore(items.length===40);
    setRows(old=>before?[...old,...items]:items);
   }
   setStatus('');
  }catch{setStatus('Не удалось обновить LIVE')}
  finally{lock.current=false;setBusy(false)}
 }
 useEffect(()=>{
  const tick=()=>{if(!document.hidden&&!dialog.current?.open)void read()};
  tick();const timer=setInterval(tick,60000);
  document.addEventListener('visibilitychange',tick);
  return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick)};
 },[initData]);
 if(!initData)return null;
 const active=rows.filter(r=>Date.parse(r.happened)>Date.now()-86400000);
 const user=active.find(r=>r.profile===person);
 const visible=active.filter(r=>(!user||r.profile===person)&&(!detail||detail===r.id));
 function open(id?:number){setDetail(id);setPerson(undefined);dialog.current?.showModal()}
 const empty=status||'Пока нет событий за сутки';
 return <>
  <div className="lf-strip">
   <button className="lf-open" onClick={()=>open()}>● LIVE<small>24 ч ›</small></button>
   <div className="lf-scroll">
    {!active.length&&<button onClick={()=>open()}>{empty}</button>}
    {active.slice(0,10).map(r=><button className="lf-tile" data-rank={r.rarity} key={r.id} onClick={()=>open(r.id)}>
     <span><Face r={r}/></span><span><small>{r.nickname}</small>{price(r)}</span>
    </button>)}
   </div>
  </div>
  <dialog className="lf-modal" ref={dialog} aria-label="События за сутки" onClick={e=>{if(e.target===dialog.current)dialog.current.close()}}>
   <div className="lf-shell">
    <div className="lf-head">
     {person||detail?<button onClick={()=>{setDetail(undefined);setPerson(undefined)}}>‹ Все события</button>:<strong>● LIVE · 24 часа</strong>}
     <button disabled={busy} onClick={()=>{setPerson(undefined);setDetail(undefined);void read()}}>Обновить</button>
     <button aria-label="Закрыть" onClick={()=>dialog.current?.close()}>✕</button>
    </div>
    <div className="lf-list" key={person?'p'+person:detail||0}>
     {user&&<h3>{user.nickname} · Ур. {user.level}</h3>}
     {status&&<p role="status">{status}</p>}
     {!visible.length&&!status&&<p>{detail?'Событие больше недоступно':empty}</p>}
     {visible.map(r=><article key={r.id} className="lf-card" data-rank={r.rarity}>
      <div className="lf-top"><button onClick={()=>{setDetail(undefined);setPerson(r.profile)}}><i>{r.nickname.slice(0,1).toUpperCase()}</i>{r.nickname}</button>
       <time>{new Date(r.happened).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</time></div>
      <button className="lf-body" onClick={()=>{setPerson(undefined);setDetail(r.id)}}>
       <small>{types[r.category]}{r.chance?' · шанс '+r.chance+'%':''}</small>
       <span><Face r={r}/></span>
       {(detail||r.kind==='car')&&<strong>{nameOf(r)}</strong>}
       <small>{ranks[r.rarity]}{r.category==='car'?' · цена контейнера':''}</small>
       <b>{price(r)}</b>
      </button>
      <div className="lf-reactions">{['🔥','❤️','😱'].map(icon=><button key={icon} disabled={busy} aria-pressed={r.mine===icon}
       onClick={()=>void read(undefined,r.id,r.mine===icon?'':icon)}>{icon} {r.counts?.[icon]||0}</button>)}</div>
     </article>)}
     {more&&!detail&&<button disabled={busy} onClick={()=>void read(rows[rows.length-1].id)}>Загрузить ещё</button>}
    </div>
   </div>
  </dialog>
 </>;
}

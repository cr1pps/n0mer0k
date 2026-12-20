import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {gameApi} from '../lib/gameApi';
import {carById} from './CarCollectionPreview';
import {GaragePlate,getPlateDisplay} from './GaragePlate';
import './PlateUpgrade.css';
type Kind='plate'|'car';
type Item={id:string;name:string;rarity:string;value:number};
type Prize=Item&{kind:Kind};
type Result={request_id:string;kind:Kind;item_id:string;name:string;chance:number;multiplier:number;success:boolean;old_value:number;target:number;paid:number;prize:Prize|null;coins:number};
type State={plates:Item[];cars:Item[];last:Result|null};
type Pending={kind:Kind;itemId:string;chance:number;requestId:string};
const presets=[{multiplier:2,chance:40},{multiplier:3,chance:27},{multiplier:5,chance:16},{multiplier:10,chance:8}];
const money=(v:number)=>Number(v).toLocaleString('ru-RU')+' ₽';
const factor=(c:number)=>c===27?3:Math.round(8000/c)/100;
const label=(v:number)=>v.toLocaleString('ru-RU',{maximumFractionDigits:2});
const rarityLabels:Record<string,string>={common:'Обычный',uncommon:'Необычный',rare:'Редкий',superrare:'Сверхредкий',epic:'Эпический',legendary:'Легендарный',mythic:'Мифический'};
const rarityColors:Record<string,string>={common:'#aeb5bc',uncommon:'#61cc89',rare:'#66aaff',superrare:'#62c8df',epic:'#ba8bff',legendary:'#efb15b',mythic:'#ff777e'};
function itemName(k:Kind,name:string){return k==='car'?(carById(name)?.name??name.replace(/_/g,' ')):name;}
function pendingKey(initData:string){try{const id=JSON.parse(new URLSearchParams(initData).get('user')??'{}').id;return Number.isSafeInteger(id)?'n0merok-item-upgrade:'+id:'';}catch{return '';}}
function readPending(key:string):Pending|null{try{const v=JSON.parse(key?localStorage.getItem(key)??'null':'null');return v&&['plate','car'].includes(v.kind)&&typeof v.itemId==='string'&&Number.isInteger(v.chance)&&v.chance>=8&&v.chance<=55&&typeof v.requestId==='string'?v:null;}catch{return null;}}
function CarImage({id}:{id:string}){const [broken,setBroken]=useState(false);return broken?<span className="iu-car-fallback">🚘</span>:<img className="iu-car-art" src={import.meta.env.BASE_URL+'assets/cars/'+id+'.png'} alt="" loading="lazy" onError={()=>setBroken(true)}/>;}
function UpgradeResultEffect({result:r,animations}:{result:Result;animations:boolean}){
 const win=r.success;
 const parts=Array.from({length:14},(_,i)=>{const a=i*Math.PI*2/14;return {x:Math.cos(a)*(64+(i%3)*15),y:Math.sin(a)*(51+(i%3)*12),rot:i*57};});
 return <div className={'iu-result '+(win?'iu-won':'iu-lost')+(animations?' iu-fx':'')} role="status" aria-live="polite">
  <div className="iu-fx-stage" aria-hidden="true">
   <div className="iu-fx-halo"/><div className="iu-fx-wave"/>
   {animations&&parts.map((p,i)=><i key={i} className="iu-fx-particle" style={{'--px':p.x+'px','--py':p.y+'px','--pr':p.rot+'deg','--pd':(i%4)*35+'ms'} as CSSProperties}/>)}
   {win?<div className="iu-fx-emblem"><svg viewBox="0 0 64 64"><path d="M32 3 57 13v20c0 12-10 22-25 28C17 55 7 45 7 33V13Z" fill="#332718" stroke="#ffd28a" strokeWidth="2"/><path d="m18 32 9 9 19-20" fill="none" stroke="#ffe0a6" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/><path d="m32 9 19 8v16" fill="none" stroke="#fff1ce" strokeOpacity=".5" strokeWidth="1.5"/></svg></div>:<div className="iu-fx-broken">
    {r.kind==='plate'?<><div className="iu-fx-piece iu-fx-left">{r.name}</div><div className="iu-fx-piece iu-fx-right">{r.name}</div></>:<><div className="iu-fx-piece iu-fx-left iu-fx-car"><CarImage id={r.name}/></div><div className="iu-fx-piece iu-fx-right iu-fx-car"><CarImage id={r.name}/></div></>}
    <svg className="iu-fx-crack" viewBox="0 0 30 55"><path d="M17 0 9 17 20 24 6 40 14 55" stroke="#ff9c8c" strokeWidth="2.5" fill="none" strokeLinejoin="round"/></svg>
   </div>}
  </div>
  <div className="iu-fx-copy"><b>{win?'Апгрейд успешен':'Предмет потерян'}</b><small>{itemName(r.kind,r.name)} · ×{label(r.multiplier)}</small>
   {win?<><div className="iu-fx-value">{r.prize?<><span className="iu-fx-prize-name">{itemName(r.prize.kind,r.prize.name)}</span><strong>{money(r.prize.value)}</strong>{r.paid>0&&<small>+ {money(r.paid)} монет</small>}</>:<strong>+{money(r.paid)}</strong>}</div><small>Награда сохранена</small></>:<><strong className="iu-fx-loss">−{money(r.old_value)}</strong><small>Предмет удалён из коллекции</small></>}
  </div>
 </div>;
}
export function PlateUpgrade({initData,onBack,onInventoryChanged,plateKinds={},animations=true}:{initData:string;onBack:()=>void;onInventoryChanged:()=>Promise<void>;plateKinds?:Record<string,string>;animations?:boolean}){
 const key=pendingKey(initData);
 const [pending,setPending]=useState<Pending|null>(()=>readPending(key));
 const [state,setState]=useState<State|null>(null),[kind,setKind]=useState<Kind>(pending?.kind??'plate'),[selected,setSelected]=useState(pending?.itemId??''),[chance,setChance]=useState(pending?.chance??32);
 const [busy,setBusy]=useState(false),[confirm,setConfirm]=useState(false),[error,setError]=useState(''),[result,setResult]=useState<Result|null>(null),[angle,setAngle]=useState(0),[query,setQuery]=useState(''),[reload,setReload]=useState(0);
 const running=useRef(false),mounted=useRef(true),frame=useRef(0),finishAnimation=useRef<(()=>void)|null>(null);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;cancelAnimationFrame(frame.current);finishAnimation.current?.();};},[]);
 useEffect(()=>{let alive=true;gameApi<State>(initData,'item_upgrader_state').then(s=>{if(!alive)return;setState(s);if(pending&&s.last?.request_id===pending.requestId){setResult(s.last);const v=s.last.success?s.last.chance*1.8:180+s.last.chance*1.8;setAngle(v);remember(null);setSelected('');void onInventoryChanged().catch(()=>{});}}).catch(e=>{if(alive)setError(e instanceof Error?e.message:'Ошибка загрузки');});return()=>{alive=false};},[initData,reload]);
 function remember(v:Pending|null){setPending(v);try{if(key){if(v)localStorage.setItem(key,JSON.stringify(v));else localStorage.removeItem(key);}}catch{/* in-memory retry remains */}}
 const items=kind==='plate'?state?.plates??[]:state?.cars??[];
 const item=items.find(i=>i.id===selected);
 const multiplier=factor(chance),target=item?Math.floor(Number(item.value)*Math.round(multiplier*100)/100):0;
 const visible=items.filter(i=>itemName(kind,i.name).toLowerCase().includes(query.trim().toLowerCase()));
 function changeKind(k:Kind){setKind(k);setSelected('');setQuery('');setResult(null);setAngle(0);}
 function changeChance(c:number){setChance(c);setResult(null);setAngle(0);}
 async function attempt(){
  if(running.current||(!pending&&!item))return;
  const req=pending??{kind,itemId:item!.id,chance,requestId:crypto.randomUUID()};
  running.current=true;setBusy(true);setConfirm(false);setError('');setResult(null);remember(req);
  try{
   const r=await gameApi<Result>(initData,'item_upgrader_try',req);
   if(mounted.current){
    const landing=r.success?r.chance*1.8:180+r.chance*1.8;
    if(animations&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
     const start=performance.now(),from=angle,to=from+1080+((landing-from%360+360)%360);
     await new Promise<void>(resolve=>{
      finishAnimation.current=resolve;
      const tick=(now:number)=>{if(!mounted.current){resolve();return;}const t=Math.min(1,(now-start)/1900);setAngle(from+(to-from)*(1-Math.pow(1-t,3)));if(t<1)frame.current=requestAnimationFrame(tick);else resolve();};
      frame.current=requestAnimationFrame(tick);
     });
     finishAnimation.current=null;
    }
    if(mounted.current){setAngle(landing);setResult(r);setSelected('');remember(null);setState(s=>s?{...s,plates:s.plates.filter(i=>r.kind!=='plate'||i.id!==r.item_id),cars:s.cars.filter(i=>r.kind!=='car'||i.id!==r.item_id),last:r}:s);setReload(v=>v+1);}
   }
   await onInventoryChanged().catch(()=>{});
  }catch(e){if(mounted.current){setError((e instanceof Error?e.message:'Ошибка')+'. Можно повторить тот же запрос без повторного расхода предмета.');setReload(v=>v+1);}}
  finally{running.current=false;if(mounted.current)setBusy(false);}
 }
 const locked=busy||!!pending;
 const displayChance=result?.chance??chance;
 const description=item?'Выбран '+itemName(kind,item.name):'Выбери вещь';
 return <section className="iu-screen" aria-label="Апгрейдер">
  <header className="iu-head"><button type="button" className="iu-back" onClick={onBack} disabled={busy} aria-label="Назад">‹</button><h2>Апгрейдер</h2><span aria-hidden="true"/></header>
  <p className="iu-intro">Выбери номер или машину и множитель. Повезёт — получишь вещь дороже <b>в {label(multiplier)} раза</b> или сумму игровыми деньгами. Не повезёт — вещь сгорит.</p>
  <div className="iu-tabs"><button type="button" aria-pressed={kind==='plate'} disabled={locked} onClick={()=>changeKind('plate')}>Номера · {state?.plates.length??0}</button><button type="button" aria-pressed={kind==='car'} disabled={locked} onClick={()=>changeKind('car')}>Машины · {state?.cars.length??0}</button></div>
  <div className="iu-presets">{presets.map(m=><button type="button" key={m.chance} disabled={locked} aria-pressed={chance===m.chance} onClick={()=>changeChance(m.chance)}><b>×{m.multiplier}</b><small>{m.chance}%</small></button>)}</div>
  <div className="iu-slider"><div className="iu-slider-top"><b>Свой шанс</b><strong>{chance}% · ×{label(multiplier)}</strong></div><input type="range" min={8} max={55} step={1} value={chance} disabled={locked} aria-label="Свой шанс успеха" style={{background:'linear-gradient(to right,#ffa611 '+((chance-8)/47*100)+'%,#39393d '+((chance-8)/47*100)+'%)'}} onChange={e=>changeChance(Number(e.target.value))}/><div className="iu-slider-bottom"><span>8% — крупный выигрыш</span><span>55% — небольшой</span></div></div>
  <div className={"iu-wheel-wrap"+(result?(result.success?" iu-wheel-win":" iu-wheel-loss"):"")+(result&&animations?" iu-wheel-fx":"")}>
   <svg className="iu-wheel" viewBox="0 0 220 220" role="img" aria-label={'Вероятность успеха '+displayChance+'%'}>
    <circle cx="110" cy="110" r="87" stroke="#621e1a" strokeWidth="19" fill="none"/>
    <circle cx="110" cy="110" r="87" stroke="#ffa414" strokeWidth="19" fill="none" pathLength="100" strokeDasharray={displayChance+' '+(100-displayChance)} transform="rotate(-90 110 110)"/>
    <g transform={'rotate('+angle+' 110 110)'}><circle cx="110" cy="13" r="10" fill="#fff" stroke="#090909" strokeWidth="3"/></g>
    <text className="iu-wheel-percent" x="110" y="106" textAnchor="middle">{displayChance}%</text>
    <text className="iu-wheel-label" x="110" y="126" textAnchor="middle">{busy?'Прокрутка…':result?(result.success?'Успех':'Неудача'):item?'Шанс успеха':'выбери вещь'}</text>
   </svg>
  </div>
  {item&&!result&&<div className="iu-selected"><b>{description}</b><span>{money(item.value)} → <strong>{money(target)}</strong></span></div>}
  {result&&<UpgradeResultEffect key={result.request_id} result={result} animations={animations}/>}
  <button type="button" className="iu-action" disabled={busy||(!item&&!pending)} onClick={()=>pending?void attempt():setConfirm(true)}>{busy?'Апгрейд…':pending?'Проверить незавершённый апгрейд':item?'Апгрейд · ×'+label(multiplier):'Выбери номер или машину'}</button>
  {error&&<div className="iu-error" role="alert">{error}<button type="button" onClick={()=>{setError('');setReload(v=>v+1)}}>Обновить</button>{pending&&!busy&&<button type="button" onClick={()=>{remember(null);setSelected('');setReload(v=>v+1)}}>Закрыть запрос и обновить</button>}</div>}
  <div className="iu-inventory"><div className="iu-inventory-head"><h3>{kind==='plate'?'Номера из гаража':'Машины из автопарка'}</h3><span>{items.length}</span></div>
  {items.length>6&&<input className="iu-search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Поиск" aria-label="Поиск предмета"/>}
  <div className={'iu-list iu-list-'+kind}>{visible.map(i=>{
   const plateKind=plateKinds[i.id]??'civilian';
   const bodyLength=Array.from(getPlateDisplay(i.name,plateKind).body).length;
   const tint=rarityColors[i.rarity]??'#aeb5bc';
   return <button type="button" className="iu-item iu-item-tile" key={i.id} aria-label={itemName(kind,i.name)+' · '+money(i.value)} aria-pressed={selected===i.id} disabled={locked} style={{'--iu-item-rarity':tint,'--iu-plate-size':Math.min(18,115/Math.max(1,bodyLength))+'cqw'} as CSSProperties} onClick={()=>{setSelected(i.id);setResult(null);setAngle(0)}}>
    {kind==='plate'?<div className="iu-garage-preview"><GaragePlate plate={i.name} kind={plateKind}/></div>:<div className="iu-car-preview"><CarImage id={i.name}/></div>}
    <div className="iu-item-details"><span className="iu-item-rarity"><i/>{rarityLabels[i.rarity]??'Предмет'}</span>{kind==='car'&&<b className="iu-car-name">{itemName(kind,i.name)}</b>}<strong>{money(i.value)}</strong></div>
    <span className="iu-item-mark" aria-hidden="true">{selected===i.id?'✓':''}</span>
   </button>
  })}</div>
  {!state&&!error?<p>Загрузка…</p>:state&&!visible.length?<p>{items.length?'Ничего не найдено':'Нет доступных предметов'}</p>:null}
  </div>
  {confirm&&item&&<div className="iu-overlay" role="dialog" aria-modal="true" aria-label="Подтверждение апгрейда"><section><h3>Подтвердить апгрейд?</h3><p>{itemName(kind,item.name)} · {money(item.value)}</p><p>Шанс {chance}%, награда при успехе {money(target)}. При неудаче предмет исчезнет без компенсации. Успех даёт новый предмет или игровые монеты.</p><div><button type="button" onClick={()=>setConfirm(false)}>Отмена</button><button type="button" className="iu-action" onClick={()=>void attempt()}>Подтвердить</button></div></section></div>}
 </section>;
}

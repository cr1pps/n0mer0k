import { MARKET_RARITY_NAMES as rarityLabels, MARKET_RARITY_COLORS as rarityColors } from '../config/plateRarities';
import {carImageUrl} from '../lib/carImages';
import {useEffect,useLayoutEffect,useRef,useState,type CSSProperties} from 'react';
import {gameApi} from '../lib/gameApi';
import {carById} from './CarCollectionPreview';
import {CompactGaragePlate} from './GaragePlate';
import {GameDialog} from './GameDialog';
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
function itemName(k:Kind,name:string){return k==='car'?(carById(name)?.name??name.replace(/_/g,' ')):name;}
function pendingKey(initData:string){try{const id=JSON.parse(new URLSearchParams(initData).get('user')??'{}').id;return Number.isSafeInteger(id)?'n0merok-item-upgrade:'+id:'';}catch{return '';}}
function readPending(key:string):Pending|null{try{const v=JSON.parse(key?localStorage.getItem(key)??'null':'null');return v&&['plate','car'].includes(v.kind)&&typeof v.itemId==='string'&&Number.isInteger(v.chance)&&v.chance>=8&&v.chance<=55&&typeof v.requestId==='string'?v:null;}catch{return null;}}
function CarImage({id}:{id:string}){const [broken,setBroken]=useState(false);return broken?<span className="iu-car-fallback">🚘</span>:<img className="iu-car-art" src={carImageUrl(id)} alt="" loading="lazy" onError={()=>setBroken(true)}/>;}
function OutcomeArt({kind,name,format}:{kind:Kind;name:string;format?:string}){
 return kind==='plate'?<CompactGaragePlate plate={name} kind={format}/>:<CarImage key={name} id={name}/>;
}
function UpgradeResultEffect({result:r,animations}:{result:Result;animations:boolean}){
 const win=r.success;
 const parts=Array.from({length:14},(_,i)=>{const a=i*Math.PI*2/14;return {x:Math.cos(a)*(64+(i%3)*15),y:Math.sin(a)*(51+(i%3)*12),rot:i*57};});
 return <div className={'iu-result '+(win?'iu-won':'iu-lost')+(animations?' iu-fx':'')} role="status" aria-live="polite">
  <div className="iu-fx-stage" aria-hidden="true">
   <div className="iu-fx-halo"/><div className="iu-fx-wave"/>
   {animations&&parts.map((p,i)=><i key={i} className="iu-fx-particle" style={{'--px':p.x+'px','--py':p.y+'px','--pr':p.rot+'deg','--pd':(i%4)*35+'ms'} as CSSProperties}/>)}
   {win&&r.prize?<div className="iu-prize-art"><OutcomeArt kind={r.prize.kind} name={r.prize.name}/></div>:win?<div className="iu-fx-emblem"><svg viewBox="0 0 64 64"><path d="M32 3 57 13v20c0 12-10 22-25 28C17 55 7 45 7 33V13Z" fill="#332718" stroke="#ffd28a" strokeWidth="2"/><path d="m18 32 9 9 19-20" fill="none" stroke="#ffe0a6" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/><path d="m32 9 19 8v16" fill="none" stroke="#fff1ce" strokeOpacity=".5" strokeWidth="1.5"/></svg></div>:<div className="iu-fx-broken">
    {r.kind==='plate'?<><div className="iu-fx-piece iu-fx-left"><CompactGaragePlate plate={r.name}/></div><div className="iu-fx-piece iu-fx-right"><CompactGaragePlate plate={r.name}/></div></>:<><div className="iu-fx-piece iu-fx-left iu-fx-car"><CarImage id={r.name}/></div><div className="iu-fx-piece iu-fx-right iu-fx-car"><CarImage id={r.name}/></div></>}
    <svg className="iu-fx-crack" viewBox="0 0 30 55"><path d="M17 0 9 17 20 24 6 40 14 55" stroke="#ff9c8c" strokeWidth="2.5" fill="none" strokeLinejoin="round"/></svg>
   </div>}
  </div>
  <div className="iu-fx-copy"><b>{win?'Апгрейд успешен':'Предмет потерян'}</b><small>{itemName(r.kind,r.name)} · ×{label(r.multiplier)}</small>
   {win?<><div className="iu-fx-value">{r.prize?<><span className="iu-fx-prize-name">{itemName(r.prize.kind,r.prize.name)}</span><strong>{money(r.prize.value)}</strong>{r.paid>0&&<small>+ {money(r.paid)} на баланс</small>}</>:<strong>+{money(r.paid)}</strong>}</div><small>Награда сохранена</small></>:<><strong className="iu-fx-loss">−{money(r.old_value)}</strong><small>Стоимость потерянного предмета</small></>}
  </div>
 </div>;
}
export function PlateUpgrade({initData,onBack,onInventoryChanged,plateKinds={},animations=true}:{initData:string;onBack:()=>void;onInventoryChanged:()=>Promise<void>;plateKinds?:Record<string,string>;animations?:boolean}){
 const key=pendingKey(initData);
 const [pending,setPending]=useState<Pending|null>(()=>readPending(key));
 const [state,setState]=useState<State|null>(null),[kind,setKind]=useState<Kind>(pending?.kind??'plate'),[selected,setSelected]=useState(pending?.itemId??''),[chance,setChance]=useState(pending?.chance??32);
 const [busy,setBusy]=useState(false),[confirm,setConfirm]=useState(false),[error,setError]=useState(''),[result,setResult]=useState<Result|null>(null),[angle,setAngle]=useState(0),[query,setQuery]=useState(''),[reload,setReload]=useState(0);
 const running=useRef(false),mounted=useRef(true),pointer=useRef<SVGGElement>(null);
 const motion=useRef<Animation|null>(null);
 const [spinning,setSpinning]=useState(false);
 const consoleRef=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{
  if(result||busy)consoleRef.current?.parentElement?.querySelector(':scope > .iu-action')?.scrollIntoView({block:'nearest',behavior:'instant'});
 },[result,busy]);
 const [syncing,setSyncing]=useState(true);
 const [syncError,setSyncError]=useState('');
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;motion.current?.cancel();};},[]);
 useEffect(()=>{if(!animations)motion.current?.finish();},[animations]);
 useEffect(()=>{
  const refresh=()=>{if(!document.hidden&&!running.current&&!confirm)setReload(v=>v+1);};
  document.addEventListener('visibilitychange',refresh);
  return ()=>document.removeEventListener('visibilitychange',refresh);
 },[confirm]);
 useEffect(()=>{
  let alive=true;
  setSyncing(true);
  gameApi<State>(initData,'item_upgrader_state').then(s=>{
   if(!alive)return;
   setSyncError('');
   setState(s);
   if(pending&&s.last?.request_id===pending.requestId){
    setQuery('');
    setResult(s.last);setAngle(s.last.chance*1.8+(s.last.success?0:180));
    remember(null);setSelected('');setError('');void onInventoryChanged().catch(()=>{});
   }else if(!pending&&selected&&!(kind==='plate'?s.plates:s.cars).some(i=>i.id===selected)){
    setSelected('');setConfirm(false);
   }
  }).catch(e=>{if(alive)setSyncError(e instanceof Error?e.message:'Ошибка загрузки');})
    .finally(()=>{if(alive)setSyncing(false);});
  return()=>{alive=false;};
 },[initData,reload]);
 function remember(v:Pending|null){setPending(v);try{if(key){if(v)localStorage.setItem(key,JSON.stringify(v));else localStorage.removeItem(key);}}catch{/* in-memory retry remains */}}
 const items=kind==='plate'?state?.plates??[]:state?.cars??[];
 const item=items.find(i=>i.id===selected);
 const multiplier=factor(chance),target=item?Math.floor(Number(item.value)*Math.round(multiplier*100)/100):0;
 const visible=items.filter(i=>itemName(kind,i.name).toLowerCase().includes(query.trim().toLowerCase()));
 function changeKind(k:Kind){setError('');setKind(k);setSelected('');setQuery('');setResult(null);setAngle(0);}
 function changeChance(c:number){setChance(c);setResult(null);setAngle(0);}
 async function attempt(){
  if(running.current||syncing||(!pending&&!item))return;
  consoleRef.current?.scrollIntoView({block:'nearest',behavior:'instant'});
  const req=pending??{kind,itemId:item!.id,chance,requestId:crypto.randomUUID()};
  running.current=true;setBusy(true);setConfirm(false);setError('');setResult(null);remember(req);
  try{
   const r=await gameApi<Result>(initData,'item_upgrader_try',req);
   if(mounted.current){
    const arc=r.chance*3.6;
    const landing=r.success?arc/2:arc+(360-arc)/2;
    // The server decides the outcome. Animate only the pointer, independently
    // of the inventory, and finish on the same angle even when skipped.
    if(animations&&pointer.current?.animate&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
     try{
      const spin=pointer.current.animate([{transform:'rotate(0deg)',offset:0,easing:'cubic-bezier(.24,.04,.42,1)'},
        {transform:'rotate('+(1080+landing-17)+'deg)',offset:.82,easing:'ease-out'},
        {transform:'rotate('+(1080+landing)+'deg)'}],
        {duration:2050,fill:'forwards'});
      motion.current=spin;setSpinning(true);
      await spin.finished;
      if(pointer.current)pointer.current.style.transform='rotate('+landing+'deg)';
     } catch { /* Unmount or unsupported animation must not repeat a request. */ }
     finally {motion.current?.cancel();motion.current=null;if(mounted.current)setSpinning(false);}
    }
    if(mounted.current){setAngle(landing);setResult(r);setSelected('');setQuery('');remember(null);setState(s=>s?{...s,plates:s.plates.filter(i=>r.kind!=='plate'||i.id!==r.item_id),cars:s.cars.filter(i=>r.kind!=='car'||i.id!==r.item_id),last:r}:s);setReload(v=>v+1);}
   }
   await onInventoryChanged().catch(()=>{});
  }catch(e){
   if(!mounted.current)return;
   if(e instanceof Error&&'status' in e&&e.status===409){
    remember(null);setSelected('');setQuery('');
    setState(s=>s?{...s,plates:s.plates.filter(i=>req.kind!=='plate'||i.id!==req.itemId),cars:s.cars.filter(i=>req.kind!=='car'||i.id!==req.itemId)}:s);
    setError('Предмет больше недоступен. Выбери другой из списка.');
    void onInventoryChanged().catch(()=>{});
   }else setError((e instanceof Error?e.message:'Ошибка')+'. Можно проверить эту же попытку.');
   setReload(v=>v+1);
  }
  finally{running.current=false;if(mounted.current)setBusy(false);}
 }
 const locked=busy||!!pending||syncing;
 const displayChance=result?.chance??chance;
 const risk=100-displayChance;
 return <section className="iu-screen" aria-label="Апгрейдер">
  <header className="journey-head">
   <button type="button" onClick={onBack} aria-label="Назад" disabled={busy}>‹</button>
   <h2>Апгрейдер</h2><button type="button" className="iu-refresh" disabled={busy||syncing} aria-label="Обновить предметы" onClick={()=>setReload(v=>v+1)}>
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M20 11a8 8 0 1 0-2 7M20 4v7h-7"/></svg>
   </button>
  </header>
  <div className="iu-tabs" role="group" aria-label="Тип предмета"><button type="button" aria-pressed={kind==='plate'} disabled={locked} onClick={()=>changeKind('plate')}>Номера · {state?.plates.length??0}</button><button type="button" aria-pressed={kind==='car'} disabled={locked} onClick={()=>changeKind('car')}>Машины · {state?.cars.length??0}</button></div>
  <div className="iu-presets" role="group" aria-label="Множитель">{presets.map(m=><button type="button" key={m.chance} disabled={locked} aria-pressed={chance===m.chance} onClick={()=>changeChance(m.chance)}><b>×{m.multiplier}</b><small>{m.chance}%</small></button>)}</div>
  <div ref={consoleRef} className="upgrade-console">
  <div className="iu-slider"><div className="iu-slider-top"><b>Множитель</b><strong>×{label(multiplier)}</strong></div><input type="range" min={8} max={55} step={1} value={chance} disabled={locked} aria-label="Свой шанс успеха" style={{background:'linear-gradient(to right,#d4af37 '+((chance-8)/47*100)+'%,#39393d '+((chance-8)/47*100)+'%)'}} onChange={e=>changeChance(Number(e.target.value))}/><div className="iu-slider-bottom"><span>8%</span><span>55%</span></div>
    <div className="iu-target"><small>{result?'Цель попытки':'При успехе'}</small><b>{result?money(result.target):item?money(target):'—'}</b></div>
   </div>
  <div className={"iu-wheel-wrap" +(result?(result.success?" iu-wheel-win":" iu-wheel-loss"):"")+(result&&animations?" iu-wheel-fx":"")}>
   <svg className="iu-wheel" viewBox="0 0 220 220" role="img" aria-label={'Вероятность успеха '+displayChance+'%'}>
    <circle cx="110" cy="110" r="100" fill="#0d111a" stroke="#343e50"/>
    <circle cx="110" cy="110" r="86" stroke="#60343f" strokeWidth="14" fill="none"/>
    <g transform="rotate(-90 110 110)">
     <circle className="iu-zone" style={{transition:animations&&!busy?'stroke-dasharray .24s ease-out':'none'}} cx="110" cy="110" r="86" stroke="#ffcf58" strokeWidth="14" fill="none" pathLength="100" strokeDasharray={displayChance+' '+risk}/>
     {Array.from({length:40},(_,i)=><path key={i} d={i%5?'M70 0h4':'M66 0h8'} transform={'translate(110 110) rotate('+i*9+')'} stroke={i*2.5<displayChance?'#ffda80':'#556073'} strokeWidth={i%5?1.4:2.5}/>)}
    </g>
    <g ref={pointer} className="iu-pointer" style={{transform:'rotate('+angle+'deg)'}}>
     <path d="M99 8H121L110 36Z" stroke="#0d111a" strokeWidth="3" strokeLinejoin="round" fill="#fff"/>
    </g>
    <text className="iu-wheel-percent" x="110" y="106" textAnchor="middle">{displayChance}%</text>
    <text className="iu-wheel-label" x="110" y="126" textAnchor="middle">{result?(result.success?'Успех':'Неудача'):busy?'Попытка…':'Шанс успеха'}</text>
   </svg>
  </div>
  </div>
  <div className="odds-strip" aria-hidden="true">
    <span>Успех {displayChance}%</span><span>Потеря {risk}%</span>
    <i><b style={{width:displayChance+'%',transition:animations&&!busy?'width .24s ease-out':'none'}}/></i>
  </div>
  {!result&&<div className="iu-preview">
    {item?<><div className="iu-stake"><OutcomeArt kind={kind} name={item.name} format={plateKinds[item.id]}/></div>
      <div><small>{kind==='plate'?'Стоимость номера':itemName(kind,item.name)}</small><b>{money(item.value)}</b></div></>:
      <span>{kind==='plate'?'Выбери номер из гаража':'Выбери машину из автопарка'}</span>}
   </div>}
  {!result&&<p className="upgrade-risk"><b>При неудаче выбранный предмет сгорит.</b></p>}
  {result&&<UpgradeResultEffect key={result.request_id} result={result} animations={animations}/>}
  {spinning?<button type="button" className="iu-action iu-skip" onClick={()=>motion.current?.finish()}>Показать результат</button>:
   result?<button type="button" className="iu-action" disabled={busy||syncing} onClick={()=>{setResult(null);setAngle(0);}}>Ещё один апгрейд</button>:
   <button type="button" className="iu-action" disabled={busy||syncing||(!item&&!pending)} onClick={()=>pending?void attempt():setConfirm(true)}>{busy?'Апгрейд…':pending?'Проверить незавершённый апгрейд':item?'Апгрейд · ×'+label(multiplier):'Выбери предмет'}</button>}
  {(error||syncError)&&<div className="iu-error" role="alert">{syncError||error}<button type="button" disabled={busy||syncing} onClick={()=>{if(!pending)setError('');setReload(v=>v+1)}}>Обновить</button>{pending&&!busy&&<button type="button" onClick={()=>{remember(null);setSelected('');setReload(v=>v+1)}}>Закрыть запрос и обновить</button>}</div>}
  <div className="iu-inventory"><div className="iu-inventory-head"><h3>{kind==='plate'?'Номера из гаража':'Машины из автопарка'}</h3><span>{items.length}</span></div>
  {(items.length>6||query)&&<input className="iu-search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Поиск" aria-label="Поиск предмета"/>}
  <div className={'iu-list iu-list-'+kind}>{visible.map(i=>{
   const plateKind=plateKinds[i.id]??'civilian';
   const tint=rarityColors[i.rarity]??'#aeb5bc';
   return <button type="button" className="iu-item iu-item-tile" key={i.id} aria-label={itemName(kind,i.name)+' · '+money(i.value)} aria-pressed={selected===i.id} disabled={locked} style={{'--iu-item-rarity':tint} as CSSProperties} onClick={()=>{setSelected(i.id);setResult(null);setError('');setAngle(0);consoleRef.current?.scrollIntoView({block:'nearest',behavior:animations?'smooth':'auto'})}}>
    {kind==='plate'?<div className="iu-garage-preview"><div className="iu-plate-fit"><CompactGaragePlate plate={i.name} kind={plateKind}/></div></div>:<div className="iu-car-preview"><CarImage id={i.name}/></div>}
    <div className="iu-item-details"><span className="iu-item-rarity"><i/>{rarityLabels[i.rarity]??'Предмет'}</span>{kind==='car'&&<b className="iu-car-name">{itemName(kind,i.name)}</b>}<strong>{money(i.value)}</strong></div>
    <span className="iu-item-mark" aria-hidden="true">{selected===i.id?'✓':''}</span>
   </button>
  })}</div>
  {!state&&!error?<p>Загрузка…</p>:state&&!visible.length?<p>{items.length?'Ничего не найдено':'Нет доступных предметов'}</p>:null}
  </div>
  {confirm&&item&&<GameDialog title="Подтвердить апгрейд?" onClose={()=>setConfirm(false)} variant="iu-confirm">
   <div className="iu-confirm-art"><OutcomeArt kind={kind} name={item.name} format={plateKinds[item.id]}/></div>
   <div className="iu-confirm-line"><span>{itemName(kind,item.name)}</span><b>{money(item.value)}</b></div>
   <div className="iu-confirm-line"><span>При успехе · {chance}%</span><b>{money(target)}</b></div>
   <p>Ты получишь более дорогой предмет и разницу монетами или всю сумму монетами.</p>
   <p className="iu-warning">Риск потери — {risk}%. При неудаче предмет исчезнет без компенсации.</p>
   <div className="dialog-actions"><button type="button" onClick={()=>setConfirm(false)}>Отмена</button><button type="button" className="gold-action" disabled={busy||syncing} onClick={()=>void attempt()}>Подтвердить</button></div>
  </GameDialog>}
 </section>;
}

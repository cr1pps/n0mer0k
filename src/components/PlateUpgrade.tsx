import { useEffect,useState,useRef } from 'react';
import { gameApi } from '../lib/gameApi';
import './PlateUpgrade.css';
type Chance=7|40|70;
type Plate={id:number;plate:string;rarity:string;reward:number;plate_kind:string};
type Result={request_id:string;plate_id:number;plate:string;chance:Chance;success:boolean;old_reward:number;new_reward:number};
type State={available:boolean;next_reset:string|null;last:Result|null;plates:Plate[]};
const modes=[{chance:7 as const,factor:5},{chance:40 as const,factor:1.7},{chance:70 as const,factor:1.4}];
const money=(n:number)=>Number(n).toLocaleString('ru-RU')+' ₽';
const rarityColors:Record<string,string>={common:'#aeb5bc',uncommon:'#61cc89',rare:'#66aaff',superrare:'#62c8df',epic:'#ba8bff',legendary:'#efb15b',mythic:'#ff777e'};
export function PlateUpgrade({initData,onUpdated,onBack,animations=true}:{initData:string;onUpdated:(id:number,reward:number)=>void;onBack:()=>void;animations?:boolean}){
 const [state,setState]=useState<State|null>(null),[selected,setSelected]=useState<number|null>(null),[chance,setChance]=useState<Chance>(40);
 const [busy,setBusy]=useState(false),[confirm,setConfirm]=useState(false),[error,setError]=useState(''),[reload,setReload]=useState(0),[result,setResult]=useState<Result|null>(null),[angle,setAngle]=useState(0),[spinning,setSpinning]=useState(false),[query,setQuery]=useState('');
 const locked=useRef(false);
 useEffect(()=>{let active=true;gameApi<State>(initData,'plate_upgrade_state').then(s=>{if(!active)return;setState(s);setSelected(id=>s.plates.some(p=>p.id===id)?id:s.plates[0]?.id??null);if(s.last)onUpdated(Number(s.last.plate_id),Number(s.last.new_reward));}).catch(e=>{if(active)setError(e instanceof Error?e.message:'Не удалось загрузить список');});return()=>{active=false;};},[initData,reload,onUpdated]);
 const plate=state?.plates.find(p=>p.id===selected),factor=modes.find(m=>m.chance===chance)!.factor,potential=plate?Math.round(Number(plate.reward)*factor):0;
 const display=state?.plates.filter(p=>p.plate.toLowerCase().includes(query.trim().toLowerCase()))??[];
 async function attempt(){
  if(!plate||!state?.available||locked.current)return;
  locked.current=true;setBusy(true);setError('');setConfirm(false);setResult(null);
  try{
   const r=await gameApi<Result>(initData,'plate_upgrade',{plateId:plate.id,chance,requestId:crypto.randomUUID()});
   onUpdated(Number(r.plate_id),Number(r.new_reward));
   // Pointer stops at the center of the actual server-selected sector.
   // No client random decision; a failed network request never invents a result.
   if(animations&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
    const target=r.success?chance*3.6/2:(chance*3.6+360)/2;
    setSpinning(true);
    setAngle(a=>Math.ceil(a/360)*360+1080+(360-target));
    await new Promise<void>(resolve=>window.setTimeout(resolve,1750));
   }
   setResult(r);setSelected(null);setState(s=>s?{...s,last:r,plates:s.plates.filter(p=>p.id!==plate.id)}:s);
  }catch(e){setError((e instanceof Error?e.message:'Ошибка')+'. Проверь результат перед новой попыткой.');setState(null);setReload(v=>v+1);}
  finally{setSpinning(false);setBusy(false);locked.current=false;}
 }
 return <section className="pu-page pu-redesign">
  <header className="pu-top"><button type="button" className="pu-back" disabled={busy} onClick={onBack}>‹ Ещё</button><h2>Апгрейд</h2><span>×{String(factor).replace('.',',')}</span></header>
  <div className="pu-card pu-game">
   <div className="pu-wheel-area"><div className="pu-wheel-pointer"/><div className="pu-wheel" style={{background:'conic-gradient(#4ee6a5 0 '+chance+'%,#62343b '+chance+'% 100%)',transform:'rotate('+angle+'deg)',transition:spinning?'transform 1.65s cubic-bezier(.12,.72,.15,1)':'none'}}/><div className="pu-wheel-center"><b>{busy?(spinning?'↻':'…'):chance+'%'}</b><small>{busy?'Проверка':'Шанс'}</small></div></div>
   <div className="pu-game-info"><small>ВЫБРАННЫЙ НОМЕР</small><strong className="pu-selected-plate">{plate?.plate??'Выбери номер'}</strong><div><span>Сейчас</span><b>{plate?money(plate.reward):'—'}</b></div><div><span>При успехе</span><b className="pu-win-value">{plate?money(potential):'—'}</b></div></div>
   <div className="pu-modes" aria-label="Шанс апгрейда">{modes.map(m=><button type="button" key={m.chance} disabled={busy||confirm} aria-pressed={chance===m.chance} onClick={()=>{setChance(m.chance);setResult(null);setAngle(0);}}><b>{m.chance}%</b><small>×{String(m.factor).replace('.',',')}</small></button>)}</div>
   <button type="button" className="pu-action" disabled={!plate||!state?.available||busy||confirm} onClick={()=>setConfirm(true)}>{busy?'Выполняется апгрейд…':'Апгрейд · бесплатно'}</button>
   <small className="pu-risk">При неудаче номер исчезнет. Одна попытка на экземпляр.</small>
  </div>
  {result&&<div className={'pu-result'+(result.success?' pu-success':' pu-loss')} role="status"><b>{result.success?'✓ Успешный апгрейд':'× Номер потерян'}</b><span>{result.plate} · {result.chance}%</span><strong>{money(result.old_reward)} → {money(result.new_reward)}</strong><small>{result.success?'Стоимость увеличена':'Номер снова доступен для генерации'}</small></div>}
  {error&&<div className="pu-notice">{error}<button type="button" disabled={busy} onClick={()=>{setError('');setReload(v=>v+1)}}>Обновить</button></div>}
  {!state&&!error&&<p className="pu-notice">Загрузка номеров…</p>}
  {state&&<div className="pu-inventory"><div className="pu-list-head"><h3>Выбери номер из гаража</h3><span>{state.plates.length}</span></div>{state.plates.length>6&&<input className="pu-search" aria-label="Поиск номера" placeholder="Поиск номера" value={query} onChange={e=>setQuery(e.target.value)}/>}<div className="pu-list">{display.map(p=><button type="button" key={p.id} disabled={busy||confirm} aria-pressed={selected===p.id} onClick={()=>{setSelected(p.id);setResult(null);setAngle(0)}}><span className="pu-plate" style={{borderColor:rarityColors[p.rarity]??'#999'}}>{p.plate}</span><b>{money(p.reward)}</b><i>{selected===p.id?'✓':'○'}</i></button>)}</div>{!display.length&&<p className="pu-notice">{state.plates.length?'Ничего не найдено':'Нет доступных коллекционных номеров. Сейф, сезонные призы, уже улучшенные и выставленные номера недоступны.'}</p>}</div>}
  {confirm&&plate&&<div className="pu-confirm" role="dialog" aria-modal="true" aria-label="Подтверждение апгрейда"><section><h3>Подтвердить апгрейд?</h3><p>{plate.plate} · шанс {chance}%</p><p>При успехе: {money(potential)}. При неудаче номер будет удалён из гаража без компенсации. Этот экземпляр нельзя улучшать повторно.</p><div><button type="button" onClick={()=>setConfirm(false)}>Отмена</button><button type="button" className="pu-action" onClick={()=>void attempt()}>Подтвердить</button></div></section></div>}
  <small className="pu-foot">Без Stars и монет. Количество попыток в день не ограничено.</small>
 </section>;
}

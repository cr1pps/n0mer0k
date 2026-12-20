import { useEffect,useState } from 'react';
import { gameApi } from '../lib/gameApi';
import './PlateUpgrade.css';
type Chance=7|40|70;
type Plate={id:number;plate:string;rarity:string;reward:number;plate_kind:string};
type Result={request_id:string;plate_id:number;plate:string;chance:Chance;success:boolean;old_reward:number;new_reward:number};
type State={available:boolean;next_reset:string;last:Result|null;plates:Plate[]};
const modes=[{chance:7 as const,factor:5,label:'Максимум'},{chance:40 as const,factor:1.7,label:'Баланс'},{chance:70 as const,factor:1.4,label:'Надёжный'}];
const money=(n:number)=>Number(n).toLocaleString('ru-RU')+' ₽';
const rarityNames:Record<string,string>={common:'Обычный',uncommon:'Необычный',rare:'Редкий',superrare:'Сверхредкий',epic:'Эпический',legendary:'Легендарный',mythic:'Мифический'};
export function PlateUpgrade({initData,onUpdated,onBack}:{initData:string;onUpdated:(id:number,reward:number)=>void;onBack:()=>void}){
 const [state,setState]=useState<State|null>(null);
 const [selected,setSelected]=useState<number|null>(null);
 const [chance,setChance]=useState<Chance>(40);
 const [busy,setBusy]=useState(false);
 const [confirm,setConfirm]=useState(false);
 const [error,setError]=useState('');
 const [reload,setReload]=useState(0);
 const [result,setResult]=useState<Result|null>(null);
 useEffect(()=>{let active=true;setError('');gameApi<State>(initData,'plate_upgrade_state').then(s=>{if(!active)return;setState(s);if(s.last){setResult(s.last);onUpdated(Number(s.last.plate_id),Number(s.last.new_reward));}}).catch(e=>{if(active)setError(e instanceof Error?e.message:'Не удалось загрузить список');});return()=>{active=false;};},[initData,reload,onUpdated]);
 const plate=state?.plates.find(p=>p.id===selected);
 const factor=modes.find(m=>m.chance===chance)!.factor;
 const potential=plate?Math.round(Number(plate.reward)*factor):0;
 async function attempt(){
  if(!plate||!state?.available||busy)return;
  setBusy(true);setError('');setConfirm(false);
  try{
   const r=await gameApi<Result>(initData,'plate_upgrade',{plateId:plate.id,chance,requestId:crypto.randomUUID()});
   setResult(r);onUpdated(Number(r.plate_id),Number(r.new_reward));setState(s=>s?{...s,available:false,last:r,plates:s.plates.filter(p=>p.id!==plate.id)}:s);
  }catch(e){setError((e instanceof Error?e.message:'Ошибка')+'. Проверь результат перед новой попыткой.');setState(null);setReload(v=>v+1);}
  finally{setBusy(false);}
 }
 return <section className="pu-page">
  <button type="button" className="pu-back" disabled={busy} onClick={onBack}>‹ Ещё</button>
  <header><span>N0MER0K / UPGRADE</span><h2>Апгрейд номеров</h2><p>Улучши стоимость коллекционного номера. Одна попытка в сутки. При неудаче выбранный номер теряется.</p></header>
  <div className="pu-card"><div className="pu-dial" style={{background:'conic-gradient(#d5af67 '+chance+'%,#313239 0)'}}><div><b>{chance}%</b><small>Шанс успеха</small></div></div>
  <div className="pu-modes" aria-label="Шанс апгрейда">{modes.map(m=><button type="button" key={m.chance} disabled={busy||confirm} aria-pressed={chance===m.chance} onClick={()=>setChance(m.chance)}><b>{m.chance}%</b><small>×{String(m.factor).replace('.',',')}</small></button>)}</div>
  <div className="pu-detail"><span>Неудача</span><b>Номер исчезает из гаража</b></div></div>
  {result&&<div className={'pu-result'+(result.success?' pu-success':'')} role="status"><b>{result.success?'Апгрейд успешен!':'Апгрейд не сработал'}</b><span>{result.plate}</span><strong>{money(result.old_reward)} → {money(result.new_reward)}</strong><small>Шанс: {result.chance}% · {result.new_reward===0?'Номер потерян и возвращён в генерацию':'Номер сохранён'}</small></div>}
  {state&&!state.available&&<p className="pu-notice">Сегодня попытка использована. Следующее открытие: {new Date(state.next_reset).toLocaleString('ru-RU')}.</p>}
  {error&&<div className="pu-notice">{error}<button type="button" disabled={busy} onClick={()=>setReload(v=>v+1)}>Обновить</button></div>}
  {!state&&!error&&<p className="pu-notice">Загрузка номеров…</p>}
  {state?.available&&<><h3>Выбери номер из гаража</h3><div className="pu-list">{state.plates.map(p=><button type="button" key={p.id} disabled={busy||confirm} aria-pressed={selected===p.id} onClick={()=>setSelected(p.id)}><span className="pu-plate">{p.plate}</span><span><b>{money(p.reward)}</b><small>{rarityNames[p.rarity]??p.rarity}</small></span><i>{selected===p.id?'✓':'○'}</i></button>)}</div>
  {state.plates.length===0&&<p className="pu-notice">Нет доступных коллекционных номеров. Сейф, сезонные призы, уже использованные номера и номера на рынке недоступны.</p>}
  {plate&&<div className="pu-card pu-preview"><span>При успешном апгрейде</span><b>{money(plate.reward)} → {money(potential)}</b><small>Комбинация и редкость не меняются.</small></div>}
  <button type="button" className="pu-action" disabled={!plate||busy||confirm} onClick={()=>setConfirm(true)}>{busy?'Проверяем результат…':'Апгрейд · бесплатно'}</button></>}
  {confirm&&plate&&<div className="pu-confirm" role="dialog" aria-modal="true" aria-label="Подтверждение апгрейда"><section><h3>Подтвердить апгрейд?</h3><p>{plate.plate} · шанс {chance}%</p><p>При успехе: {money(potential)}. При неудаче номер будет удалён из гаража без компенсации. Попытка будет использована.</p><div><button type="button" onClick={()=>setConfirm(false)}>Отмена</button><button type="button" className="pu-action" onClick={()=>void attempt()}>Подтвердить</button></div></section></div>}
  <small className="pu-foot">Без Stars и списаний монет. Каждый экземпляр можно использовать только один раз. Потерянные и проданные игре номера снова могут выпасть. Сброс дневного лимита в 00:00 UTC.</small>
 </section>;
}

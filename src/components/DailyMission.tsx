import { useEffect,useRef,useState } from 'react';
import { gameApi } from '../lib/gameApi';
import './DailyMission.css';
type Task={id:string;title:string;description:string;metric:string;target:number;progress:number;reward:number;day:string;claimed:boolean;reset_at:string};
type Claim={task:Task;coins:number;paid:number};
const money=(n:number)=>Number(n).toLocaleString('ru-RU');
export function DailyMission({initData,onClose,onBalance}:{initData:string;onClose:()=>void;onBalance:(value:number)=>void}){
 const [task,setTask]=useState<Task|null>(null);
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const [refresh,setRefresh]=useState(0);
 const [paid,setPaid]=useState(0);
 const [clock,setClock]=useState(Date.now);
 const closeRef=useRef<HTMLButtonElement>(null);
 useEffect(()=>{closeRef.current?.focus();const timer=window.setInterval(()=>setClock(Date.now()),1000);return()=>window.clearInterval(timer);},[]);
 useEffect(()=>{let active=true;setError('');gameApi<Task>(initData,'daily_task_state').then(t=>{if(active)setTask(t);}).catch(e=>{if(active)setError(e instanceof Error?e.message:'Не удалось загрузить задание');});return()=>{active=false;};},[initData,refresh]);
 useEffect(()=>{if(task&&Date.parse(task.reset_at)<=clock&&!busy){setTask(null);setPaid(0);setRefresh(r=>r+1);}},[task,clock,busy]);
 const complete=Boolean(task&&task.progress>=task.target);
 const seconds=Math.max(0,Math.ceil(((task?Date.parse(task.reset_at):clock)-clock)/1000));
 const remaining=[Math.floor(seconds/3600),Math.floor(seconds%3600/60),seconds%60].map(v=>String(v).padStart(2,'0')).join(':');
 async function claim(){
  if(!task||!complete||task.claimed||busy)return;
  setBusy(true);setError('');
  try{const r=await gameApi<Claim>(initData,'daily_task_claim',{day:task.day});setTask(r.task);onBalance(Number(r.coins));setPaid(Number(r.paid));}
  catch(e){setError(e instanceof Error?e.message:'Не удалось получить награду');setRefresh(v=>v+1);}
  finally{setBusy(false);}
 }
 return <div className="dm-backdrop" onClick={()=>{if(!busy)onClose();}} onKeyDown={e=>{if(e.key==='Escape'&&!busy)onClose();}}>
  <section className="dm-window" role="dialog" aria-modal="true" aria-labelledby="dm-title" onClick={e=>e.stopPropagation()}>
   <button type="button" className="dm-close" ref={closeRef} disabled={busy} onClick={onClose} aria-label="Закрыть">×</button>
   <div className="dm-kicker">N0MER0K / DAILY</div>
   <div className="dm-art" aria-hidden="true"><svg viewBox="0 0 96 96" fill="none"><path d="M48 4 87 26v44L48 92 9 70V26L48 4Z" fill="#2b271e" stroke="#a88449" strokeWidth="1.5"/><path d="M48 11 80 30v36L48 85 16 66V30L48 11Z" stroke="#72572f"/><rect x="27" y="29" width="42" height="41" rx="6" fill="#e1bd79" stroke="#f8e3b2" strokeWidth="2"/><path d="M27 41h42M37 24v10m22-10v10" stroke="#5d4223" strokeWidth="3" strokeLinecap="round"/><path d="m37 54 7 7 14-15" stroke="#4b371f" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/><path d="m79 17 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#f3d28a"/></svg></div>
   <h2 id="dm-title">Ежедневное задание</h2>
   {task?<><div className="dm-time"><span>До нового задания</span><b>{remaining}</b></div>
    <div className="dm-task"><div className="dm-task-head"><small>ЗАДАНИЕ НА СЕГОДНЯ</small><span>{task.claimed?'✓ Получено':complete?'Выполнено':'В процессе'}</span></div><h3>{task.title}</h3><p>{task.description}</p>
    <div className="dm-progress-head"><span>Прогресс</span><b>{money(task.progress)} / {money(task.target)}</b></div><div className="dm-track" role="progressbar" aria-label="Прогресс задания" aria-valuenow={task.progress} aria-valuemin={0} aria-valuemax={task.target}><i style={{width:Math.min(100,task.progress/task.target*100)+'%'}}/></div></div>
    <div className="dm-reward"><span>Награда</span><b>+{money(task.reward)} ₽</b></div>
    {paid>0&&<p className="dm-paid" role="status">Награда зачислена на баланс!</p>}
    {complete&&!task.claimed?<button type="button" className="dm-action" disabled={busy} onClick={()=>void claim()}>{busy?'Получаем…':'Забрать награду'}</button>:<button type="button" className="dm-action" disabled={busy} onClick={onClose}>{task.claimed?'Продолжить игру':'Перейти в игру'}</button>}
    {!task.claimed&&<button type="button" className="dm-secondary" disabled={busy} onClick={()=>setRefresh(r=>r+1)}>Обновить прогресс</button>}
   </>:!error?<p role="status" className="dm-loading">Загружаем задание…</p>:null}
   {error&&<div className="dm-error" role="status">{error}<button type="button" disabled={busy} onClick={()=>setRefresh(r=>r+1)}>Повторить</button></div>}
   <small className="dm-foot">Новое задание каждый день в 00:00 UTC. Прогресс хранится на сервере. Награда выдаётся один раз.</small>
  </section>
 </div>;
}

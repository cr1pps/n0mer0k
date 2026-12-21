import { useEffect,useRef,useState } from 'react';
import { createPortal } from 'react-dom';
import { gameApi } from '../lib/gameApi';
import { validDailyTask,missionView,missionMetric,type DailyTask } from '../lib/dailyMissionView';
import './DailyMission.css';
type Claim={task:DailyTask;coins:number;paid:number};
const money=(n:number)=>Number(n).toLocaleString('ru-RU');
export function DailyMission({initData,onClose,onBalance,onPlay}:{onPlay:()=>void;initData:string;onClose:()=>void;onBalance:(value:number)=>void}){
 const [task,setTask]=useState<DailyTask|null>(null);
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const [loading,setLoading]=useState(true);
 const [refresh,setRefresh]=useState(0);
 const [paid,setPaid]=useState(0);
 const [clock,setClock]=useState(Date.now);
 const dialogRef=useRef<HTMLDialogElement>(null);
 const request=useRef(0),claimLock=useRef(false),expiredDay=useRef('');
 useEffect(()=>{const dialog=dialogRef.current;const previous=document.activeElement;if(dialog&&!dialog.open)dialog.showModal();const timer=window.setInterval(()=>setClock(Date.now()),1000);return()=>{window.clearInterval(timer);if(dialog?.open)dialog.close();if(previous instanceof HTMLElement&&previous.isConnected)previous.focus({preventScroll:true});};},[]);
 useEffect(()=>{setTask(null);setPaid(0);setBusy(false);claimLock.current=false;expiredDay.current='';return()=>{++request.current;};},[initData]);
 useEffect(()=>{const token=++request.current;setError('');setLoading(true);gameApi<DailyTask>(initData,'daily_task_state').then(t=>{if(request.current!==token)return;if(!validDailyTask(t))throw new Error('Сервер вернул некорректное задание');setTask(t);setClock(Date.now());}).catch(e=>{if(request.current===token)setError(e instanceof Error?e.message:'Не удалось загрузить задание');}).finally(()=>{if(request.current===token)setLoading(false);});return()=>{++request.current;};},[initData,refresh]);
 const view=task?missionView(task,clock):null;
 useEffect(()=>{if(task&&view?.expired&&!busy&&!loading&&expiredDay.current!==task.day){expiredDay.current=task.day;setPaid(0);setRefresh(r=>r+1);}},[task,view?.expired,busy,loading]);
 function reload(){if(!claimLock.current&&!loading){setRefresh(r=>r+1);}}
 async function claim(){
  if(!task||!view?.complete||missionView(task,Date.now()).expired||task.claimed||busy||loading||claimLock.current)return;
  claimLock.current=true;const token=++request.current;setBusy(true);setError('');
  try{const r=await gameApi<Claim>(initData,'daily_task_claim',{day:task.day});if(request.current!==token)return;if(!validDailyTask(r.task)||!Number.isSafeInteger(r.coins)||r.coins<0||!Number.isSafeInteger(r.paid)||r.paid<0)throw new Error('Не удалось подтвердить результат. Обнови прогресс.');setTask(r.task);onBalance(r.coins);setPaid(r.paid);}
  catch(e){if(request.current===token){setError(e instanceof Error?e.message:'Не удалось получить награду');setRefresh(v=>v+1);}}
  finally{if(request.current===token){claimLock.current=false;setBusy(false);}}
 }
 return createPortal(<dialog className="dm-window mission-v4" ref={dialogRef} aria-labelledby="dm-title" onCancel={e=>{e.preventDefault();if(!claimLock.current)onClose();}} onClick={e=>{if(e.target===e.currentTarget&&!claimLock.current)onClose();}}>
  <div className="dm-body">
   <header className="dm-header"><div><h2 id="dm-title">Задания дня</h2></div><button type="button" className="dm-close" disabled={busy} onClick={onClose} aria-label="Закрыть">×</button></header>
   {task&&view?<><div className="dm-time"><span>До нового задания</span><b>{view.remaining}</b></div>
    <div className="dm-task" data-state={task.claimed?'claimed':view.complete&&!view.expired?'ready':'active'}><div className="dm-task-head"><small>{missionMetric(task.metric)}</small><span>{view.status}</span></div><h3>{task.title}</h3><p>{task.description}</p>
    {!view.complete&&!view.expired&&!task.claimed&&<div className="mission-left">Осталось <b>{money(task.target-view.progress)}</b></div>}
    <div className="dm-progress-head"><span>{money(view.progress)} / {money(task.target)}</span><b>{view.percent}%</b></div><div className="dm-track" role="progressbar" aria-label="Прогресс задания" aria-valuenow={view.progress} aria-valuemin={0} aria-valuemax={task.target}><i style={{width:view.percent+'%'}}/></div></div>
    <div className="dm-reward"><span>{task.claimed?'Награда получена':'Награда'}</span><b>+{money(task.reward)} ₽</b></div>
    {paid>0&&<p className="dm-paid" role="status">Зачислено +{money(paid)} ₽</p>}
    {view.expired?<button type="button" className="dm-action" disabled={busy||loading} onClick={reload}>Обновить задание</button>:view.complete&&!task.claimed?<button type="button" className="dm-action" disabled={busy||loading} onClick={()=>void claim()}>{busy?'Получаем…':'Забрать награду'}</button>:<button type="button" className="dm-action" disabled={busy} onClick={onPlay}>{task.claimed?'Продолжить игру':'Перейти в игру'}</button>}
   </>:!error?<p role="status" className="dm-loading">Загружаем задание…</p>:null}
   {loading&&task&&<p className="dm-loading" role="status">Обновляем прогресс…</p>}
   {error&&<p className="dm-error" role="alert">{error}</p>}
   {(!task||(!task.claimed&&!view?.expired)||error)&&<button type="button" className="dm-secondary" disabled={busy||loading} onClick={reload}>{error?'Повторить':'Обновить прогресс'}</button>}
   <small className="dm-foot">Обновление в 00:00 UTC. Награду можно получить один раз.</small>
  </div>
 </dialog>,document.body);
}

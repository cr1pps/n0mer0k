import {Promo} from './Promo';
import {useEffect,useRef,useState} from 'react';
import {gameApi} from '../lib/gameApi';
import {GameDialog} from './GameDialog';
import './AdminPanel.css';

const labels={
 players:'Игроков',newPlayers:'Новых за 24 ч',plates:'Номеров в гаражах',vault:'Из них в сейфах',
 cars:'Автомобилей',listings:'Лотов на рынке',races:'Гонок со ставкой за 24 ч',rounds:'Раундов казино за 24 ч'
};
type Stats=Record<keyof typeof labels,number>&{updated:string};
const tasks=['Резервная копия проверена','Сборка и публикация завершены','Проверена генерация в Telegram','Проверены гараж, рынок и контейнеры','Проверены ошибки и платежи'];
const tools=[
 ['Исходный код','https://github.com/cr1pps/n0mer0k'],['Сборки','https://github.com/cr1pps/n0mer0k/actions'],
 ['Supabase','https://supabase.com/dashboard/project/gudimsstrxjfoawmggab'],['Функции','https://supabase.com/dashboard/project/gudimsstrxjfoawmggab/functions'],
 ['Google Диск','https://drive.google.com/'],['BotFather','https://t.me/BotFather']
];
type Check={name:string;ok:boolean};
async function diagnostics(){
 const base=new URL('./',location.href);
 const checks:[string,string,string][]=[['Главная','index.html','text/html']];
 for(const node of document.querySelectorAll<HTMLScriptElement|HTMLLinkElement>('script[type=module][src],link[rel=stylesheet]')){
  const js=node instanceof HTMLScriptElement;
  const url=new URL(js?node.src:node.href);
  if(url.origin===base.origin&&url.pathname.startsWith(base.pathname))checks.push([url.pathname.split('/').pop()!,url.href,js?'javascript':'text/css']);
 }
 for(const id of ['toolbox_common','garage_box_rare','trailer_epic','vault_legendary'])checks.push([id,'assets/containers/'+id+'.png','image/png']);
 return Promise.all(checks.map(async ([name,path,type])=>{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
  try{
   const response=await fetch(new URL(path,base),{cache:'no-store',signal:controller.signal,credentials:'omit',redirect:'error'});
   const bytes=new Uint8Array(await response.arrayBuffer());
   let ok=response.ok&&!!response.headers.get('content-type')?.includes(type)&&bytes.length>0;
   if(type==='image/png')ok=ok&&bytes.slice(0,8).join(',')==='137,80,78,71,13,10,26,10';
   if(type==='text/html')ok=ok&&new TextDecoder().decode(bytes).includes('id="root"');
   return {name,ok};
  }catch{return {name,ok:false};}finally{clearTimeout(timer);}
 }));
}
function ReleaseTools(){
 const [report,set]=useState<Check[]>([]),[checking,run]=useState(false);
 const [checked,toggle]=useState<string[]>([]);
 return <>
  <details><summary>Диагностика приложения</summary>
   <button type="button" disabled={checking} onClick={async()=>{run(true);try{set(await diagnostics());}finally{run(false);}}}>{checking?'Проверяем…':'Проверить файлы'}</button>
   {report.map(r=><p key={r.name}>{r.ok?'✓':'Ошибка'} · {r.name}</p>)}
   {!!report.length&&<a download="N0MEROK-check.json" href={'data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(report,null,2))}>Скачать отчёт</a>}
  </details>
  <details><summary>Проверка релиза · {checked.length} из {tasks.length}</summary>
   {tasks.map(t=><label key={t}><input type="checkbox" checked={checked.includes(t)} onChange={()=>toggle(old=>old.includes(t)?old.filter(v=>v!==t):[...old,t])}/>{t}</label>)}
  </details>
  <details><summary>Инструменты проекта</summary>{tools.map(([name,href])=><a key={name} href={href} target="_blank" rel="noreferrer">{name} ↗</a>)}</details>
 </>;
}
export default function AdminPanel({initData}:{initData:string}){
 const [allowed,show]=useState(false),[stats,set]=useState<Stats|null>(null),[busy,wait]=useState(false);
 const [error,fail]=useState(false);
 const serial=useRef(0);
 useEffect(()=>{
  let live=true,checking=false;
  function hide(){++serial.current;show(false);set(null);fail(false);wait(false);}
  async function check(){
   if(document.hidden){hide();return;}
   if(checking)return;
   checking=true;
   const id=serial.current;
   try{
    const response=await gameApi<{allowed:boolean}>(initData,'admin_access');
    if(live&&id===serial.current&&!document.hidden){
     if(response.allowed===true)show(true);else hide();
    }
   }catch{if(live&&id===serial.current)hide();}
   finally{checking=false;}
  }
  void check();
  const timer=setInterval(check,60000);
  document.addEventListener('visibilitychange',check);
  return()=>{live=false;++serial.current;clearInterval(timer);document.removeEventListener('visibilitychange',check);};
 },[initData]);
 async function load(){
  const id=++serial.current;
  wait(true);fail(false);
  try{
   const data=await gameApi<Stats>(initData,'admin_dashboard');
   if(id===serial.current)set(data);
  }catch(e){
   if(id!==serial.current)return;
   set(null);
   if((e as {status?:number})?.status===403)show(false);
   else fail(true);
  }finally{if(id===serial.current)wait(false);}
 }
 if(!allowed)return null;
 return <>
  <button type="button" className="mh-return" disabled={busy} onClick={load}>
   <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 2 3 6v6q1 7 9 10 8-3 9-10V6ZM8 12l3 3 5-6"/></svg>
   {busy?'Проверяем доступ…':'Панель администратора'}
  </button>
  {error&&<small role="status">Панель временно недоступна</small>}
  {stats&&<GameDialog title="Администрирование" variant="ad-panel" onClose={()=>{++serial.current;set(null);wait(false);}}>
   <div className="ad-content">
    <div className="ad-row"><span>На {new Date(stats.updated).toLocaleTimeString('ru-RU')}</span><button type="button" disabled={busy} onClick={load}>{busy?'Загрузка…':'Обновить'}</button></div>
    <div className="ad-cards">{(Object.keys(labels) as (keyof typeof labels)[]).map(k=><div key={k}><b>{stats[k].toLocaleString('ru-RU')}</b>{labels[k]}</div>)}</div>
    <Promo initData={initData} admin/>
    <ReleaseTools/>
   </div>
  </GameDialog>}
 </>;
}

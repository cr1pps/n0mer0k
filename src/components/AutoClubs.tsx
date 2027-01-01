import {useEffect,useRef,useState} from 'react';
import {gameApi} from '../lib/gameApi';
import {remaining,type Goal,type Progress} from '../lib/clubGoals';
import './AutoClubs.css';

type Club=Progress&{name:string;code:string;listed:boolean;leader:boolean;size:number;level:number;total:number;day:string;
 members:{name:string;self:boolean;leader:boolean;spins:number}[];goals:Goal[]};
type State={club?:Club;teams?:{name:string;code:string;members:number}[];paid?:number;coins?:number};
type Op='state'|'create'|'join'|'claim'|'leave'|'privacy';
const fmt=(n:number)=>n.toLocaleString('ru-RU');
export function AutoClubs({initData,back,play,onBalance}:{initData:string;back:()=>void;play:()=>void;onBalance:(n:number)=>void}){
 const [data,setData]=useState<State|null>(null),[busy,setBusy]=useState(false);
 const [error,setError]=useState(''),[notice,setNotice]=useState('');
 const [tab,select]=useState<'search'|'join'|'create'>('search');
 const [query,setQuery]=useState(''),[name,setName]=useState(''),[code,setCode]=useState('');
 const [listed,setListed]=useState(false);
 const lock=useRef(false),request=useRef(0);
 const club=data?.club;
 async function run(op:Op,args:Record<string,unknown>={},silent=false){
   if(lock.current)return;
   lock.current=true;
   const token=++request.current;
   setBusy(true);if(!silent){setError('');setNotice('');}
   try{
     const next=await gameApi<State>(initData,'auto_club',{op,...args});
     if(token!==request.current)return;
     setData(next);
     if(op==='claim'&&next.coins!=null&&next.paid){
       onBalance(next.coins);setNotice('Получено +'+fmt(next.paid)+' ₽');
     }
     if(op==='join'||op==='create'||op==='leave'){select('search');setQuery('');setName('');setCode('');setListed(false);}
     if(op==='privacy')setNotice(next.club?.listed?'Клуб открыт':'Клуб закрыт. Код приглашения обновлён.');
   }catch(e){
     if(token===request.current&&!silent)setError(e instanceof Error?e.message:'Не удалось обновить клуб');
   }finally{if(token===request.current){setBusy(false);lock.current=false;}}
 }
 useEffect(()=>{
   setData(null);lock.current=false;void run('state');
   return ()=>{++request.current;lock.current=false;};
 },[initData]);
 useEffect(()=>{
   if(!club)return;
   function refresh(){if(!document.hidden)void run('state',{},true);}
   const timer=setInterval(refresh,60000);
   document.addEventListener('visibilitychange',refresh);
   return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',refresh);};
 },[club?.code,initData]);
 function join(tag:string,label:string){
   if(window.confirm('Вступить в клуб «'+label+'»? Участники увидят твоё имя и вклад.'))void run('join',{code:tag});
 }
 return <section className="ac-page" aria-label="Автоклубы">
   <header className="journey-head"><button type="button" aria-label="Назад" onClick={back}>‹</button>
     <h2>Автоклубы</h2><button type="button" aria-label="Обновить" disabled={busy} onClick={()=>void run('state',{query})}>↻</button></header>
   {error&&<div role="alert">{error} <button disabled={busy} onClick={()=>void run('state')}>Обновить</button></div>}
   {notice&&<div role="status">{notice}</div>}
   {!data&&!error&&<p>Загружаем клубы…</p>}
   {data&&!club&&<>
     <div className="ac-cover"><small>N0MEROK　/　АВТОКЛУБЫ</small><h3>Открывай номера вместе</h3>
       <p>Собери команду до 20 игроков. Выполняйте задания и получайте до 85 000 ₽ в день каждый.</p></div>
     <nav>{([['search','Найти'],['join','По коду'],['create','Создать']] as const).map(([key,label])=>
      <button type="button" key={key} disabled={busy} aria-pressed={tab===key} onClick={()=>{select(key);setError('');setNotice('');}}>{label}</button>)}</nav>
     {tab==='search'?<>
       <form onSubmit={e=>{e.preventDefault();void run('state',{query});}}>
        <input type="search" placeholder="Название клуба" aria-label="Название для поиска" maxLength={24} value={query} onChange={e=>setQuery(e.target.value)}/>
        <button disabled={busy}>Найти</button>
       </form>
       {data.teams?.map(t=><article className="ac-line" key={t.code}><div><b>{t.name}</b><small>Участники · {t.members}/20</small></div>
         <button disabled={busy} onClick={()=>join(t.code,t.name)}>Вступить</button></article>)}
       {!data.teams?.length&&<p>Открытых клубов не найдено. Создай свой или введи код приглашения.</p>}
     </>:tab==='join'?<form onSubmit={e=>{e.preventDefault();join(code,code);}}>
       <input value={code} placeholder="Код клуба" aria-label="Код клуба" autoComplete="off" maxLength={12} onChange={e=>setCode(e.target.value.trim().toUpperCase())}/>
       <button className="ac-gold" disabled={busy||!/^[0-9A-F]{10}$/.test(code)}>Вступить</button>
     </form>:<form className="ac-create" onSubmit={e=>{e.preventDefault();void run('create',{name,listed});}}>
       <input required placeholder="Название клуба" aria-label="Название нового клуба" maxLength={24} minLength={3} value={name} onChange={e=>setName(e.target.value)}/>
       <small>3–24 символа. Буквы, цифры, пробелы, дефис и подчёркивание.</small>
       <label><input type="checkbox" checked={listed} onChange={e=>setListed(e.target.checked)}/>Открыть вступление через поиск</label>
       <small>В закрытый клуб вступают по коду. Участники видят имена и вклад друг друга.</small>
       <button className="ac-gold" disabled={busy||name.trim().length<3}>Создать бесплатно</button>
     </form>}
   </>}
   {club&&<>
     <div className="ac-cover">
       <small>{club.listed?'ОТКРЫТЫЙ':'ПО КОДУ'}　/　{club.size} ИЗ 20</small><h3>{club.name}</h3>
       <div className="ac-line"><b>Уровень {club.level}</b><small>{fmt(club.total%500)} / 500 открытий</small></div>
       <progress max={500} value={club.total%500} aria-label="Прогресс уровня клуба"/>
       <div className="ac-line"><code>{club.code}</code><button onClick={async()=>{
        try{await navigator.clipboard.writeText(club.code);setNotice('Код скопирован');}catch{setNotice('Код для приглашения · '+club.code);}
       }}>Копировать код</button></div>
     </div>
     <div className="ac-counts">{([['Клуб сегодня',club.today],['Твой вклад',club.mine],['Участвовали',club.active]] as const).map(([label,n])=>
       <div key={label}><b>{fmt(n)}</b><small>{label}</small></div>)}</div>
     <div className="ac-line"><b>Задания дня</b><small>До 00:00 МСК</small></div>
     {club.goals.map(g=>{
       const todo=remaining(g,club);
       return <article key={g.tier}>
         <div className="ac-line"><strong>{fmt(Math.min(g.target,club.today))} / {g.target} открытий</strong><b>+{fmt(g.prize)} ₽</b></div>
         <progress max={g.target} value={Math.min(g.target,club.today)} aria-label={'Задание '+g.tier}/>
         <small>Твой минимум · {g.personal}　Участников · {g.tier}</small>
         {g.claimed?<strong>✓ Получено</strong>:todo.length?<small>{todo.join(' · ')}</small>:
          <button className="ac-gold" disabled={busy} onClick={()=>void run('claim',{code:club.code,tier:g.tier,day:club.day})}>Забрать {fmt(g.prize)} ₽</button>}
       </article>;
     })}
     <button className="ac-gold" type="button" disabled={busy} onClick={play}>Открывать номера</button>
     <details><summary>Как считается прогресс</summary><p>Каждое открытие после вступления даёт одно очко клубу. Каждые 500 очков повышают уровень. Для участия в задании достаточно одного открытия, для выплаты нужен указанный личный минимум.</p>
     <p>После выхода заработанные очки остаются клубу. Каждую награду можно получить один раз за день, даже при смене клуба.</p></details>
     <article><b>Участники · {club.size}/20</b>
       {club.members.map((m,i)=><div key={i} className="ac-line ac-member"><span>{m.name}{m.self?' · ты':''}{m.leader?' · глава':''}</span><b>{fmt(m.spins)}</b></div>)}
     </article>
     {club.leader&&<button disabled={busy} onClick={()=>{
       if(window.confirm(club.listed?'Закрыть клуб для поиска и заменить код приглашения?':'Разрешить всем вступать в клуб через поиск?'))void run('privacy',{code:club.code});
     }}>{club.listed?'Закрыть клуб для поиска':'Открыть клуб для поиска'}</button>}
     <button className="ac-leave" disabled={busy} onClick={()=>{
       if(window.confirm('Выйти из клуба «'+club.name+'»? '+(club.size===1?'Клуб будет расформирован.':club.leader?'Главой станет следующий по стажу участник.':'Твои очки останутся клубу.')))void run('leave',{code:club.code});
     }}>Выйти из клуба</button>
   </>}
 </section>;
}

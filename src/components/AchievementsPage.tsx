import { useEffect,useState } from 'react';
import { gameApi } from '../lib/gameApi';
import { levelProgress,rankName } from '../lib/levelProgress';
import './AchievementsPage.css';
type Item={id:string;category:string;title:string;description:string;target:number;progress:number;reward:number;icon:string;unlocked:boolean};
type Player={coins:number;xp:number;level:number;achievements:Record<string,boolean>};
type Snapshot={items:Item[];reward:number;player:Player};
const money=(n:number)=>Number(n).toLocaleString('ru-RU');
export function AchievementsPage({initData,xp,level,onPlayer}:{initData:string;xp:number;level:number;onPlayer:(player:Player)=>void}){
 const [snapshot,setSnapshot]=useState<Snapshot|null>(null);
 const [category,setCategory]=useState('Все');
 const [filter,setFilter]=useState('all');
 const [retry,setRetry]=useState(0);
 const [error,setError]=useState('');
 useEffect(()=>{
  let active=true;setError('');
  gameApi<Snapshot>(initData,'achievements').then(data=>{if(active){setSnapshot(data);onPlayer(data.player);}}).catch(e=>{if(active)setError(e instanceof Error?e.message:'Ошибка загрузки');});
  return()=>{active=false;};
 },[initData,retry,onPlayer]);
 const p=levelProgress(xp,level);
 const items=snapshot?.items??[];
 const done=items.filter(i=>i.unlocked).length;
 const cats=['Все',...new Set(items.map(i=>i.category))];
 const shown=items.filter(i=>(category==='Все'||i.category===category)&&(filter==='all'||(filter==='done'?i.unlocked:!i.unlocked)));
 return <section className="ap-page">
  <header className="ap-header"><span>КАРЬЕРА N0MER0K</span><h2>Достижения</h2><p>Развивай коллекцию, открывай новые ранги и получай награды.</p></header>
  <div className="ap-level"><div className="ap-level-top"><div className="ap-level-medal">★<b>{level}</b></div><div><small>ТВОЙ РАНГ</small><h3>{rankName(level)}</h3><span>Уровень {level} → {level+1}</span></div></div>
   <div className="ap-progress-label"><span>Опыт до следующего уровня</span><b>{money(p.current)} / {money(p.needed)} XP</b></div>
   <div className="ap-track" role="progressbar" aria-label="Прогресс уровня" aria-valuenow={p.percent} aria-valuemin={0} aria-valuemax={100}><i style={{width:p.percent+'%'}}/></div>
   <div className="ap-level-foot"><span>Осталось {money(p.left)} XP</span><b>+8 000 ₽ за уровень</b></div><small>Всего: {money(xp)} XP</small>
  </div>
  <div className="ap-summary"><div><small>Выполнено</small><b>{done} / {items.length||'—'}</b></div><div><small>Текущая стоимость выполненных целей</small><b>{money(items.filter(i=>i.unlocked).reduce((s,i)=>s+i.reward,0))} ₽</b></div></div>
  {Boolean(snapshot?.reward)&&<div className="ap-notice">Получены новые награды: +{money(snapshot?.reward??0)} ₽</div>}
  {error&&<div className="ap-notice">{error}<button type="button" onClick={()=>setRetry(x=>x+1)}>Повторить</button></div>}
  {!snapshot&&!error&&<p role="status">Загружаем достижения…</p>}
  {snapshot&&<><nav className="ap-tabs" aria-label="Категории">{cats.map(c=><button type="button" key={c} aria-pressed={category===c} onClick={()=>setCategory(c)}>{c}</button>)}</nav>
  <nav className="ap-tabs ap-filter" aria-label="Статус">{[['all','Все'],['todo','В процессе'],['done','Выполнено']].map(([id,label])=><button type="button" key={id} aria-pressed={filter===id} onClick={()=>setFilter(id)}>{label}</button>)}</nav>
  <div className="ap-items">{shown.map(i=><article key={i.id} className={'ap-item'+(i.unlocked?' ap-unlocked':'')}><div className="ap-icon">{i.icon}</div><div className="ap-item-copy"><div className="ap-item-title"><b>{i.title}</b><span>{i.unlocked?'✓':'🔒'}</span></div><small>{i.description}</small><div className="ap-track"><i style={{width:Math.min(100,i.progress/i.target*100)+'%'}}/></div><div className="ap-item-foot"><span>{money(i.progress)} / {money(i.target)}</span><b>{i.unlocked?'Получено · ': '+'}{money(i.reward)} ₽</b></div></div></article>)}</div>{!shown.length&&<p>В этом разделе пока нет достижений.</p>}</>}
  <p className="ap-footer">Награды начисляются автоматически один раз. Прогресс хранится на сервере.</p>
 </section>;
}

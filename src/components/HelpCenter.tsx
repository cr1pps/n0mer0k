import {useState} from 'react';
import {GameDialog} from './GameDialog';
import {guide,privacy,terms,revision,type Topic} from './helpContent';
import './DailyMission.css';
import './MoreMenu.css';
import './HelpCenter.css';

const titles={help:'Помощь',legal:'Документы',privacy:'Политика конфиденциальности',terms:'Пользовательское соглашение'};
type Page=keyof typeof titles;
const normalize=(s:string)=>s.toLowerCase().replace(/ё/g,'е').trim();
function Topics({items,search=false}:{items:Topic[];search?:boolean}){
 const [query,change]=useState('');
 const q=normalize(query);
 const results=items.filter(t=>!q||normalize([t.title,...t.blocks.flatMap(b=>[b.heading,b.text,...b.items??[]])].join(' ')).includes(q));
 return <div className="hc-guide">
  {search&&<input className="hc-search" type="search" aria-label="Поиск по помощи" placeholder="Поиск по помощи" maxLength={70} value={query} onChange={e=>change(e.target.value)}/>}
  {results.length===0&&<p role="status">Ничего не найдено. Попробуй другое слово.</p>}
  {results.map(t=><details className="hc-topic" key={t.title+String(!!q)} open={!!q&&results.length===1?true:undefined}>
   <summary><span className="hc-topic-icon" aria-hidden="true">{t.icon}</span><b>{t.title}</b><span className="hc-chevron" aria-hidden="true">⌄</span></summary>
   <div className="hc-topic-body">
    {t.blocks.map((b,i)=>{
     const List=b.ordered?'ol':'ul';
     return <div key={i} className={'hc-block'+(b.tone?' hc-'+b.tone:'')}>
      {b.heading&&<h3>{b.heading}</h3>}{b.text&&<p>{b.text}</p>}
      {b.items&&<List>{b.items.map(v=><li key={v}>{v}</li>)}</List>}
     </div>;
    })}
    {t.support&&<>
     <a className="hc-channel" href="https://t.me/n0mer0k2027_bot" target="_blank" rel="noreferrer">Открыть бота для /paysupport ↗</a>
     <a className="hc-channel" href="https://t.me/n0mer0k2027" target="_blank" rel="noreferrer">Новости N0MEROK ↗</a>
    </>}
   </div>
  </details>)}
 </div>;
}
export function HelpCenter(){
 const [mode,setMode]=useState<Page|null>(null);
 return <div className="hc-tools mh-compact-help"><button type="button" className="mh-tile mh-compact-tile mh-tone-cyan" onClick={()=>setMode('help')}><span className="mh-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4.5 2.6C12 12.5 12 13 12 14m0 3h.01"/></svg></span><span className="mh-compact-copy"><b>Помощь</b><small>Как играть</small></span></button><button type="button" className="mh-tile mh-compact-tile mh-tone-neutral" onClick={()=>setMode('legal')}><span className="mh-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6"/></svg></span><span className="mh-compact-copy"><b>Документы</b><small>Политика и правила</small></span></button>
  {mode&&<GameDialog key={mode} title={titles[mode]} variant="hc-reader" onClose={()=>setMode(null)}>
   {mode==='help'?<Topics items={guide} search/>:<>
    <p className="hc-stamp">Проект · {revision}</p>
    {mode==='legal'?<>
     <button type="button" className="hc-link" onClick={()=>setMode('privacy')}>Политика конфиденциальности ›</button>
     <button type="button" className="hc-link" onClick={()=>setMode('terms')}>Пользовательское соглашение ›</button>
     <p className="hc-note">Оба документа ожидают утверждения владельцем проекта.</p>
    </>:<>
     <button type="button" className="hc-link" onClick={()=>setMode('legal')}>‹ Документы</button>
     <p className="hc-note">{mode==='privacy'?'Реквизиты оператора, контакт для запросов и сроки хранения требуют подтверждения.':'Реквизиты владельца, условия возвратов и порядок рассмотрения жалоб требуют подтверждения.'}</p>
     <Topics items={mode==='privacy'?privacy:terms}/>
    </>}
   </>}
  </GameDialog>}
 </div>;
}

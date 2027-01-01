import {Promo} from './Promo';
import {lazy,Suspense,useState} from 'react';
import { levelProgress,rankName } from '../lib/levelProgress';
import { ShopProfile, type ShopState } from './StarsShop';
import './MoreMenu.css';
import { HelpCenter } from './HelpCenter';

const AdminPanel=lazy(()=>import('./AdminPanel'));
type Destination = 'clubs'|'contracts'|'album'|'casino'|'race'|'play'|'garage'|'market'|'friends'|'luck'|'event'|'settings'|'shop'|'achievements'|'upgrade'|'daily'|'season'|'prestige'|'world'|'business'|'craft';
type IconName = Destination|'arrow'|'lock'|'plate'|'wallet';
const paths: Record<IconName,string> = {
 clubs:'M12 2 3 6v6c0 5 4 8 9 10 5-2 9-5 9-10V6ZM8 13l3 3 5-6',
 casino:'M3 7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4ZM7.5 7.5h1m7 0h1M12 12h.1m-4.6 4.5h1m7 0h1',
 race:'M5 21V4m0 1c5-5 9 4 15-1v10c-6 5-10-4-15 1m5-11v10m5-8v10M5 10c5-5 9 4 15-1',
 craft:'M4 20v-3L15 6l3 3L7 20H4ZM13 4l2-2 7 7-2 2M4 6l4 4M3 3l2 2',
 business:'M3 9h18v12H3zM8 9V5h8v4M3 14h18M10 12h4v4h-4z',
 world:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15',
 play:'M5 4l15 8-15 8V4Z',
 garage:'M3 21V9l9-6 9 6v12M7 21V11h10v10M7 15h10M7 18h10',
 market:'M3 9h18l-2-5H5L3 9Zm0 0v3a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0V9M5 15v6h14v-6M10 21v-6h4v6',
 friends:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm13 10v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
 luck:'M12 12c-2-5-7-7-9-3-2 4 3 7 9 3Zm0 0c-5 2-7 7-3 9 4 2 7-3 3-9Zm0 0c2 5 7 7 9 3 2-4-3-7-9-3Zm0 0c5-2 7-7 3-9-4-2-7 3-3 9Z',
 event:'M3 8h18v5H3zM5 13v8h14v-8M12 8v13M12 8C5 8 5 1 9 3c2 1 3 5 3 5Zm0 0c7 0 7-7 3-5-2 1-3 5-3 5Z',
 settings:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm-1.6-5h3.2l.6 2.5 2 .9 2.2-1.3 2.3 2.3-1.3 2.2.9 2 2.5.6v3.2l-2.5.6-.9 2 1.3 2.2-2.3 2.3-2.2-1.3-2 .9-.6 2.5h-3.2l-.6-2.5-2-.9-2.2 1.3-2.3-2.3 1.3-2.2-.9-2-2.5-.6v-3.2l2.5-.6.9-2-1.3-2.2 2.3-2.3 2.2 1.3 2-.9Z',
 shop:'M5 8h14l2 13H3L5 8ZM9 8V6a3 3 0 0 1 6 0v2m-3 3 1 2.2 2.4.3-1.7 1.7.4 2.4-2.1-1.1-2.1 1.1.4-2.4-1.7-1.7 2.4-.3L12 11Z',
 season:'M3 5h18v14H3zM7 3v4m10-4v4M3 9h18M8 14l3 3 5-6',
 prestige:'M3 5l9 8 9-8-4 12-5 4-5-4Z',
 daily:'M8 3v4m8-4v4M3 9h18M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm4 10 2 2 4-4',
 upgrade:'M3 17h5l4-5 4 2 5-9m-6 0h6v6M4 21h16',
 contracts:'M6 3h12v18H6zM9 8h6M9 12h6M9 16l2 2 4-4',
 album:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14M5 9h4m6 0h4',
 achievements:'M7 3h10v6a5 5 0 0 1-10 0V3ZM7 5H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4m-5 3v5m-4 2h8',
 arrow:'m9 6 6 6-6 6',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
 plate:'M3 6h18v12H3zM16 6v12M6 10h7m-7 4h7m5-4h1',
 wallet:'M3 6h16v15H3zM3 6l12-3 4 3m-2 6h4v5h-4a2.5 2.5 0 0 1 0-5Z'
};
function MenuIcon({name}:{name:IconName}) {
 return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>;
}
const links: {id:Destination;title:string;description:string;tone:string}[] = [
 {id:'clubs',title:'Автоклубы',description:'Команда и награды',tone:'gold'},
 {id:'friends',title:'Друзья',description:'Запросы и обмены',tone:'neutral'},
 {id:'settings',title:'Настройки',description:'Звук и управление',tone:'neutral'},
 {id:'craft',title:'Мастерская',description:'Пробный крафт',tone:'purple'},
 {id:'business',title:'Бизнесы',description:'Симулятор развития',tone:'gold'},
 {id:'world',title:'Игровой мир',description:'Региональные коды',tone:'gold'},
 {id:'race',title:'Гонка',description:'Онлайн · 1 на 1',tone:'gold'},
 {id:'casino',title:'Казино',description:'Рулетка, кости, слоты',tone:'purple'},
 {id:'shop',title:'Магазин',description:'Telegram Stars',tone:'gold'},
 {id:'upgrade',title:'Апгрейдер',description:'Номера и машины',tone:'purple'},
 {id:'daily',title:'Задания дня',description:'Ежедневные награды',tone:'green'},
 {id:'season',title:'Сезон и пасс',description:'Награды сезона',tone:'cyan'},
 {id:'prestige',title:'Возрождение',description:'Постоянные бонусы',tone:'purple'},
 {id:'achievements',title:'Достижения',description:'Цели и награды',tone:'gold'},
 {id:'luck',title:'Удача',description:'Бонусы за открытия',tone:'green'},
 {id:'contracts',title:'Контракты',description:'Обмен 5 в 1',tone:'gold'},
 {id:'album',title:'Альбом',description:'Коллекция спецсерий',tone:'gold'},
 {id:'garage',title:'Гараж',description:'Номера и авто',tone:'blue'},
 {id:'market',title:'Рынок',description:'Торговля и аукцион',tone:'cyan'},
 {id:'event',title:'События',description:'Подарки и акции',tone:'purple'},


];
export function MoreMenu({onProfile,initData,onReward,adminSession,state,level,xp,balance,plateCount,onNavigate}:{onProfile:()=>void;initData:string;onReward:(coins:number,tickets:number)=>void;adminSession:string;state:ShopState|null;level:number;xp:number;balance:number;plateCount:number;onNavigate:(destination:Destination)=>void}){
 const [query,setQuery]=useState('');
 const needle=query.trim().toLowerCase().replace(/ё/g,'е');
 const showHelp=!needle||"помощь справка правила игры документы условия конфиденциальность политика конфиденциальности пользовательское соглашение правила сезона поддержка paysupport возврат как играть".includes(needle);
 const filtered=links.filter(link=>(link.title+' '+link.description).toLowerCase().replace(/ё/g,'е').includes(needle));
 const progress=levelProgress(xp,level);
 const money=new Intl.NumberFormat('ru-RU').format(balance);
 return <section className="more-hub" aria-label="Ещё">
  <header className="mh-heading">
   <h2>Ещё</h2>
   <button className="hub-options" type="button" onClick={()=>onNavigate('settings')}><MenuIcon name="settings"/>Настройки</button>
  </header>
  {adminSession&&<Suspense fallback={null}><AdminPanel key={adminSession} initData={adminSession}/></Suspense>}
  {(!needle||"промокоды тикток tiktok бонус".includes(needle))&&<Promo initData={initData} onReward={onReward}/>}
  <button type="button" className="hub-options" onClick={onProfile}>Мой профиль · Витрина и титулы ›</button>
  <div className="mh-player">
   {state?<ShopProfile state={state}/>:<div className="mh-fallback-profile"><span className="mh-avatar">N</span><div><b>Игрок N0MEROK</b><small>Коллекционер номеров</small></div></div>}
   <div className="mh-progress-head"><b>Ур. {level} · {rankName(level)}</b><span>{progress.current} / {progress.needed} XP</span></div>
   <div className="mh-progress" role="progressbar" aria-label="Опыт до следующего уровня" aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100}><i style={{width:progress.percent+'%'}}/></div>
   <div className="mh-stats"><div><MenuIcon name="wallet"/><span>Баланс<b>{money} ₽</b></span></div><div><MenuIcon name="plate"/><span>Номеров<b>{plateCount.toLocaleString('ru-RU')}</b></span></div></div>
  </div>
  <label className="hub-search"><input type="search" aria-label="Поиск по разделам" placeholder="Найти раздел" maxLength={70} value={query} onChange={e=>setQuery(e.target.value)}/></label>
  {!showHelp && !filtered.length && <p className="hub-empty">Ничего не найдено</p>}
  {([
    {title:'Игровые режимы',ids:['race','casino','upgrade','world','business','craft']},
    {title:'Прогресс и события',ids:['daily','season','event','achievements','luck','prestige']},
    {title:'Коллекция и торговля',ids:['clubs','contracts','album','garage','market','shop']},
    {title:'Другие разделы',ids:needle?['friends','settings']:[]}

   ] as {title:string;ids:Destination[]}[]).filter(group=>filtered.some(link=>group.ids.includes(link.id))).map(group=><section className="mh-section" key={group.title}><h3>{group.title}</h3><div className="mh-grid mh-menu-grid">
   {filtered.filter(link=>group.ids.includes(link.id)).map(link=><button type="button" className={'mh-tile mh-compact-tile mh-tone-'+link.tone} key={link.id} onClick={()=>onNavigate(link.id)}><span className="mh-icon"><MenuIcon name={link.id}/></span><span className="mh-compact-copy"><b>{link.title}</b><small>{link.description}</small></span></button>)}
  </div></section>)}
  {showHelp && <section className="mh-section"><h3>{needle?'Помощь':'Общение и помощь'}</h3><div className="mh-grid mh-menu-grid">
   {!needle&&<button type="button" className="mh-tile mh-compact-tile" onClick={()=>onNavigate('friends')}><span className="mh-icon"><MenuIcon name="friends"/></span><span className="mh-compact-copy"><b>Друзья</b><small>Запросы и обмены</small></span></button>}
   <HelpCenter/></div></section>}
  <button type="button" className="mh-return" onClick={()=>onNavigate('play')}><MenuIcon name="play"/>Вернуться в игру</button>
 </section>;
}

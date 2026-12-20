import { levelProgress,rankName } from '../lib/levelProgress';
import { ShopProfile, type ShopState } from './StarsShop';
import './MoreMenu.css';
import { HelpCenter } from './HelpCenter';

type Destination = 'play'|'garage'|'market'|'friends'|'luck'|'event'|'settings'|'shop'|'achievements'|'upgrade'|'daily'|'season'|'prestige';
type IconName = Destination|'arrow'|'lock'|'plate'|'wallet';
const paths: Record<IconName,string> = {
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
 {id:'achievements',title:'Достижения',description:'Цели и награды',tone:'gold'},
 {id:'luck',title:'Удача и прогресс',description:'Бонусы за открытия',tone:'green'},
 {id:'garage',title:'Гараж',description:'Номера, машины и сейф',tone:'blue'},
 {id:'market',title:'Рынок',description:'Покупка и продажа',tone:'cyan'},
 {id:'event',title:'События',description:'Сезонные задания',tone:'purple'},
 {id:'friends',title:'Друзья',description:'Приглашения',tone:'blue'},
 {id:'settings',title:'Настройки',description:'Звук, анимации и управление',tone:'neutral'}
];
export function MoreMenu({state,level,xp,balance,plateCount,onNavigate}:{state:ShopState|null;level:number;xp:number;balance:number;plateCount:number;onNavigate:(destination:Destination)=>void}){
 const progress=levelProgress(xp,level);
 const money=new Intl.NumberFormat('ru-RU').format(balance);
 return <section className="more-hub" aria-label="Ещё">
  <header className="mh-heading"><div><span className="mh-kicker">N0MER0K / ЛИЧНЫЙ КАБИНЕТ</span><h2>Ещё</h2></div><span className="mh-mark" aria-hidden="true"><i/><i/><i/></span></header>
  <div className="mh-player">
   {state?<ShopProfile state={state}/>:<div className="mh-fallback-profile"><span className="mh-avatar">N</span><div><b>Игрок N0MER0K</b><small>Коллекционер номеров</small></div></div>}
   <div className="mh-progress-head"><b>Ур. {level} · {rankName(level)}</b><span>{progress.current} / {progress.needed} XP</span></div>
   <div className="mh-progress" role="progressbar" aria-label="Опыт до следующего уровня" aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100}><i style={{width:progress.percent+'%'}}/></div>
   <div className="mh-stats"><div><MenuIcon name="wallet"/><span>Баланс<b>{money} ₽</b></span></div><div><MenuIcon name="plate"/><span>Номеров<b>{plateCount.toLocaleString('ru-RU')}</b></span></div></div>
  </div>
  <button type="button" className="mh-shop" onClick={()=>onNavigate('shop')}><span className="mh-shop-art"><MenuIcon name="shop"/></span><span className="mh-shop-copy"><small>TELEGRAM STARS</small><b>Магазин</b><span>Украшения и улучшения</span></span><span className="mh-arrow"><MenuIcon name="arrow"/></span></button>
  <button type="button" className="mh-link mh-tone-purple" onClick={()=>onNavigate('upgrade')}><span className="mh-icon"><MenuIcon name="upgrade"/></span><span className="mh-link-copy"><b>Апгрейд номеров</b><small>7% · 40% · 70% — улучшение стоимости</small></span><span className="mh-arrow"><MenuIcon name="arrow"/></span></button>
  <button type="button" className="mh-link mh-tone-green" onClick={()=>onNavigate('daily')}><span className="mh-icon"><MenuIcon name="daily"/></span><span className="mh-link-copy"><b>Ежедневные задания</b><small>Новая цель и награда каждый день</small></span><span className="mh-arrow"><MenuIcon name="arrow"/></span></button>
  <button type="button" className="mh-link mh-tone-cyan" onClick={()=>onNavigate('season')}><span className="mh-icon"><MenuIcon name="season"/></span><span className="mh-link-copy"><b>Сезон · Батл-пасс</b><small>12 дней · награды и зал славы</small></span><span className="mh-arrow"><MenuIcon name="arrow"/></span></button>
  <button type="button" className="mh-link mh-tone-purple" onClick={()=>onNavigate('prestige')}><span className="mh-icon"><MenuIcon name="prestige"/></span><span className="mh-link-copy"><b>🦅 Возрождение</b><small>Постоянные бонусы за высокий уровень</small></span><span className="mh-arrow"><MenuIcon name="arrow"/></span></button>
  <div className="mh-group-label">ИГРА</div>
  <div className="mh-grid">
   {links.slice(0,4).map(link=><button type="button" className={'mh-tile mh-tone-'+link.tone} key={link.id} onClick={()=>onNavigate(link.id)}><span className="mh-tile-top"><span className="mh-icon"><MenuIcon name={link.id}/></span><span className="mh-arrow"><MenuIcon name="arrow"/></span></span><b>{link.title}</b><small>{link.description}</small></button>)}
  </div>
  <div className="mh-group-label">СООБЩЕСТВО И НАСТРОЙКИ</div>
  <div className="mh-list">{links.slice(4).map(link=><button type="button" className={'mh-link mh-tone-'+link.tone} key={link.id} onClick={()=>onNavigate(link.id)}><span className="mh-icon"><MenuIcon name={link.id}/></span><span className="mh-link-copy"><b>{link.title}</b><small>{link.description}</small></span><span className="mh-arrow"><MenuIcon name="arrow"/></span></button>)}</div>
  <HelpCenter/>
  <button type="button" className="mh-return" onClick={()=>onNavigate('play')}><MenuIcon name="play"/>Вернуться в игру</button>
 </section>;
}

import { useEffect,useRef,useState } from 'react';
import { gameApi } from '../lib/gameApi';
import './BestPlateLeaderboard.css';
type Entry={place:number;username:string;plate:string;rarity:string;reward:number;plate_kind:string;mine:boolean};
type Board={items:Entry[];my_place:number|null};
const rarityColors:Record<string,string>={common:'#aeb5bc',uncommon:'#61cc89',rare:'#66aaff',superrare:'#62c8df',epic:'#ba8bff',legendary:'#efb15b',mythic:'#ff777e'};
function splitPlate(value:string,kind:string){
 const parts=value.trim().split(/\s+/),last=parts[parts.length-1];
 return kind!=='scooter'&&kind!=='courier'&&parts.length>1&&/^\d{2,3}$/.test(last)?{body:parts.slice(0,-1).join(' '),region:last}:{body:value,region:''};
}
export function BestPlateLeaderboard({initData,revision}:{initData:string;revision:unknown}){
 const [board,setBoard]=useState<Board|null>(null);
 const [failed,setFailed]=useState(false);
 const [active,setActive]=useState(0);
 const [refresh,setRefresh]=useState(0);
 const scroller=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  let alive=true,seq=0;
  async function load(){
   const token=++seq;
   try{const b=await gameApi<Board>(initData,'best_plate_leaderboard');if(alive&&token===seq){setBoard(b);setFailed(false);setActive(i=>Math.max(0,Math.min(i,b.items.length-1)));}}
   catch{if(alive&&token===seq)setFailed(true);}
  }
  void load();
  const interval=window.setInterval(()=>{if(document.visibilityState==='visible')void load();},60000);
  const wake=()=>{if(document.visibilityState==='visible')void load();};
  document.addEventListener('visibilitychange',wake);
  return()=>{alive=false;window.clearInterval(interval);document.removeEventListener('visibilitychange',wake);};
 },[initData,revision,refresh]);
 const items=board?.items??[];
 const go=(index:number)=>{const el=scroller.current;if(!el)return;const next=Math.max(0,Math.min(index,items.length-1));el.scrollTo({left:el.clientWidth*next,behavior:'smooth'});setActive(next);};
 return <section className="bl-widget" aria-label="Лучшие номера игроков">
  <header className="bl-head"><div className="bl-heading"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 3h10v6a5 5 0 0 1-10 0V3ZM7 5H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4m-5 3v5m-4 2h8"/></svg><b>Лучшие номера</b></div><div className="bl-nav"><span>{items.length?active+1+'/'+items.length:'ТОП 10'}</span><button type="button" onClick={()=>go(active-1)} disabled={active===0} aria-label="Предыдущий лидер">‹</button><button type="button" onClick={()=>go(active+1)} disabled={active>=items.length-1} aria-label="Следующий лидер">›</button></div></header>
  {items.length>0?<div className="bl-scroll" ref={scroller} onScroll={e=>{const el=e.currentTarget;if(el.clientWidth)setActive(Math.max(0,Math.min(items.length-1,Math.round(el.scrollLeft/el.clientWidth))));}}>
   {items.map(item=>{const plate=splitPlate(item.plate,item.plate_kind);return <article className="bl-slide" key={item.place+'-'+item.plate} aria-label={'Место '+item.place}><div className="bl-rank" data-first={item.place===1?'yes':undefined}>#{item.place}</div><div className="bl-info"><div className="bl-player"><b>{item.username}</b>{item.mine&&<span>Вы</span>}</div><div className="bl-plate" style={{borderColor:rarityColors[item.rarity]??'#9da3ab'}} aria-label={item.plate}><span>{plate.body}</span>{plate.region&&<div className="bl-region"><b>{plate.region}</b><small>RUS <i/></small></div>}</div></div><strong className="bl-value" style={{color:rarityColors[item.rarity]??'#f1d08b'}}>{Number(item.reward).toLocaleString('ru-RU')} ₽</strong></article>;})}
  </div>:<div className="bl-empty">{failed?'Не удалось загрузить рейтинг':board?'В рейтинге пока нет номеров':'Загрузка рейтинга…'}</div>}
  {failed?<button type="button" className="bl-retry" onClick={()=>setRefresh(i=>i+1)}>Обновить</button>:<footer className="bl-foot"><span>{board?.my_place?'Твоё место: #'+board.my_place:'По стоимости номера в гараже'}</span>{items.length>1&&<div className="bl-dots">{items.map((_,i)=><i key={i} data-active={active===i?'yes':undefined}/>)}</div>}</footer>}
 </section>;
}

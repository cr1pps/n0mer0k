import { useEffect,useState } from 'react';
import { gameApi } from '../lib/gameApi';
import './BestPlateLeaderboard.css';
import { LicensePlate } from './LicensePlate';
import './SocialRefresh.css';
type Entry={place:number;username:string;plate:string;rarity:string;reward:number;beauty?:number;mine:boolean};
type Board={items:Entry[];my_place:number|null};
export function BestPlateLeaderboard({initData}:{initData:string}){
 const [mode,setMode]=useState<'best'|'beauty'|null>(null);
 const [data,setData]=useState<Board|null>(null);
 const [error,setError]=useState('');
 const [retry,setRetry]=useState(0);
 useEffect(()=>{if(!mode)return;let alive=true;setData(null);setError('');gameApi<Board>(initData,mode==='best'?'best_plate_leaderboard':'daily_beauty_leaderboard').then(b=>{if(alive)setData(b)}).catch(e=>{if(alive)setError(e instanceof Error?e.message:'Ошибка загрузки')});return()=>{alive=false};},[mode,initData,retry]);
 return <section className="bl-buttons"><button type="button" onClick={()=>setMode('best')}>🏆 Таблица лидеров</button><button type="button" onClick={()=>setMode('beauty')}>✨ Красивый номер дня</button>
 {mode&&<div className="dm-backdrop" onClick={()=>setMode(null)}><section className="dm-window bl-dialog" role="dialog" aria-modal="true" aria-label="Таблица лидеров" onClick={e=>e.stopPropagation()}><button type="button" className="dm-close" onClick={()=>setMode(null)} aria-label="Закрыть">×</button><h2>{mode==='best'?'Таблица лидеров':'Самый красивый номер дня'}</h2><p>{mode==='best'?'Оценка на момент выпадения, без апгрейдов.':'Рейтинг по сочетанию букв и цифр за текущий день (UTC), без голосования.'}</p>{data?<><div className="bl-table">{data.items.map(e=><article key={e.place} className={e.mine?'bl-me':''}><b>#{e.place}</b><div><strong>{e.username}{e.mine?' · Вы':''}</strong><LicensePlate plate={e.plate}/></div><div><strong>{Number(e.reward).toLocaleString('ru-RU')} ₽</strong>{mode==='beauty'&&<small>Комбинация ×{Number(e.beauty??1).toLocaleString('ru-RU')}</small>}</div></article>)}{!data.items.length&&<p>Пока нет участников</p>}</div><small>{data.my_place?'Ваше место: #'+data.my_place:'У вас пока нет номера в рейтинге'}</small></>:<p>{error||'Загрузка…'}</p>}<button type="button" className="dm-action" onClick={()=>setRetry(v=>v+1)}>Обновить</button></section></div>}
 </section>;
}

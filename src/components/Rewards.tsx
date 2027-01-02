import {useState} from 'react';
import type {LuckProgress} from '../lib/gameApi';
import './Rewards.css';

export type NewYearDailyStatus = {
  current_day: string;
  day_index: number;
  event_active: boolean;
  streak: number;
  mini_event_streak: number;
  claimed_today: boolean;
  claimed_days: string[];
  streak_reward_claimed: boolean;
  twelve_day_reward_claimed: boolean;
  claimed_day_count: number;
  thirty_one_day_reward_claimed: boolean;
};

export const NEW_YEAR_ADVENT_DAYS = Array.from({ length: 31 }, (_, index) => {
  const date = new Date(Date.UTC(2026, 11, 18 + index)).toISOString().slice(0, 10);
  return {
    date,
    label: String(index + 1),
    dateLabel: new Date(`${date}T00:00:00Z`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', timeZone: 'UTC' }),
    icon: ['❄️','🎁','🧤','🕯️','⭐','🛷','🔔'][index % 7],
    task: 'Зайди в игру и открой подарок',
  };
});

const NEW_YEAR_TWELVE_DAYS = [
  { date: '2027-01-01', title: 'Первый рассвет', task: 'Зайди в игру и забери подарок', icon: '🌅' },
  { date: '2027-01-02', title: 'Снежный след', task: 'Зайди в игру и забери подарок', icon: '🐾' },
  { date: '2027-01-03', title: 'Морозный гараж', icon:'❄️', task: 'Зайди в игру и забери подарок' },
  { date: '2027-01-04', title: 'Звёздная ночь', task: 'Зайди в игру и забери подарок', icon: '🌟' },
  { date: '2027-01-05', title: 'Снежный вихрь', task: 'Зайди в игру и забери подарок', icon: '🌨️' },
  { date: '2027-01-06', title: 'Праздничный маршрут', task: 'Зайди в игру и забери подарок', icon: '🛷' },
  { date: '2027-01-07', title: 'Рождественское чудо', task: 'Зайди в игру и забери подарок', icon: '🕊️' },
  { date: '2027-01-08', title: 'Ледяной блеск', task: 'Зайди в игру и забери подарок', icon: '💎' },
  { date: '2027-01-09', title: 'Северное сияние', task: 'Зайди в игру и забери подарок', icon: '🌌' },
  { date: '2027-01-10', title: 'Тёплый вечер', task: 'Зайди в игру и забери подарок', icon: '🧣' },
  { date: '2027-01-11', title: 'Волшебный финал', task: 'Зайди в игру и забери подарок', icon: '✨' },
  { date: '2027-01-12', title: 'Двенадцатая ночь', task: 'Зайди в игру и забери подарок', icon: '🎆' },
];

function getNewYearDailyReward(dayIndex: number): number {
  if (dayIndex <= 14) return 5000 + dayIndex * 1000;
  if (dayIndex <= 26) return 12000 + (dayIndex - 14) * 2500;
  return 42000 + (dayIndex - 26) * 5000;
}

function Meter({value,max,label}:{value:number;max:number;label:string}){
 const n=Math.min(max,Math.max(0,value));
 return <div className="journey-track" role="progressbar" aria-label={label} aria-valuenow={n} aria-valuemin={0} aria-valuemax={max}><i style={{width:n/max*100+'%'}}/></div>;
}

export function LuckPage({progress,countdown,onBack,onPlay}:{
 progress:LuckProgress;countdown:string|null;onBack:()=>void;onPlay:()=>void
}){
 return <section className="reward-page">
  <header className="journey-head"><button type="button" aria-label="Назад" onClick={onBack}>‹</button><h2>Удача</h2><span className="mode-tag">Бесплатно</span></header>
  <div className="journey-card luck-total">
   <small>Всего открытий</small><strong>{progress.total_spins.toLocaleString('ru-RU')}</strong>
   {countdown&&<div className="journey-line"><span>Часовая удача ×5</span><b>{countdown}</b></div>}
  </div>
  {([ [100,5,progress.until_100],[500,25,progress.until_500] ] as const).map(([every,multiplier,left])=>{
    const done=progress.total_spins%every;
    return <div className="journey-card luck-step" key={every}>
     <div className="journey-line"><strong>{every===100?'Удача':'Суперудача'} ×{multiplier}</strong><span>Осталось · {left}</span></div>
     <Meter value={done} max={every} label={'Удача ×'+multiplier}/>
     <div className="journey-line"><small>Открытия</small><b>{done} / {every}</b></div>
     <p>На каждом {every}-м открытии получишь лучший номер из {multiplier} вариантов.</p>
    </div>;
  })}
  <button type="button" className="gold-action" onClick={onPlay}>К генерации номеров</button>
 </section>;
}

export function WinterPage({status,busy,claim,onBack,onGarage}:{
 status:NewYearDailyStatus|null;busy:boolean;claim:(day?:string)=>Promise<void>;onBack:()=>void;onGarage:()=>void
}){
 const [tab,setTab]=useState<'all'|'missed'|'january'>('all');
 const past=NEW_YEAR_ADVENT_DAYS.filter(day=>status&&day.date<status.current_day&&!status.claimed_days.includes(day.date));
 const days=tab==='missed'?past:tab==='january'?NEW_YEAR_ADVENT_DAYS.filter(day=>NEW_YEAR_TWELVE_DAYS.some(d=>d.date===day.date)):NEW_YEAR_ADVENT_DAYS;
 const total=status?.claimed_day_count??0;
 const active=status?.event_active;
 return <section className="reward-page winter-page">
  <header className="journey-head"><button type="button" aria-label="Назад" onClick={onBack}>‹</button><h2>Новый год 2027</h2><button type="button" onClick={onGarage}>Гараж</button></header>
  <div className="journey-card winter-prize">
   <div className="journey-line"><b>Главная награда</b><small>18 дек. — 17 янв.</small></div>
   <img src={import.meta.env.BASE_URL+'assets/events/new-year-2027-ng.svg'} alt="Новогодний коллекционный номер НГ2027 77" width="480" height="122"/>
   <div className="journey-line" role="status"><small>{status?.thirty_one_day_reward_claimed?'Номер в гараже':'Собери все подарки'}</small><b>{total} / 31</b></div>
   <Meter value={total} max={31} label="Собрано подарков"/>
  </div>
  {active&&status?<div className="journey-card journey-line winter-today">
    <div><small>Сегодня · День {status.day_index}</small><strong>+{getNewYearDailyReward(status.day_index).toLocaleString('ru-RU')} ₽</strong></div>
    <button className="gold-action" type="button" disabled={busy||status.claimed_today} onClick={()=>void claim()}>{status.claimed_today?'Получено':busy?'Открываем…':'Забрать'}</button>
  </div>:<p>{status?'Сейчас подарки недоступны.':'Не удалось получить данные календаря. Перезапусти игру.'}</p>}
  <div className="winter-streaks">
   <div><small>Дни подряд</small><b>{status?.streak_reward_claimed?'✓ Получено':(status?.streak??0)+' / 7'}</b><Meter value={status?.streak_reward_claimed?7:status?.streak??0} max={7} label="Серия входов"/></div>
   <div><small>1–12 января</small><b>{status?.twelve_day_reward_claimed?'✓ Получено':(status?.mini_event_streak??0)+' / 12'}</b><Meter value={status?.twelve_day_reward_claimed?12:status?.mini_event_streak??0} max={12} label="Серия января"/></div>
  </div>
  <p>За каждую полную серию — особый номер. Пропущенные подарки идут в общий зачёт, но не продлевают серию.</p>
  <div className="winter-tabs" role="group" aria-label="Календарь">
   {([['all','Все дни'],['missed','Пропущено · '+past.length],['january','1–12 янв.']] as const).map(([key,title])=><button key={key} type="button" aria-pressed={tab===key} onClick={()=>setTab(key)}>{title}</button>)}
  </div>
  <div className="winter-days">
   {days.map(day=>{
    const opened=status?.claimed_days.includes(day.date);
    const available=!!status&&active&&day.date<=status.current_day&&!opened;
    const mini=NEW_YEAR_TWELVE_DAYS.find(d=>d.date===day.date);
    return <button type="button" key={day.date} data-ready={available} data-claimed={!!opened} disabled={!available||busy} onClick={()=>void claim(day.date)}>
     <small>{day.dateLabel}</small>
     <span aria-hidden="true">{opened?'✓':mini?.icon??day.icon}</span>
     {tab==='january'&&<small>{mini?.title}</small>}
     <b>{getNewYearDailyReward(Number(day.label)).toLocaleString('ru-RU')} ₽</b>
     <em>{opened?'Получено':available?'Забрать':status&&day.date>status.current_day?'Скоро':'Закрыто'}</em>
    </button>;
   })}
  </div>
  {!days.length&&<p role="status">Нет пропущенных подарков.</p>}
 </section>;
}

import {useState} from 'react';
import {NightStrip} from './NightStrip';
import {CarVisual} from './CarVisual';
import type {GarageUnit} from './PerformanceShop';

type Entry=GarageUnit&{car_id:string;is_listed:boolean;rarity:string};
type Props={
 cars?:Entry[];loading:boolean;error:string;retry:()=>void;boxes:()=>void;
 modelName:(id:string)=>string;tier:(id:string)=>string;
 open:(car:Entry,mode:'race'|'online'|'tuning'|'performance'|'details')=>void;
};
export function RaceHub({cars,loading,error,retry,boxes,open,modelName,tier}:Props){
 const [selected,choose]=useState('');
 const list=cars?.filter(c=>!c.is_listed)??[];
 const index=Math.max(0,list.findIndex(c=>c.id===selected));
 const entry=list[index];
 const id=entry?.car_id??'nissan_skyline_r34';
 const spec=entry?.build?.spec;
 const record=(()=>{try{const n=Number(localStorage.getItem('n0mer0k:402:v1:'+id));return n>0?(n/100).toFixed(2).replace('.',',')+' с':'—';}catch{return '—';}})();
 return <section className="race-hub" aria-label="Гонки">
  <header><h2>Гонки</h2><span>Спринт · 402 м</span></header>
  <div className="rh-stage">
   <NightStrip metres={0} speed={0}/>
   <div><CarVisual id={id} name={modelName(id)} plate={entry?.plate} kind={entry?.plate_kind} look={entry?.build?.look}/></div>
   {list.length>1&&([-1,1] as const).map(step=><button type="button" key={step} aria-label={step===1?'Следующая машина':'Предыдущая машина'} onClick={()=>choose(list[(index+step+list.length)%list.length].id)}>{step===1?'›':'‹'}</button>)}
  </div>
  {error?<><p role="alert">{error}</p><button onClick={retry} disabled={loading}>Повторить</button></>:loading||!cars?<p role="status">Загружаем гараж…</p>:!entry?<><p>{cars.length?'Сними автомобиль с продажи для участия в гонке.':'Для первого заезда открой контейнер с машиной.'}</p><button className="rh-start" onClick={boxes}>Открыть контейнеры</button></>:<>
   <label>Машина · {index+1} из {list.length}
    <select value={entry.id} onChange={e=>choose(e.target.value)} aria-label="Машина для гонки">{list.map((c,i)=><option key={c.id} value={c.id}>{modelName(c.car_id)} · {c.plate||'№ '+(i+1)}</option>)}</select>
   </label>
   <div className="rh-stats"><div>Класс<b>{tier(entry.rarity)}</b></div><div>Тюнинг<b>{spec?spec.engine+spec.turbo+spec.gearbox:0} / 9</b></div><div>Рекорд<b>{record}</b></div></div>
   <div className="rh-modes">
    <button className="rh-start" onClick={()=>open(entry,'online')}>Гонка онлайн<small>Поиск игрока · 1 на 1</small></button>
    <button onClick={()=>open(entry,'race')}>Тренировка<small>С компьютером</small></button>
   </div>
   <div className="rh-tools"><button onClick={()=>open(entry,'performance')}>Тюнинг</button><button onClick={()=>open(entry,'tuning')}>Стайлинг</button><button onClick={()=>open(entry,'details')}>Машина</button></div>
   <p>На зелёный сигнал нажми «Газ». Переключай передачи, когда стрелка попадёт в зелёную зону.</p>
  </>}
 </section>;
}

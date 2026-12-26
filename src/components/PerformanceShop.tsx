import {useState} from 'react';
import {classPower,estimate,readSetup,setupKey,standard,type Setup} from '../lib/drag';
import './PerformanceShop.css';

const parts:[keyof Setup,string,(level:number)=>string][]=[
 ['engine','Двигатель',n=>'Разгон +'+4*n+'%'],
 ['turbo','Турбина',n=>'С 3-й передачи +'+6*n+'%'],
 ['gearbox','Коробка',n=>'Пауза −'+20*n+'%'],
 ['nitro','Нитро',n=>n?'Разгон +40% на '+n+' с':'Отключено']
];
const format=(n:number)=>(n/100).toFixed(2).replace('.',',')+' с';
type Props={model:{name:string;rarity:string};unit:{id:string;plate:string|null};back:()=>void;start:()=>void};
export function PerformanceShop({model,unit,back,start}:Props){
 const [draft,setDraft]=useState(()=>readSetup(unit.id));
 const [error,setError]=useState(false);
 const power=classPower(model.rarity);
 const base=estimate(power,standard),time=estimate(power,draft);
 function save(next:()=>void){
  try{localStorage.setItem(setupKey(unit.id),JSON.stringify(draft));}
  catch{setError(true);return;}
  next();
 }
 return <section className="perf-shop">
  <header><div><small>ТЕХНИЧЕСКИЙ ТЮНИНГ</small><h3>{model.name}{unit.plate?' · '+unit.plate:''}</h3></div>
   <button className="cp-close" type="button" aria-label="Назад без сохранения" onClick={back}>×</button>
  </header>
  <div className="perf-times">
   <div>Заводская<b>{format(base)}</b></div>
   <div>Прогноз · 402 м<b>{format(time)}</b></div>
   <div>Выигрыш<b>{format(base-time)}</b></div>
  </div>
  <small>Расчёт при реакции 0,25 с и точных переключениях. Нитро можно включить один раз с 3-й передачи.</small>
  <div className="perf-config">{parts.map(([field,label,hint])=>
   <div className="perf-part" key={field}>
    <div><b>{label}</b><small>{hint(draft[field])}</small></div>
    {[0,1,2,3].map(n=><button type="button" aria-label={label+' '+n} key={n} aria-pressed={draft[field]===n} onClick={()=>setDraft({...draft,[field]:n})}>{n}</button>)}
   </div>)}</div>
  <small role="status">{error?'Не удалось сохранить настройки на устройстве.':'Бесплатно · Только на этом устройстве'}</small>
  <div className="perf-actions">
   <button type="button" onClick={()=>setDraft(standard)}>Сбросить</button>
   <button type="button" onClick={()=>save(back)}>Сохранить</button>
   <button type="button" onClick={()=>save(start)}><span>Сохранить и ехать</span></button>
  </div>
 </section>;
}

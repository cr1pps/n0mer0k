import {useState,useEffect,useRef} from 'react';
import {classPower,estimate,standard,type Setup} from '../lib/drag';
import {gameApi} from '../lib/gameApi';
import {getTelegram} from '../lib/telegram';
import type {Style} from './Workshop';
import './PerformanceShop.css';
export type Build={look:Style;owned:string[];spec:Setup;fuel:number;coins:number};
export type GarageUnit={id:string;plate:string|null;plate_kind:string|null;build?:Build};
export const engineSetup=(b?:Build):Setup=>({...standard,...b?.spec,nitro:b?.fuel?3:0});
const parts:[keyof Setup,string,string][]=[
 ['engine','Двигатель','+4% разгона за уровень'],
 ['turbo','Турбина','+6% с 3-й за уровень'],
 ['gearbox','Коробка','Пауза −20% за уровень'],
 ['nitro','Нитро','+40% на 3 с · 5 зарядов']
];
const format=(n:number)=>(n/100).toFixed(2).replace('.',',')+' с';
type Props={initData:string;model:{name:string;rarity:string};unit:GarageUnit;back:()=>void;start:()=>void;sync:(b:Build)=>void};
export function PerformanceShop({initData,model,unit,back,start,sync}:Props){
 const [data,setData]=useState<Build>(),[busy,setBusy]=useState(false),[msg,message]=useState('');
 const [awaiting,hold]=useState(false);
 const [selected,select]=useState<number|null>(null);
 const lock=useRef(false);
 const fetchState=()=>gameApi<Build>(initData,'drag_info',{carId:unit.id});
 useEffect(()=>{let live=true;fetchState().then(b=>{if(live){setData(b);sync(b);}}).catch(e=>{if(live)message(e.message);});return()=>{live=false;};},[unit.id]);
 const power=classPower(model.rarity),setup=engineSetup(data);
 const [part,label]=parts[selected??0],fuel=part==='nitro',level=setup[part]+1;
 const stars=fuel||level===3,price=fuel?9:level===3?49:level===2?300000:100000;
 const cost=price.toLocaleString('ru-RU')+(stars?' ⭐':' ₽');
 const preview=selected===null?setup:{...setup,[part]:fuel?3:level};
 async function buy(){
  if(!data||lock.current||selected===null)return;
  lock.current=true;setBusy(true);message('');
  try{
   let next:Build;
   if(stars){
    const tg=getTelegram();
    if(!tg?.openInvoice)throw Error('Для оплаты открой игру в Telegram.');
    const invoice=await gameApi<{invoice_url:string}>(initData,'drag_invoice',{carId:unit.id,part});
    const status=await new Promise<string>(resolve=>tg.openInvoice(invoice.invoice_url,resolve));
    if(status==='cancelled'||status==='failed'){message(status==='cancelled'?'Оплата отменена':'Платёж не прошёл');return;}
    hold(true);next=await fetchState();
    for(let i=0;i<5&&(fuel?next.fuel<=data.fuel:next.spec[part]!==3);i++){
     await new Promise(r=>setTimeout(r,1300));next=await fetchState();
    }
    if(fuel?next.fuel<=data.fuel:next.spec[part]!==3){message('Ожидаем подтверждения. Открой мастерскую позже, не оплачивай повторно.');return;}
   }else next=await gameApi<Build>(initData,'drag_part',{carId:unit.id,part,level,price});
   hold(false);setData(next);sync(next);message(fuel?'Нитро пополнено':label+' · уровень '+level+' установлен');
  }catch(e){message(e instanceof Error?e.message:'Обнови мастерскую');}
  finally{lock.current=false;setBusy(false);select(null);}
 }
 return <section className="perf-shop">
  <header><div><small>ТЕХНИЧЕСКИЙ ТЮНИНГ</small><h3>{model.name}{unit.plate?' · '+unit.plate:''}</h3></div>
   <button className="cp-close" type="button" disabled={busy} aria-label="Закрыть" onClick={back}>×</button>
  </header>
  <div className="perf-times">
   <div>Баланс ₽<b>{data?.coins.toLocaleString('ru-RU')??'…'}</b></div>
   <div>402 м сейчас<b>{format(estimate(power,setup))}</b></div>
   <div>Прогноз<b>{format(estimate(power,preview))}</b></div>
  </div>
  <small>Улучшения действуют на эту машину у текущего владельца. Нитро общее для гаража, одно включение за заезд с 3-й передачи.</small>
  <div className="perf-config">{parts.map(([field,title,hint],i)=>{
   const n=setup[field],max=field!=='nitro'&&n===3;
   return <div className="perf-part" key={field}>
    <div><b>{title} · {field==='nitro'?data?.fuel??0:n+'/3'}</b><small>{hint}</small></div>
    <button type="button" disabled={!data||busy||max||awaiting} aria-pressed={selected===i} onClick={()=>{select(i);message('');}}>
     {field==='nitro'?'9 ⭐':max?'Максимум':n===2?'49 ⭐':n===1?'300 000 ₽':'100 000 ₽'}</button>
   </div>;
  })}</div>
  <small role="status">{busy?'Проверяем покупку…':msg||(selected===null?'Выбери деталь для просмотра цены и прогноза.':(fuel?'Нитро на 5 заездов':label+' · уровень '+level)+' за '+cost+'?')}</small>
  <div className="perf-actions">
   <button type="button" disabled={busy} onClick={()=>selected===null?back():select(null)}>{selected===null?'Назад':'Отмена'}</button>
   <button type="button" disabled={!data||busy||awaiting} onClick={selected===null?start:buy}><span>{selected===null?'Тренировка':'Купить за '+cost}</span></button>
  </div>
 </section>;
}

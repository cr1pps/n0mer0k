import {seriesCaption} from '../lib/historicalSeries';
import {DropLight} from './DropFeedback';
import { LicensePlate } from './LicensePlate';
import { MARKET_RARITY_COLORS as colors } from '../config/plateRarities';
import {useEffect,useRef,useState,type ReactNode,type CSSProperties} from 'react';
import './BatchResultsDialog.css';

export type BatchDisplayRow={id?:number;plate:string;body:string;region:string|null;rarity:string;rarityLabel:string;reward:number;status:'sold'|'garage'|'pending';collectible?:boolean;theme?:string;series?:string;kind?:string};
const cash=(n:number)=>Number(n).toLocaleString('ru-RU')+' ₽';
const signed=(n:number)=>(n>0?'+':n<0?'−':'')+cash(Math.abs(n));
const statusText={sold:'Продан',garage:'В гараже',pending:'Выбери действие'};

function ResultPlate({row}:{row:BatchDisplayRow}){
 return <LicensePlate plate={row.plate} display={{body:row.body,region:row.region}} className="br-license"/>;
}

export function BatchResultsDialog({rows,spent,onClose,onSell,onKeep,feedback,highlight}:{highlight?:boolean;feedback?:ReactNode;rows:BatchDisplayRow[];spent:number;onClose:()=>void;onSell:(id:number)=>Promise<void>;onKeep:(id:number)=>void}){
 const best=rows.reduce((a,b)=>b.reward>a.reward?b:a,rows[0]);
 const total=rows.reduce((sum,r)=>sum+r.reward,0),delta=total-spent;
 const sold=rows.filter(r=>r.status==='sold').length,kept=rows.filter(r=>r.status==='garage').length,pending=rows.length-sold-kept;
 const [selling,setSelling]=useState<number|null>(null);
 const lock=useRef(false);
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const el=dialog.current;if(el&&!el.open)el.showModal();return()=>{if(el?.open)el.close();};},[]);
 async function sell(id:number){if(lock.current)return;lock.current=true;setSelling(id);try{await onSell(id);}finally{lock.current=false;setSelling(null);}}
 function close(){if(!lock.current)onClose();}
 return <dialog ref={dialog} className="br-dialog" aria-label="Результаты прокрутки" onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===e.currentTarget)close();}}>
  <section className="br-panel">
   <header className="br-header"><div className="br-heading"><small>РЕЗУЛЬТАТЫ ГЕНЕРАЦИИ</small><h2>{rows.length===1?'Номер получен':rows.length+' номеров получено'}</h2></div><button type="button" className="br-x" aria-label="Закрыть" disabled={selling!==null} onClick={close}>×</button></header>
   <div className="br-best" style={{'--br-best':colors[best.rarity]??'#c5cbd4'} as CSSProperties}><span className="br-star" aria-hidden="true">★</span><div><small>Лучшее выпадение</small><b>{best.rarityLabel}</b></div><strong>{cash(best.reward)}</strong></div>
   <div className="br-counts"><span>Продано <b>{sold}</b></span><span>В гараже <b>{kept}</b></span>{pending>0&&<span>Выбрать <b>{pending}</b></span>}</div>
   {feedback}
   <div className="br-list">
    {rows.map((row,index)=><article className={'br-row'+(row===best?' br-top-drop':'')} key={(row.id??'auto')+'-'+index} style={{'--br-rarity':colors[row.rarity]??'#c5cbd4'} as CSSProperties}>
     {highlight&&<DropLight rarity={row.rarity}/>}
     <div className="br-row-top"><div className="br-plate-wrap"><ResultPlate row={row}/></div><div className="br-value"><span className="br-rarity"><i/>{row.rarityLabel}</span><strong>{cash(row.reward)}</strong><small className={'br-state br-state-'+row.status}>{row.status==='sold'?'✓ ':row.status==='garage'?'✓ ':''}{statusText[row.status]}</small></div></div>
     {(row.collectible||row.series||row.theme)&&<div className="br-tags">{row.collectible&&<span>Коллекционный</span>}{row.theme&&<span>{row.theme}</span>}{row.series&&<span>{seriesCaption(row.series)}</span>}</div>}
     {row.status==='pending'&&<div className="br-actions"><button type="button" disabled={selling!==null||row.id===undefined} onClick={()=>row.id!==undefined&&void sell(row.id)}>{selling!==null&&selling===row.id?'Продажа…':'Продать'}</button><button type="button" disabled={selling!==null||row.id===undefined} onClick={()=>{if(row.id!==undefined&&!lock.current)onKeep(row.id);}}>Оставить</button></div>}
    </article>)}
   </div>
   <footer className="br-footer"><div className="br-totals"><div><small>Потрачено</small><b>{cash(spent)}</b></div><div><small>Стоимость всех</small><b>{cash(total)}</b></div><div className="br-net"><small>{rows.every(r=>r.status==='sold')?'Итог по номиналу':'Итог при продаже всех'}</small><strong className={delta<0?'br-negative':'br-positive'}>{signed(delta)}</strong></div></div><button type="button" className="br-done" disabled={selling!==null} onClick={close}>Готово</button></footer>
  </section>
 </dialog>;
}

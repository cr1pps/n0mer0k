import {useEffect,useRef,useState,type CSSProperties} from 'react';
import './BatchResultsDialog.css';

export type BatchDisplayRow={id?:number;plate:string;body:string;region:string|null;rarity:string;rarityLabel:string;reward:number;status:'sold'|'garage'|'pending';collectible?:boolean;series?:string;kind?:string};
const cash=(n:number)=>Number(n).toLocaleString('ru-RU')+' ₽';
const signed=(n:number)=>(n>0?'+':n<0?'−':'')+cash(Math.abs(n));
const statusText={sold:'Продан',garage:'В гараже',pending:'Выбери действие'};
const colors:Record<string,string>={common:'#c5cbd4',uncommon:'#61cc89',rare:'#66aaff',superrare:'#62c8df',epic:'#ba8bff',legendary:'#efb15b',mythic:'#f47b9a'};

function ResultPlate({row}:{row:BatchDisplayRow}){
 // Independent SVG: the frame, divider, region, text and flag scale as one object.
 const bodyWidth=row.region?352:460;
 const chars=Array.from(row.body).length;
 const glyphWidth=Math.min(bodyWidth-28,Math.max(64,chars*48));
 const bodyFont=chars>8?72:83;
 return <svg className="br-license" viewBox="0 0 460 111" role="img" aria-label={row.plate} preserveAspectRatio="xMidYMid meet">
  <rect x="2" y="2" width="456" height="107" rx="8" fill="#f7f7f5" stroke="#151515" strokeWidth="4"/>
  <rect x="7" y="7" width="446" height="97" rx="5" fill="none" stroke="#232323" strokeWidth="1.5"/>
  <text className="br-plate-font" x={bodyWidth/2} y="81" fontSize={bodyFont} textAnchor="middle" textLength={glyphWidth} lengthAdjust="spacingAndGlyphs" fill="#141414">{row.body}</text>
  {row.region&&<g>
   <path d="M352 7V104" stroke="#171717" strokeWidth="3"/>
   <text className="br-plate-font" x="405" y="68" textAnchor="middle" fontSize={row.region.length===3?59:64} textLength={row.region.length===3?83:65} lengthAdjust="spacingAndGlyphs" fill="#141414">{row.region}</text>
   <text className="br-plate-font" x="374" y="91" textAnchor="middle" fontSize="21" textLength="32" lengthAdjust="spacingAndGlyphs" fill="#141414">RUS</text>
   <rect x="398" y="76" width="34" height="18" rx="1" fill="#fff" stroke="#171717" strokeWidth="1.4"/>
   <path d="M399 82H431V88H399Z" fill="#1856aa"/>
   <path d="M399 88H431V93H399Z" fill="#d62c35"/>
  </g>}
 </svg>;
}

export function BatchResultsDialog({rows,spent,onClose,onSell,onKeep}:{rows:BatchDisplayRow[];spent:number;onClose:()=>void;onSell:(id:number)=>Promise<void>;onKeep:(id:number)=>void}){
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
   <div className="br-list">
    {rows.map((row,index)=><article className={'br-row'+(row===best?' br-top-drop':'')} key={(row.id??'auto')+'-'+index} style={{'--br-rarity':colors[row.rarity]??'#c5cbd4'} as CSSProperties}>
     <div className="br-row-top"><div className="br-plate-wrap"><ResultPlate row={row}/></div><div className="br-value"><span className="br-rarity"><i/>{row.rarityLabel}</span><strong>{cash(row.reward)}</strong><small className={'br-state br-state-'+row.status}>{row.status==='sold'?'✓ ':row.status==='garage'?'✓ ':''}{statusText[row.status]}</small></div></div>
     {(row.collectible||row.series)&&<div className="br-tags">{row.collectible&&<span>Коллекционный</span>}{row.series&&<span>Спецсерия {row.series} ×3</span>}</div>}
     {row.status==='pending'&&<div className="br-actions"><button type="button" disabled={selling!==null||row.id===undefined} onClick={()=>row.id!==undefined&&void sell(row.id)}>{selling!==null&&selling===row.id?'Продажа…':'Продать'}</button><button type="button" disabled={selling!==null||row.id===undefined} onClick={()=>{if(row.id!==undefined&&!lock.current)onKeep(row.id);}}>Оставить</button></div>}
    </article>)}
   </div>
   <footer className="br-footer"><div className="br-totals"><div><small>Потрачено</small><b>{cash(spent)}</b></div><div><small>Стоимость всех</small><b>{cash(total)}</b></div><div className="br-net"><small>{rows.every(r=>r.status==='sold')?'Итог по номиналу':'Итог при продаже всех'}</small><strong className={delta<0?'br-negative':'br-positive'}>{signed(delta)}</strong></div></div><button type="button" className="br-done" disabled={selling!==null} onClick={close}>Готово</button></footer>
  </section>
 </dialog>;
}

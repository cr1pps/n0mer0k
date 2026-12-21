import {useRef,useState} from 'react';
import {LicensePlate,getPlateDisplay} from './LicensePlate';
import {WORLD_HUBS,regionInventory,filterWorldRegions,type RegionFilter,type WorldRegion} from '../lib/worldPresentation';
import './WorldPage.css';
type GarageEntry={plate:string;kind?:string;seasonalEventId?:string|null};
export function WorldPage({regions,garage,selectedRegion,busy,onChoose,onBack}:{regions:readonly WorldRegion[];garage:readonly GarageEntry[];selectedRegion:string;busy:boolean;onChoose:(code:string)=>void;onBack:()=>void}){
 const [query,setQuery]=useState(''),[scope,setScope]=useState<RegionFilter>('all'),[page,setPage]=useState(0),[choice,setChoice]=useState(selectedRegion);
 const stats=regionInventory(regions,garage.filter(p=>!p.seasonalEventId).map(p=>getPlateDisplay(p.plate,p.kind).region));
 const visible=filterWorldRegions(regions,stats.counts,query,scope),pages=Math.max(1,Math.ceil(visible.length/10)),current=Math.min(page,pages-1);
 const location=regions.find(r=>r.code===choice),percent=stats.total?Math.round(stats.covered/stats.total*100):0;
 const preview=useRef<HTMLDivElement>(null),catalog=useRef<HTMLDivElement>(null);
 function focusSection(el:HTMLDivElement|null){
  el?.focus({preventScroll:true});
  el?.scrollIntoView({block:'start'});
 }
 function choose(code:string){setChoice(code);focusSection(preview.current);}
 function turnPage(next:number){setPage(next);focusSection(catalog.current);}
 return <section className="n0-world" aria-label="Игровой мир">
  <header className="journey-head">
   <button type="button" onClick={onBack} aria-label="Назад">‹</button>
   <h2>Игровой мир</h2><span className="mode-tag">Регионы</span>
  </header>
  <div className="nw-card nw-overview"><div className="nw-stats"><div><small>Коды в гараже</small><b>{stats.covered} / {stats.total}</b></div><div><small>Номеров</small><b>{stats.plates}</b></div><div><small>Покрытие</small><b>{percent}%</b></div></div><div className="nw-progress" role="progressbar" aria-label="Покрытие кодов гаражом" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><i style={{width:percent+'%'}}/></div><small>Включая сейф, без номеров событий.</small></div>
  <details className="nw-card"><summary>Быстрый выбор региона</summary><div className="nw-hubs">{WORLD_HUBS.filter(h=>regions.some(r=>r.code===h.code)).map(h=><button type="button" key={h.code} aria-pressed={choice===h.code} onClick={()=>choose(h.code)}><i aria-hidden="true"/><b>{h.code}</b><span>{h.name}</span><small>{(stats.counts.get(h.code)??0)>0?'Есть в гараже':'Не собран'}</small></button>)}</div></details>
  <div className="nw-card nw-selected" ref={preview} tabIndex={-1}><div className="nw-title"><h3>{location?.name??'Регион'}</h3><small>Код {location?.code??'—'}</small></div>{location?<><LicensePlate plate={'А777АА '+location.code}/><small>В гараже с этим кодом — {stats.counts.get(location.code)??0}</small><button type="button" className="nw-action" disabled={busy} onClick={()=>onChoose(location.code)}>Выбрать код {location.code} для генерации</button><small>Бесплатный переход без открытия номера.</small></>:<p>Выбери код в каталоге.</p>}</div>
  <div className="nw-card" ref={catalog} tabIndex={-1}><div className="nw-title"><h3>Каталог кодов</h3><small>{visible.length}</small></div><input type="search" value={query} maxLength={100} aria-label="Поиск региона" placeholder="Код или название" onChange={e=>{setQuery(e.target.value);setPage(0);}}/><div className="nw-filters" role="group" aria-label="Наличие номеров">{([['all','Все'],['owned','Собраны'],['missing','Не собраны']] as const).map(([id,label])=><button type="button" key={id} aria-pressed={scope===id} onClick={()=>{setScope(id);setPage(0);}}>{label}</button>)}</div>
   <div className="nw-list">{visible.slice(current*10,current*10+10).map(r=><button type="button" key={r.code} aria-pressed={choice===r.code} onClick={()=>choose(r.code)}><b>{r.code}</b><span>{r.name}<small>Номеров: {stats.counts.get(r.code)??0}</small></span><i aria-hidden="true">{choice===r.code?'✓':'›'}</i></button>)}</div>{!visible.length&&<p>Нет совпадений по выбранным фильтрам.</p>}{pages>1&&<div className="nw-pagination"><button type="button" disabled={current===0} onClick={()=>turnPage(current-1)} aria-label="Предыдущая страница">‹</button><small>{current+1} / {pages}</small><button type="button" disabled={current===pages-1} onClick={()=>turnPage(current+1)} aria-label="Следующая страница">›</button></div>}</div>
 </section>;
}

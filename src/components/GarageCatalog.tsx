import {DemandPanel,useDemand} from './DemandPanel';
import {priceGarage} from '../lib/garageDemand';
import {CollectorOrders,type CollectorProps} from './CollectorOrders';
import {canSell} from '../lib/garageFavorites';
import {useState,type CSSProperties,type ReactNode} from 'react';
import {PLATE_RARITIES,PLATE_RARITY_ORDER} from '../config/plateRarities';
import {DEFAULT_GARAGE_FILTERS,filterGarage,type GarageFilters,type GarageRow} from '../lib/garageFilters';
import {GaragePlate} from './GaragePlate';
import {MarketSellButton} from './Market';

type Entry=GarageRow & {id?:number;kind?:string};
type Props<T extends Entry>={
  collector:Pick<CollectorProps,'checkStar'|'settle'|'sync'|'lockSale'>;
  rows:T[]; filters:GarageFilters; change:(next:GarageFilters)=>void;
  region:(row:T)=>string; details:(row:T)=>ReactNode;
  busy:boolean; sellingAll:boolean; slots:number; initData:string;
  cars:(view:"cars"|"containers")=>void; buySlots:()=>void; vault:(row:T)=>void;
  sell:(row:T)=>Promise<void>; sellAll:(visible:T[])=>Promise<void>; stars:ReadonlySet<number>|null; toggleStar:(id:number)=>void;
};
const scopes=[['all','Все'],['open','Вне сейфа'],['vault','Сейф'],['event','События']] as const;
const cash=(n:number)=>n.toLocaleString('ru-RU')+' ₽';

export function GarageCatalog<T extends Entry>(props:Props<T>){
  const {rows,filters,change,stars}=props;
  const [expanded,setExpanded]=useState<string|null>(null);
  const [selling,setSelling]=useState<string|null>(null);
  const [orders,setOrders]=useState(false);
  const [options,setOptions]=useState(false);
  const [onlyDemand,setOnlyDemand]=useState(false);
  const demand=useDemand(props.initData,orders,rows.filter(r=>r.isVault).map(r=>r.id).join(','));
  const priced=priceGarage(rows,demand.board);
  const filteredRows=filterGarage(priced,filters,props.region,stars);
  const hot=filteredRows.filter(row=>row.extra>0);
  const visible=onlyDemand&&demand.board?hot:filteredRows;
  const available=stars?visible.filter(row=>row.saleDay&&canSell(row,stars)):[];
  const starred=rows.filter(row=>row.id&&stars?.has(row.id)).length;
  const used=rows.filter(row=>row.isVault).length;
  const busy=props.busy||props.sellingAll||selling!==null;
  const filtered=onlyDemand||filters.query!==''||filters.scope!=='all'||filters.rarity!=='all'||filters.sort!=='default';
  async function sell(row:T & {saleDay?:string},key:string){
    if(busy||!row.saleDay||!stars||!canSell(row,stars)||!window.confirm('Продать номер '+row.plate+' за '+cash(row.reward)+'?'))return;
    setSelling(key);
    try {await props.sell(row);} finally {setSelling(null);demand.reload();}
  }

  return <section className="gc" aria-label="Гараж">
    <header className="gc-head">
      <h2>Гараж</h2><span>{rows.length}</span>
      {!orders&&available.length>0&&
        <button type="button" disabled={busy} onClick={()=>void props.sellAll(available).finally(demand.reload)}>{props.sellingAll?'Продаём…':'Продать ('+available.length+')'}</button>}
    </header>
    <div className="lux-garage-tabs"><button type="button" aria-pressed="true" onClick={()=>{setOrders(false);setOnlyDemand(false);change({...filters,scope:'all'});}}>Номера</button><button onClick={()=>props.cars('cars')}>Машины</button><button onClick={()=>props.cars('containers')}>Контейнеры</button></div>
    <button type="button" className="co-toggle" aria-expanded={orders} disabled={busy} onClick={()=>setOrders(!orders)}>{orders?'‹ К номерам · Заказы коллекционеров':'Заказы коллекционеров · до +75%'}</button>
    {orders?<CollectorOrders {...props.collector} initData={props.initData} stars={stars} busy={busy}/>:<>
    <DemandPanel {...demand} only={onlyDemand} toggle={()=>setOnlyDemand(!onlyDemand)} count={hot.length}/>
    <div className="gc-tools">
      <details>
        <summary>Сейф <b>{used} / {props.slots}</b></summary>
        <p>Номера в сейфе защищены от продажи. Для продажи сначала извлеки номер.</p>
        <button type="button" className="gold-action" disabled={busy} onClick={props.buySlots}>+5 мест · 119 ⭐</button>
      </details>
      <button type="button" disabled={!stars} aria-pressed={filters.scope==='stars'} onClick={()=>change({...filters,scope:filters.scope==='stars'?'all':'stars'})}>★ Избранное · {starred}</button>
    </div>
    {!stars?<small role="status">Избранное недоступно. Продажа приостановлена.</small>:
      <small>★ защищает от продажи в гараже на этом устройстве. Для защиты на всех устройствах используй сейф.</small>}
    <div className="gc-filter">
      <div className="gc-search">
        <input type="search" aria-label="Поиск по номеру или региону" placeholder="Номер или регион" value={filters.query} onChange={e=>change({...filters,query:e.target.value})}/>
        <button type="button" aria-expanded={options} aria-controls="gc-options" aria-label="Редкость и сортировка" onClick={()=>setOptions(!options)}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M2 7h5m5 0h10M2 17h11m5 0h4"/><circle cx="9.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/></svg> Фильтры
        </button>
      </div>
      <div className="gc-scopes">{scopes.map(([scope,title])=>
        <button type="button" key={scope} aria-pressed={filters.scope===scope} onClick={()=>change({...filters,scope})}>{title}</button>)}</div>
      <div id="gc-options" hidden={!options}>
        <label>Редкость<select value={filters.rarity} onChange={e=>change({...filters,rarity:e.target.value as GarageFilters['rarity']})}>
          <option value="all">Все редкости</option>{PLATE_RARITY_ORDER.map(id=><option key={id} value={id}>{PLATE_RARITIES[id].name}</option>)}
        </select></label>
        <label>Сортировка<select value={filters.sort} onChange={e=>change({...filters,sort:e.target.value as GarageFilters['sort']})}>
          <option value="default">По умолчанию</option><option value="price-desc">Дорогие сверху</option><option value="price-asc">Дешёвые сверху</option><option value="rarity">По редкости</option>
        </select></label>
      </div>
      {filtered&&<div className="gc-count"><span role="status">Найдено {visible.length} из {rows.length}</span>
        <button type="button" onClick={()=>{setOnlyDemand(false);change(DEFAULT_GARAGE_FILTERS);}}>Сбросить</button></div>}
    </div>
    {!visible.length&&<p className="gc-empty">{rows.length?'По этим фильтрам номеров нет.':'Сохрани номер после прокрутки, и он появится здесь.'}</p>}
    {visible.map(row=>{
      const key=String(row.id??row.plate);
      const open=expanded===key;
      const favorite=!!row.id&&!!stars?.has(row.id);
      const star=row.id&&<button type="button" className="gc-star" disabled={busy||!stars} aria-pressed={favorite} aria-label={(favorite?'Убрать из избранного ':'В избранное ')+row.plate} onClick={()=>row.id&&props.toggleStar(row.id)}>{favorite?'★':'☆'}</button>;
      const event=!!row.seasonalEventId;
      const winter=row.seasonalEventId==='new_year_2027_31days'&&row.plate==='НГ2027 77';
      const rarity=PLATE_RARITIES[row.rarity];
      return <article className="gc-card" key={key} data-vault={!!row.isVault} style={{'--tone':event?'#d4af37':rarity.color} as CSSProperties}>
        <button type="button" className="gc-preview" aria-expanded={open} aria-label={'Подробности номера '+row.plate} onClick={()=>setExpanded(open?null:key)}>
          {winter?<img src={import.meta.env.BASE_URL+'assets/events/new-year-2027-ng.svg'} alt={row.plate+' RUS'} width={480} height={122} loading="lazy"/>:<GaragePlate plate={row.plate} kind={row.kind}/>}
          <span className="gc-value"><b>{event?'Эксклюзив':cash(row.reward)}</b><small>{event?'Событие':rarity.name}</small>
            {row.extra>0&&<small className="gd-extra">↑ +{cash(row.extra)}</small>}</span>
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m1 4 5 5 5-5"/></svg>
        </button>
        {open&&<div className="gc-detail">{row.extra>0&&<>
          <div>Без спроса<b>{cash(row.reward-row.extra)}</b></div>
          <div>Доплата за спрос<b>+{cash(row.extra)}</b></div>
        </>}{props.details(row)}</div>}
        {event?<div className="gc-event">{star} Новогодняя коллекция · навсегда</div>:
          <div className="gc-actions">
            {star}
            {favorite&&!row.isVault&&<span>В избранном</span>}
            {row.isVault&&<span>🔒 В сейфе</span>}
            <button type="button" disabled={busy} onClick={()=>props.vault(row)}>{row.isVault?'Извлечь':'В сейф'}</button>
            {stars&&canSell(row,stars)&&<>
              <button type="button" disabled={busy||!row.saleDay} onClick={()=>void sell(row,key)}>{selling===key?'Продаём…':row.saleDay?'Продать':demand.board?'Занят':'…'}</button>
              {row.id!=null&&<MarketSellButton onListed={demand.reload} initData={busy?'':props.initData} itemType="plate" itemId={row.id} itemName={row.plate}/>}
            </>}
          </div>}
      </article>;
    })}
    </>}
  </section>;
}

import {Expeditions} from './Expeditions';
/// <reference types="vite/client" />
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {OnlineDrag} from './OnlineDrag';
import {PerformanceShop,type Build} from './PerformanceShop';
import {DragRace} from './DragRace';
import {createPortal} from 'react-dom';
import { CompactGaragePlate } from './GaragePlate';
import { CarThumbnail, CarVisual as CarWithPlate } from './CarVisual';
import {carDescriptions} from '../lib/carDescriptions';
import './CarPlate.css';
import { gameApi } from '../lib/gameApi';
import { getTelegram } from '../lib/telegram';
import { marketApi, MarketSellButton } from './Market';
import './CarCollectionPreview.css';
import './ContainerRefresh.css';
import './CarWorkshop.css';
import './CollectionRefresh.css';
import { collectionStats, collectionSets, filterCars, type OwnershipFilter } from '../lib/carCollections';
import {Workshop,Wheel,stock} from './Workshop';
import { buildContainerReel, containerChance, containerChanceLabel, REEL_WINNER_INDEX, REEL_END_PX, REEL_DURATION_MS } from '../lib/containerPresentation';

type CarRarity = 'common' | 'rare' | 'epic' | 'legendary';
const tiers: Record<CarRarity, {label: string; color: string; coins: number; stars: number}> = {
  common: {label: 'Обычный', color: '#8899a6', coins: 120000, stars: 15},
  rare: {label: 'Редкий', color: '#00aaff', coins: 650000, stars: 35},
  epic: {label: 'Эпический', color: '#aa55ff', coins: 3000000, stars: 75},
  legendary: {label: 'Легендарный', color: '#ffaa00', coins: 12000000, stars: 149},
};
const cars: {id: string; name: string; rarity: CarRarity}[] = [
  {id:'lada_niva',name:'Lada Niva',rarity:'common'},
  {id:'uaz_bukhanka',name:'UAZ Bukhanka',rarity:'common'},
  {id:'vw_transporter_t1',name:'Volkswagen Transporter T1',rarity:'rare'},
  {id:'bmw_e30',name:'BMW E30',rarity:'rare'},
  {id:'ford_mustang_gt',name:'Ford Mustang GT',rarity:'epic'},
  {id:'toyota_supra_mk4',name:'Toyota Supra MK4',rarity:'epic'},
  {id:'tesla_cybertruck',name:'Tesla Cybertruck',rarity:'legendary'},
  {id:'chevrolet_impala_1967',name:'Chevrolet Impala 1967',rarity:'legendary'},
];
const newCars: typeof cars = [
  {id:'toyota_corolla',name:'Toyota Corolla',rarity:'common'},
  {id:'vw_golf',name:'Volkswagen Golf',rarity:'common'},
  {id:'lada_granta',name:'Lada Granta',rarity:'common'},
  {id:'mercedes_w124',name:'Mercedes-Benz W124',rarity:'rare'},
  {id:'mazda_mx5_na',name:'Mazda MX-5 NA',rarity:'rare'},
  {id:'audi_rs2',name:'Audi RS2 Avant',rarity:'rare'},
  {id:'nissan_skyline_r34',name:'Nissan Skyline GT-R R34',rarity:'epic'},
  {id:'porsche_911_gt3_rs',name:'Porsche 911 GT3 RS',rarity:'epic'},
  {id:'honda_nsx_na1',name:'Honda NSX NA1',rarity:'epic'},
  {id:'ferrari_f40',name:'Ferrari F40',rarity:'legendary'},
  {id:'mclaren_f1',name:'McLaren F1',rarity:'legendary'},
  {id:'porsche_918',name:'Porsche 918 Spyder',rarity:'legendary'},
];
const addedCars:typeof cars=[
  {id:'onyx_gt',name:'Onyx GT',rarity:'legendary'},
  {id:'aurora_21',name:'Aurora 21',rarity:'legendary'},
  {id:'lada_vesta',name:'Lada Vesta',rarity:'common'},
  {id:'kia_rio',name:'Kia Rio',rarity:'common'},
  {id:'hyundai_solaris',name:'Hyundai Solaris',rarity:'common'},
  {id:'renault_logan',name:'Renault Logan',rarity:'common'},
  {id:'lada_2107',name:'Lada 2107',rarity:'common'},
  {id:'lada_kalina',name:'Lada Kalina',rarity:'common'},
  {id:'volkswagen_polo',name:'Volkswagen Polo',rarity:'common'},
  {id:'skoda_octavia',name:'Skoda Octavia',rarity:'common'},
  {id:'renault_duster',name:'Renault Duster',rarity:'common'},
  {id:'toyota_camry_xv70',name:'Toyota Camry XV70',rarity:'rare'},
  {id:'bmw_e34',name:'BMW E34',rarity:'rare'},
  {id:'mercedes_benz_w140',name:'Mercedes-Benz W140',rarity:'rare'},
  {id:'toyota_mark_ii_jzx90',name:'Toyota Mark II JZX90',rarity:'rare'},
  {id:'honda_civic_ek9',name:'Honda Civic EK9',rarity:'rare'},
  {id:'subaru_impreza_wrx',name:'Subaru Impreza WRX',rarity:'rare'},
  {id:'mitsubishi_lancer_evo_ix',name:'Mitsubishi Lancer Evo IX',rarity:'rare'},
  {id:'toyota_land_cruiser_100',name:'Toyota Land Cruiser 100',rarity:'rare'},
  {id:'mazda_rx_7_fd',name:'Mazda RX-7 FD',rarity:'rare'},
  {id:'nissan_gt_r_r35',name:'Nissan GT-R R35',rarity:'epic'},
  {id:'bmw_m3_e46',name:'BMW M3 E46',rarity:'epic'},
  {id:'bmw_m5_f90',name:'BMW M5 F90',rarity:'epic'},
  {id:'mercedes_amg_g63',name:'Mercedes-AMG G63',rarity:'epic'},
  {id:'audi_rs6_c8',name:'Audi RS6 C8',rarity:'epic'},
  {id:'dodge_challenger',name:'Dodge Challenger',rarity:'epic'},
  {id:'lamborghini_huracan',name:'Lamborghini Huracán',rarity:'epic'},
  {id:'chevrolet_corvette_c8',name:'Chevrolet Corvette C8',rarity:'epic'},
  {id:'audi_r8',name:'Audi R8',rarity:'epic'},
  {id:'bugatti_chiron',name:'Bugatti Chiron',rarity:'legendary'},
  {id:'ferrari_laferrari',name:'Ferrari LaFerrari',rarity:'legendary'},
  {id:'mclaren_p1',name:'McLaren P1',rarity:'legendary'},
  {id:'koenigsegg_jesko',name:'Koenigsegg Jesko',rarity:'legendary'},
  {id:'mercedes_benz_300_sl',name:'Mercedes-Benz 300 SL',rarity:'legendary'},
  {id:'lamborghini_countach',name:'Lamborghini Countach',rarity:'legendary'},
  {id:'pagani_zonda',name:'Pagani Zonda',rarity:'legendary'},
  {id:'porsche_carrera_gt',name:'Porsche Carrera GT',rarity:'legendary'},
  {id:'lamborghini_miura',name:'Lamborghini Miura',rarity:'legendary'},
];
const allCars=[...cars,...newCars,...addedCars].sort((a,b)=>Object.keys(tiers).indexOf(a.rarity)-Object.keys(tiers).indexOf(b.rarity));
export const carById=(id:string)=>allCars.find(c=>c.id===id);
const legacyLegendary=(id:string)=>id==='tesla_cybertruck'||id==='chevrolet_impala_1967';
type RewardPool={rarity:CarRarity;version:number;cars:string[];weights?:Record<string,number|null>};
type InventoryBox={rarity:CarRarity;count:number;next_id:string;pool_version?:number};
function poolFor(collection:Collection|null,rarity:CarRarity,version:number){
  const pool = collection?.pools?.find(p=>p.rarity===rarity&&p.version===version);
  if (pool) return pool.cars;
  return version === 1 ? cars.filter(c=>c.rarity===rarity).map(c=>c.id) : [];
}
function chance(c:Collection|null,tier:CarRarity,v:number,id:string) {
  const pool=c?.pools?.find(p=>p.rarity===tier && p.version===v);
  return containerChanceLabel(poolFor(c,tier,v),v,pool?.weights,id);
}
function entriesFor(collection:Collection|null,rarity:CarRarity){
  return (collection?.box_pools??collection?.boxes??[]).filter(b=>b.rarity===rarity);
}
type Roll={items:string[];winner:string;rarity:CarRarity};
function CarRoulette({roll,onSkip}:{roll:Roll;onSkip:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const dialog=ref.current;if(dialog&&!dialog.open)dialog.showModal();return()=>{if(dialog?.open)dialog.close();};},[]);
  return createPortal(<dialog ref={ref} className="cc-roll-modal" aria-label="Открытие контейнера" onCancel={e=>{e.preventDefault();onSkip();}}>
    <div className="cc-roll-dialog" style={{borderColor:tiers[roll.rarity].color,'--cc-roll-end':REEL_END_PX+'px','--cc-roll-duration':REEL_DURATION_MS+'ms'} as CSSProperties}>
      <small className="cc-roll-kicker" style={{color:tiers[roll.rarity].color}}>{tiers[roll.rarity].label} контейнер</small>
      <h3>Открытие контейнера</h3>
      <div className="cc-roll-window"><div className="cc-roll-track" aria-hidden="true">
        {roll.items.map((id,i)=><div className={'cc-roll-tile'+(i===REEL_WINNER_INDEX?' cc-roll-winner':'')} key={i} style={{borderColor:tiers[roll.rarity].color}}><Sprite folder="cars" id={id} name={carById(id)?.name??id} eager/><small>{carById(id)?.name??id}</small></div>)}
      </div><span className="cc-roll-pointer" aria-hidden="true"/></div>
      <p className="cc-roll-label">Автомобиль сохранён в коллекции</p>
      <button type="button" className="cc-roll-skip" onClick={onSkip}>Показать результат</button>
    </div>
  </dialog>,document.body);
}
const containers: {id:string; name:string; rarity:CarRarity}[] = [
  {id:'toolbox_common',name:'Ящик для инструментов',rarity:'common'},
  {id:'garage_box_rare',name:'Гаражный бокс',rarity:'rare'},
  {id:'trailer_epic',name:'Автомобильный трейлер',rarity:'epic'},
  {id:'vault_legendary',name:'Автомобильный сейф',rarity:'legendary'},
];

function Sprite({folder,id,name,eager=false}:{folder:'cars'|'containers';id:string;name:string;eager?:boolean}) {
  const [failedId,setFailedId] = useState<string|null>(null);
  return <div className="cc-sprite" data-sprite={folder}>
    {folder==='cars'?<CarThumbnail id={id} name={name} eager={eager}/>:failedId===id?<span className="cc-fallback" role="img" aria-label={name}>📦</span>:<img key={id} src={import.meta.env.BASE_URL+'assets/containers/'+id+'.png'} alt={name} width={512} height={512} loading={eager?'eager':'lazy'} decoding="async" onError={()=>setFailedId(id)}/>}
  </div>;
}

type MarketCar = {id:string;car_id:string;rarity:CarRarity;is_listed:boolean};
type AttachedCar={build?:Build;id:string;car_id:string;rarity:CarRarity;plate_id:number|null;plate:string|null;plate_kind:string|null;plate_rarity:string|null;is_listed:boolean};
type AttachPlate={id:number;plate:string;plate_kind:string;rarity:string;reward:number;attached_car:string|null};
type AttachmentState={cars:AttachedCar[];plates:AttachPlate[]};
function CarDialog({label,onDismiss,children,busy=false,drop=false}:{label:string;onDismiss:()=>void;children:ReactNode;busy?:boolean;drop?:boolean}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const el=ref.current;if(el&&!el.open)el.showModal();return()=>{if(el?.open)el.close();};},[]);
 return createPortal(<dialog className={'cp-vehicle-dialog'+(drop?' cp-drop-dialog':' cp-inspection-dialog')} ref={ref} aria-label={label} onCancel={e=>{e.preventDefault();if(!busy)onDismiss();}} onClick={e=>{if(e.target===e.currentTarget&&!busy)onDismiss();}}><div className="cp-vehicle-dialog-body">{children}</div></dialog>,document.body);
}
type Collection = { coins?: number; stars_enabled?: boolean; purchase_version?: number; catalog_version?: number; owned: Record<string, number>; boxes: InventoryBox[]; box_pools?: InventoryBox[]; pools?: RewardPool[] };
type OpenResult = { ok: boolean; car_id: string; already_opened: boolean; pool?: string[]; pool_version?:number; collection: Collection };

type CoinPurchase = {rarity:CarRarity; id:string; version?:number};
type CoinResult = {ok:boolean; error?:string; coins:number; collection:Collection};
function purchaseKey(initData:string) {
  try {
    const id=JSON.parse(new URLSearchParams(initData).get('user')??'{}').id;
    return Number.isSafeInteger(id) ? 'n0merok-car-coin-pending:'+id : '';
  } catch {return '';}
}
function readPending(key:string):CoinPurchase|null {
  try {
    const value=JSON.parse(key?localStorage.getItem(key)??'null':'null');
    return value && value.version===3 && Object.prototype.hasOwnProperty.call(tiers,value.rarity) && typeof value.id==='string' && /^[0-9a-f-]{36}$/i.test(value.id) ? value : null;
  } catch {return null;}
}
type Purchase = { rarity: CarRarity; currency: 'coins' | 'stars'; version: number };

function PurchaseDialog({order, collection, onCancel, onBuy}:{
  order: Purchase;
  collection: Collection;
  onCancel: () => void;
  onBuy: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const box = containers.find(item => item.rarity === order.rarity)!;
  const tier = tiers[order.rarity];
  const pool = poolFor(collection, order.rarity, order.version);
  const weights=collection.pools?.find(p=>p.rarity===order.rarity&&p.version===order.version)?.weights;
  const oddsReady=pool.length>0&&pool.every(id=>containerChance(pool,order.version,weights,id)!==null);
  const price = order.currency === 'coins' ? tier.coins.toLocaleString('ru-RU') + ' ₽' : tier.stars + ' Stars';
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector("button")?.focus({preventScroll:true});
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} className="cc-purchase" aria-labelledby="cc-purchase-title"
    onCancel={onCancel} onClick={e => {if (e.target === e.currentTarget) onCancel();}}>
    <div className="cc-purchase-body">
      <header>
        <Sprite folder="containers" id={box.id} name={box.name} eager/>
        <div><small style={{color:tier.color}}>{tier.label} контейнер</small>
          <h3 id="cc-purchase-title">Купить «{box.name}»?</h3></div>
      </header>
      <div className="cc-purchase-info">
        <p>Одна случайная машина. Возможен повтор.</p><details className="rules-tip"><summary>ⓘ Где открыть</summary>Гараж → Контейнеры → Открыть</details>
        <h4>Шансы выпадения</h4><p className="cc-pool-disclosure">Моделей в контейнере — {pool.length} · {order.version===3?'Индивидуальные шансы':'Равные шансы'}</p>
        <ul>{pool.map(id => {
          const name = carById(id)?.name ?? id;
          return <li key={id}><Sprite folder="cars" id={id} name="" eager/>
            <span>{name}</span><b>{chance(collection,order.rarity,order.version,id)}</b></li>;
        })}</ul>
        {!oddsReady && <p role="alert">Шансы недоступны или неполны. Обнови коллекцию перед покупкой.</p>}
      </div>
      <footer>
        <button type="button" className="cc-action" onClick={onCancel}>Отмена</button>
        <button type="button" className="cc-action" disabled={!oddsReady} onClick={onBuy}>Купить за {price}</button>
      </footer>
    </div>
  </dialog>;
}

export function CarCollectionPreview({ initData,onBalance,onTickets,onBack,playMode=false,initialView='cars' }: {initialView?:'cars'|'containers';onTickets?:(count:number)=>void;playMode?:boolean;initData:string;onBalance:(coins:number)=>void;onBack:()=>void}) {
  const [view,setView]=useState<'cars'|'containers'>(playMode?'containers':initialView);
  const [activeBox,setActiveBox]=useState(0);
  const stakeActive=useRef(false);
  const panel=useRef<HTMLElement>(null);
  const track=useRef<HTMLDivElement>(null);
  function showBox(index:number){
    const target=Math.max(0,Math.min(containers.length-1,index));
    const el=track.current;
    if(el)el.scrollTo({left:el.clientWidth*target,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
    else setActiveBox(target);
  }
  function changeView(next:'cars'|'containers'){
    if(next===view)return;
    setView(next);setActiveBox(0);
    panel.current?.closest('.reference-app')?.scrollTo({top:0});
  }

  const key=purchaseKey(initData);
  const [coinPending,setCoinPending]=useState<CoinPurchase|null>(()=>readPending(key));
  const [confirm,setConfirm]=useState<Purchase|null>(null);
  const [notice,setNotice]=useState('');
  function remember(value:CoinPurchase|null){
    setCoinPending(value);
    try {if(key){if(value)localStorage.setItem(key,JSON.stringify(value));else localStorage.removeItem(key);}} catch {/* memory retry remains */}
  }

  const [collection,setCollection] = useState<Collection|null>(null);
  const [away,setAway]=useState('');
  const [marketCars,setMarketCars] = useState<MarketCar[]|null>(null);
  const [marketUnavailable,setMarketUnavailable] = useState(false);
  const [marketReload,setMarketReload] = useState(0);
  useEffect(()=>{
    let active=true;
    setMarketCars(null);setMarketUnavailable(false);
    if(!initData||!collection||view!=='cars') return;
    void (async()=>{
      try {
        const data:unknown=await marketApi(initData,'inventory');
        if(!Array.isArray(data))throw new Error('Некорректный список машин');
        if(active)setMarketCars(data as MarketCar[]);
      } catch {
        if(active)setMarketUnavailable(true);
      }
    })();
    return ()=>{active=false;};
  },[initData,collection,view,marketReload]);
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [reward,setReward] = useState<{carId:string;instanceId:string;rarity:CarRarity}|null>(null);
  const [compare,setCompare]=useState(false);
  const [tuningPreview,setTuningPreview]=useState(stock);
  const [attachments,setAttachments]=useState<AttachmentState|null>(null),[picker,setPicker]=useState<{model:string;instance?:string;mode:'details'|'sell'|'plates'|'tuning'|'race'|'performance'|'online'}|null>(null),[attachBusy,setAttachBusy]=useState(false),[attachLoading,setAttachLoading]=useState(false),[attachError,setAttachError]=useState(''),[attachSearch,setAttachSearch]=useState('');
  const attachLock=useRef(false),attachRequest=useRef(0);
  async function loadAttachments(){if(!initData||attachLock.current)return;const token=++attachRequest.current;setAttachLoading(true);try{const data=await gameApi<AttachmentState>(initData,'car_plate_state');if(token===attachRequest.current){setAttachments(data);setAttachError('');}}catch(e){if(token===attachRequest.current)setAttachError(e instanceof Error?e.message:'Не удалось загрузить номера');}finally{if(token===attachRequest.current)setAttachLoading(false);}}
  useEffect(()=>{if(initData&&collection&&view==='cars')void loadAttachments();return()=>{if(!attachLock.current)++attachRequest.current;};},[initData,collection,view,marketReload]);
  function openPicker(model:string,instance?:string,mode:'details'|'sell'|'plates'='plates'){setPicker({model,instance,mode});setAttachSearch('');setAttachError('');void loadAttachments();}
  async function sellCar(car:AttachedCar,name:string,expected:number){
    if(attachLock.current||attachLoading||car.is_listed||lock.current)return;
    attachLock.current=true;
    setAttachBusy(true);setAttachError('');setNotice('');
    try {
      const result=await marketApi(initData,'sell_car',{itemId:car.id,expected});
      onBalance(result.coins);
      setNotice(name+' продан · +'+result.amount.toLocaleString('ru-RU')+' ₽');
      setPicker(null);
      setAttachments(null);
      setCollection(old=>old?{...old,coins:result.coins,owned:{
        ...old.owned,[car.car_id]:Math.max(0,(old.owned[car.car_id]??1)-1)
      }}:old);
      void refresh();
    } catch(e) {
      setAttachError(e instanceof Error?e.message:'Не удалось продать автомобиль');
    } finally {
      attachLock.current=false;setAttachBusy(false);
    }
  }
  async function saveAttachment(carId:string,plateId:number|null){if(attachLock.current||attachLoading)return;attachLock.current=true;setAttachBusy(true);setAttachError('');try{const token=++attachRequest.current;const data=await gameApi<AttachmentState>(initData,'car_plate_set',{carId,plateId});if(token===attachRequest.current)setAttachments(data);setNotice(plateId===null?'Номер снят':'Номер установлен');setPicker(prev=>prev?{...prev,instance:carId,mode:'details'}:null);}catch(e){setAttachError(e instanceof Error?e.message:'Не удалось сохранить номер');}finally{attachLock.current=false;setAttachBusy(false);}}
  const [roll,setRoll] = useState<Roll|null>(null);
  const finishRoll=useRef<(()=>void)|null>(null);
  const [page,setPage]=useState(0);
  const [pending,setPending] = useState<{id:string;rarity:CarRarity;version?:number}|null>(null);
  const lock = useRef(false);
  const request = useRef(0);

  async function refresh() {
    if(lock.current || !initData) return;
    lock.current = true;
    const token = ++request.current;
    setBusy(true);setError('');
    try {
      const result = await gameApi<Collection>(initData,'car_collection',{catalogVersion:3});
      if(request.current===token) {setCollection(result);if(typeof result.coins==='number')onBalance(result.coins);}
    } catch(e) { if(request.current===token) setError(e instanceof Error?e.message:'Не удалось загрузить коллекцию'); }
    finally { if(request.current===token){lock.current=false;setBusy(false);} }
  }
  useEffect(()=>{
    lock.current=false;
    setCollection(null);setAttachments(null);setPicker(null);setPending(null);setReward(null);setRoll(null);setPage(0);setCoinPending(readPending(key));setConfirm(null);setNotice('');setBusy(false);
    void refresh();
    return ()=>{++request.current;lock.current=false;finishRoll.current?.();};
  },[initData]);

  async function openBox(box:{id:string;rarity:CarRarity;version?:number}) {
    if(lock.current || !initData) return;
    lock.current=true;
    const token=++request.current;
    setPending(box);setBusy(true);setError('');setReward(null);
    try {
      const result = await gameApi<OpenResult>(initData,'open_car_container',{containerId:box.id});
      if(request.current!==token) return;
      setCollection(old=>({...result.collection,coins:old?.coins,stars_enabled:old?.stars_enabled,purchase_version:old?.purchase_version}));
      setPending(null);
      const pool=result.pool?.length?result.pool:poolFor(collection,box.rarity,box.version??1);
      const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.classList.contains('n0merok-reduce-motion');
      const items=buildContainerReel(pool,result.car_id);
      if(!reduce&&!result.already_opened&&items){
        // Visual-only countdown; skipping never sends another request.
        await new Promise<void>(resolve=>{
          const done=()=>{window.clearTimeout(timer);finishRoll.current=null;resolve();};
          const timer=window.setTimeout(done,REEL_DURATION_MS+250);
          finishRoll.current=done;
          setRoll({items,winner:result.car_id,rarity:box.rarity});
        });
        if(request.current!==token)return;
        setRoll(null);
      }
      setReward({carId:result.car_id,instanceId:box.id,rarity:carById(result.car_id)?.rarity??box.rarity});
    } catch(e) {
      if(request.current===token) setError((e instanceof Error?e.message:'Не удалось открыть контейнер')+'. Повтори открытие того же контейнера.');
    } finally { if(request.current===token){lock.current=false;setBusy(false);} }
  }
  async function buyCoins(order:CoinPurchase){
    if(lock.current||!initData)return;
    lock.current=true;const token=++request.current;
    remember(order);setConfirm(null);setBusy(true);setError('');setNotice('');
    try {
      const result=await gameApi<CoinResult>(initData,'buy_car_container_coins',{rarity:order.rarity,requestId:order.id,catalogVersion:order.version??1});
      if(request.current!==token)return;
      if(!result.ok){remember(null);setError(result.error?.replace('Недостаточно монет','Недостаточно игровых рублей')??'Покупка отклонена');return;}
      setCollection(old=>({...result.collection,coins:result.coins,stars_enabled:old?.stars_enabled,purchase_version:old?.purchase_version}));
      onBalance(result.coins);remember(null);setNotice('Контейнер добавлен в инвентарь.');
    }catch(e){if(request.current===token)setError((e instanceof Error?e.message:'Ошибка покупки')+'. Повтори тот же запрос — повторного списания не будет.');}
    finally{if(request.current===token){lock.current=false;setBusy(false);}}
  }

  async function buyStars(rarity:CarRarity,version:number){
    if(lock.current||!initData||!collection?.stars_enabled)return;
    const tg=getTelegram();
    if(!tg||typeof tg.openInvoice!=='function'){setError('Открой игру в Telegram для оплаты Stars.');return;}
    lock.current=true;const token=++request.current;
    setConfirm(null);setBusy(true);setError('');setNotice('');
    try{
      const result=await gameApi<{invoice_url:string}>(initData,'car_create_invoice',{rarity,catalogVersion:version});
      if(request.current!==token)return;
      const status=await new Promise<string>(resolve=>tg.openInvoice(result.invoice_url,resolve));
      if(request.current!==token)return;
      setNotice(status==='paid'||status==='pending'?'Ожидаем подтверждение сервера. Если контейнер ещё не появился, обнови коллекцию.':status==='cancelled'?'Оплата отменена.':'Оплата не завершена.');
    }catch(e){if(request.current===token)setError(e instanceof Error?e.message:'Ошибка оплаты Stars');}
    finally{if(request.current===token){lock.current=false;setBusy(false);void refresh();}}
  }
  const [filter,setFilter] = useState<CarRarity|'all'>('all');
  const [collectionQuery,setCollectionQuery]=useState('');
  const [ownership,setOwnership]=useState<OwnershipFilter>('all');
  const [activeSet,setActiveSet]=useState('all');
  const catalog=collection?.catalog_version===3?allCars:collection?.catalog_version===2?[...cars,...newCars]:cars;
  const version=collection?.purchase_version===3?3:collection?.purchase_version===2?2:1;
  const selectedTier=containers[activeBox].rarity;
  const pool=poolFor(collection,selectedTier,version);
  const collected=pool.filter(id=>(collection?.owned[id]??0)>0).length;
  const stats=collectionStats(catalog,collection?.owned);
  const sets=collectionSets(catalog,collection?.owned);
  const visible=filterCars(catalog,collection?.owned,{query:collectionQuery,rarity:filter,ownership,set:activeSet});
  const pageCount=Math.max(1,Math.ceil(visible.length/8));
  const currentPage=Math.min(page,pageCount-1);
  const shown=visible.slice(currentPage*8,currentPage*8+8);
  const chooseFilter=(next:CarRarity|'all')=>{setFilter(next);setPage(0);};
  return <section ref={panel} className={view==='containers'?'cc-panel pit':'cc-panel'} aria-label="Каталог автомобилей">
    {roll&&<CarRoulette roll={roll} onSkip={()=>finishRoll.current?.()}/>}
    {playMode ? <div className="cc-heading">
      <h3>Контейнеры</h3>
      <button type="button" className="cc-back" disabled={busy} onClick={onBack}>Коллекция {collection?catalog.filter(c=>(collection.owned[c.id]??0)>0).length+' / '+catalog.length:''} ›</button>
    </div> : <>
    <div className="cc-screen-header"><h2>{view==='cars'?'Коллекция машин':'Контейнеры'}</h2></div>
    <div className="cc-tabs" role="group" aria-label="Раздел коллекции"><button type="button" disabled={busy} onClick={onBack}>Номера</button><button type="button" aria-pressed={view==='cars'} disabled={busy} onClick={()=>changeView('cars')}>Машины</button><button type="button" aria-pressed={view==='containers'} disabled={busy} onClick={()=>changeView('containers')}>Контейнеры</button></div>
    </>}
    {notice && <p className="cc-note" role="status">{notice}</p>}
    {coinPending && !busy && <button className="cc-action" type="button" onClick={()=>void buyCoins(coinPending)}>Проверить / повторить покупку за игровые рубли</button>}
    {confirm && collection && <PurchaseDialog order={confirm} collection={collection}
      onCancel={()=>setConfirm(null)}
      onBuy={()=>{
        if(confirm.currency==='coins') void buyCoins({rarity:confirm.rarity,id:crypto.randomUUID(),version:confirm.version});
        else void buyStars(confirm.rarity,confirm.version);
      }}/>}
    {busy && <p className="cc-note" role="status">Загрузка…</p>}
    {error && <p className="cc-error" role="alert">{error}</p>}
    {!initData && <p className="cc-note">Открой игру через Telegram для доступа к коллекции.</p>}
    {(error||view==='containers'&&(!playMode||notice))&&<button className="cc-refresh" type="button" disabled={busy||!initData||!!pending} onClick={()=>void refresh()}>↻ Обновить</button>}
    {pending && !busy && <button className="cc-action" type="button" onClick={()=>void openBox(pending)}>Повторить открытие</button>}
    {reward&&<CarDialog label="Получена машина" drop onDismiss={()=>setReward(null)}><section className="cp-drop cp-modal-drop" style={{'--cp-tone':tiers[reward.rarity].color} as CSSProperties}><small className="cp-kicker">КОНТЕЙНЕР ОТКРЫТ</small><span className="cp-tier">{tiers[reward.rarity].label}</span><div className="cp-drop-visual"><div className="cp-rays"/><div className="showroom-lights" aria-hidden="true"><i/><i/></div><CarWithPlate id={reward.carId} name={carById(reward.carId)?.name??reward.carId}/></div><h3>{carById(reward.carId)?.name??reward.carId}</h3><span className="cp-added">✓ Автомобиль в коллекции</span><button type="button" className="cp-gold" onClick={()=>{openPicker(reward.carId,reward.instanceId);setReward(null);}}>Установить номер</button><div className="cp-actions"><button type="button" onClick={()=>{setReward(null);if(playMode)onBack();else changeView('cars');}}>В автопарк</button><button type="button" onClick={()=>setReward(null)}>Продолжить</button></div></section></CarDialog>}
    {view==='cars' ? <>
      {initData&&<Expeditions key={initData} initData={initData} units={attachments?.cars}
        nameOf={id=>carById(id)?.name??id} lockCar={setAway} reload={()=>setMarketReload(v=>v+1)}
        paid={(coins,tickets)=>{onBalance(coins);onTickets?.(tickets);void refresh();}}/>}
      {marketUnavailable&&<p className="cc-note">Выставить на рынок пока нельзя. <button className="cc-refresh" type="button" onClick={()=>setMarketReload(n=>n+1)}>Повторить</button></p>}<div className="cc-collection-overview">
      <div className="cc-collection-stats"><div><small>Моделей</small><b>{collection?stats.models+' / '+stats.available:'—'}</b></div><div><small>Экземпляров</small><b>{collection?stats.total:'—'}</b></div><div><small>Дубликатов</small><b>{collection?stats.duplicates:'—'}</b></div></div>
      {collection&&<><div className="cc-set-track" role="progressbar" aria-label="Прогресс коллекции" aria-valuemin={0} aria-valuemax={100} aria-valuenow={stats.percent}><i style={{width:stats.percent+'%'}}/></div><details className="cc-sets"><summary>Комплекты · {activeSet==='all'?sets.filter(s=>s.models===s.available).length+' из '+sets.length:sets.find(s=>s.id===activeSet)?.name}</summary><div className="cc-set-list" aria-label="Тематические комплекты">{sets.map(set=><button type="button" key={set.id} aria-pressed={activeSet===set.id} onClick={()=>{setActiveSet(activeSet===set.id?'all':set.id);setPage(0);}}><strong>{set.name}</strong><small>{set.models} / {set.available}{set.models===set.available?' · Собрано':''}</small><div className="cc-set-track" aria-hidden="true"><i style={{width:set.percent+'%'}}/></div></button>)}</div></details></>}
      <input type="search" className="cc-collection-search" aria-label="Поиск автомобиля" placeholder="Поиск: BMW, Supra, R34…" maxLength={100} value={collectionQuery} onChange={e=>{setCollectionQuery(e.target.value);setPage(0);}}/>
      <div className="cc-ownership" aria-label="Наличие автомобилей">{([['all','Все'],['owned','Мои'],['missing','Не получены'],['duplicates','Дубликаты']] as [OwnershipFilter,string][]).map(([id,label])=><button type="button" key={id} disabled={!collection&&id!=='all'} aria-pressed={ownership===id} onClick={()=>{setOwnership(id);setPage(0);}}>{label}</button>)}</div>
      <div className="cc-collection-meta"><span>Найдено: {visible.length} из {catalog.length}</span><button type="button" onClick={()=>{setCollectionQuery('');setOwnership('all');setActiveSet('all');setFilter('all');setPage(0);}}>Сбросить</button></div>
    </div>
    <div className="cc-filters" aria-label="Редкость автомобилей">
      <button type="button" aria-pressed={filter==='all'} onClick={()=>chooseFilter('all')}>Все</button>
      {(Object.keys(tiers) as CarRarity[]).map(r=><button type="button" key={r} aria-pressed={filter===r} onClick={()=>chooseFilter(r)}>{tiers[r].label}</button>)}
    </div>
    {!shown.length&&<p className="cc-note">Нет автомобилей по выбранным фильтрам.</p>}
    <div className="cc-grid cc-car-grid">{shown.map(car=>{const owned=marketCars?.filter(item=>item.car_id===car.id)??[];const listed=owned.filter(item=>item.is_listed).length;const instances=attachments?.cars.filter(item=>item.car_id===car.id)??[];const decorated=instances.find(item=>item.plate&&!item.is_listed)??instances.find(item=>!item.is_listed)??instances[0];const available=owned.find(item=>item.id!==away&&!item.is_listed&&(!decorated||item.id===decorated.id));return <article key={car.id} className="cc-card" style={{borderColor:tiers[car.rarity].color,"--car-accent":tiers[car.rarity].color} as CSSProperties}>
      {collection&&<span className="car-count" aria-label={'Экземпляров: '+(collection.owned[car.id]??0)}>{collection.owned[car.id]?'×'+collection.owned[car.id]:'—'}</span>}
      <button type="button" className={'cp-inspect-button'+(collection&&!collection.owned[car.id]?' cp-inspect-locked':'')} aria-label={'Посмотреть '+car.name} disabled={busy} onClick={()=>openPicker(car.id,decorated?.id,'details')}><CarWithPlate id={car.id} name={car.name} plate={decorated?.plate} kind={decorated?.plate_kind} look={decorated?.build?.look}/><b>{car.name}</b></button>{decorated?.plate&&<small className="cp-assigned-caption">{decorated.plate}</small>}<small style={{color:tiers[car.rarity].color}}>{tiers[car.rarity].label}{(collection?.catalog_version??1)>=2&&legacyLegendary(car.id)?' · архив':''}</small>
      {listed>0&&<small>На рынке: ×{listed}</small>}
      <div className="cp-card-actions">
      {!!collection?.owned[car.id]&&<button type="button" className="cp-attach-button" disabled={busy} onClick={()=>openPicker(car.id,decorated?.id)}>Номер</button>}
      {decorated?.id===away&&<small>В экспедиции</small>}
      {decorated&&decorated.id!==away&&!decorated.is_listed&&<button type="button" className="cp-sale" disabled={busy} onClick={()=>openPicker(car.id,decorated.id,'sell')}>Продать</button>}
      </div>
      {available&&!busy&&<MarketSellButton key={available.id} initData={initData} itemType="car" itemId={available.id} itemName={car.name} className="cc-action" onListed={()=>{setMarketCars(prev=>prev?.map(item=>item.id===available.id?{...item,is_listed:true}:item)??null);void loadAttachments();}}/>}
    </article>})}</div>
    {pageCount>1&&<div className="cc-page-nav"><button type="button" className="cc-refresh" aria-label="Предыдущая страница машин" disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>‹</button><small>{currentPage+1} / {pageCount}</small><button type="button" className="cc-refresh" aria-label="Следующая страница машин" disabled={currentPage===pageCount-1} onClick={()=>setPage(currentPage+1)}>›</button></div>}
    </> : <>
    <div className="pit-tiers" role="group" aria-label="Редкость контейнера">
      {containers.map((b,i)=><button type="button" key={b.id} data-tier={b.rarity} aria-pressed={i===activeBox} onClick={()=>showBox(i)}>{tiers[b.rarity].label}</button>)}
    </div>
    <div className="cc-carousel" ref={track} onScroll={e=>{const el=e.currentTarget;if(el.clientWidth)setActiveBox(Math.max(0,Math.min(containers.length-1,Math.round(el.scrollLeft/el.clientWidth))));}}>{containers.map((box,i)=>{

      const count=collection?entriesFor(collection,box.rarity).reduce((n,b)=>n+b.count,0):0;
      return <div className="cc-slide" key={box.id} data-tier={box.rarity}>
      <article className="cc-card cc-box-card" style={{borderColor:tiers[box.rarity].color}}>
        <div className="pit-stage">
          <button type="button" aria-label="Предыдущий контейнер" disabled={i===0} onClick={()=>showBox(i-1)}>‹</button>
          <Sprite folder="containers" id={box.id} name={box.name} eager={i===0}/>
          <button type="button" aria-label="Следующий контейнер" disabled={i===containers.length-1} onClick={()=>showBox(i+1)}>›</button>
        </div>
        <h4>{box.name}</h4>
        {collection && <small className="pit-count">В наличии: {count}</small>}
      <div className="cc-buy-row">
      <button className="cc-action" type="button" disabled={busy||!!pending||!!coinPending||!!confirm||!collection||typeof collection.coins!=='number'||collection.coins<tiers[box.rarity].coins} onClick={()=>setConfirm({rarity:box.rarity,currency:'coins',version})}>Купить · {tiers[box.rarity].coins.toLocaleString('ru-RU')} ₽</button>
      {collection?.stars_enabled&&<button className="cc-action" type="button" disabled={busy||!!pending||!!coinPending||!!confirm||!collection?.stars_enabled} onClick={()=>setConfirm({rarity:box.rarity,currency:'stars',version})}>⭐ {tiers[box.rarity].stars} Stars</button>}
      </div>
      {entriesFor(collection,box.rarity).map(entry=><div className="cc-inventory-open" key={entry.next_id}>
        {(entry.pool_version??1)<version&&<details className="cc-legacy-pool"><summary>Ранее купленный контейнер · шансы</summary><ul>{poolFor(collection,box.rarity,entry.pool_version??1).map(id=><li key={id}><span>{carById(id)?.name??id}</span><b>{chance(collection,box.rarity,entry.pool_version??1,id)}</b></li>)}</ul>{!poolFor(collection,box.rarity,entry.pool_version??1).length&&<p>Шансы недоступны.</p>}</details>}
        <button className="cc-action" type="button" disabled={busy||!!pending||!!coinPending||!!confirm} onClick={()=>void openBox({id:entry.next_id,rarity:entry.rarity,version:entry.pool_version??1})}>Открыть{(entry.pool_version??1)<version?' старый':''} · {entry.count}</button>
      </div>)}
      </article>
      </div>})}</div>
      {collection && pool.length>0 && <div className="pit-pool" data-tier={selectedTier}>
        <div className="pit-title"><h4>Что внутри</h4><span aria-live="polite">Собрано {collected} из {pool.length}</span></div>
        <div className="cc-set-track" aria-hidden="true"><i style={{width:100*collected/pool.length+'%'}}/></div>
        <div className="pit-grid">{pool.map(id=><div key={id} className="pit-model" data-owned={!!collection.owned[id]}>
          <Sprite folder="cars" id={id} name={carById(id)?.name??id}/>
          <span>{carById(id)?.name??id}</span>
          <small style={{color:'var(--tone)',fontSize:12,fontWeight:700,marginTop:4}}>{chance(collection,selectedTier,version,id)}</small>
          {!!collection?.owned[id] && <b aria-label="В коллекции">✓</b>}
        </div>)}</div>
      </div>}
    <p className="cc-note pit-note">Выпадает одна машина. Возможны повторы.{collection?.stars_enabled?' Поддержка: /paysupport':''}</p></>}
  {picker&&(()=>{
   const model=carById(picker.model);
   const name=model?.name??picker.model;
   const rarity=model?.rarity??'common';
   const instances=attachments?.cars.filter(c=>c.car_id===picker.model)??[];
   const current=picker.instance?instances.find(c=>c.id===picker.instance):instances.find(c=>c.plate&&!c.is_listed)??instances.find(c=>!c.is_listed)??instances[0];
   const sync=(build:Build)=>{
    onBalance(build.coins);
    setAttachments(old=>old?{...old,cars:old.cars.map(c=>c.id===current?.id?{...c,build}:c)}:old);
   };
   if(picker.mode==='online'&&current&&!current.is_listed&&model){
    const back=()=>{
     if(stakeActive.current&&!window.confirm('Выйти из гонки? После начала отсчёта соперник получит весь банк.'))return;
     setPicker({...picker,mode:'details' as const});
    };
    return <CarDialog label="Гонка онлайн" onDismiss={back}><OnlineDrag stakeActive={stakeActive} onBalance={onBalance} unit={current} initData={initData} modelName={id=>carById(id)?.name??id} back={back}/></CarDialog>;
   }
   if(picker.mode==='performance'&&current&&!current.is_listed&&model){
    const back=()=>setPicker({...picker,mode:'details' as const});
    return <CarDialog label="Технический тюнинг" onDismiss={back}>
     <PerformanceShop initData={initData} sync={sync} key={current.id} model={model} unit={current} back={back} start={()=>setPicker({...picker,mode:'race'})}/>
    </CarDialog>;
   }
   if(picker.mode==='race'&&current&&!current.is_listed&&model){
    const rival=allCars.find(c=>c.rarity===model.rarity&&c.id!==model.id)??model;
    const back=()=>setPicker({...picker,mode:'details' as const});
    return <CarDialog label="Уличные гонки" onDismiss={back}><DragRace initData={initData} sync={sync} car={model} unit={current} rival={rival} back={back}/></CarDialog>;
   }
   const count=collection?.owned[picker.model]??instances.length;
   const choices=(attachments?.plates??[]).filter(p=>(!p.attached_car||p.attached_car===current?.id)&&p.plate.toUpperCase().includes(attachSearch.trim().toUpperCase()));
   const selling=picker.mode==='sell';
   const percent=current?.rarity==='common'?35:current?.rarity==='rare'?32:30;
   const offer=current?Math.floor(tiers[current.rarity].coins*percent/100):0;
   const changing=picker.mode==='plates';
   const tuning=picker.mode==='tuning';
   const appearance=tuning?tuningPreview:current?.build?.look??stock;
   const blocked=attachBusy||attachLoading;
   return <CarDialog label={tuning?'Мастерская':changing?'Установка номера':name} busy={attachBusy} onDismiss={()=>setPicker(null)}>
    <section className="cp-vehicle-panel" style={{'--cp-tone':tiers[rarity].color} as CSSProperties}>
     <header className="cp-vehicle-heading"><div><small>{selling?'ПРОДАЖА АВТОМОБИЛЯ':tuning?'МАСТЕРСКАЯ':changing?'ПЕРСОНАЛИЗАЦИЯ':'КОЛЛЕКЦИЯ АВТОМОБИЛЕЙ'}</small><h3>{name}</h3></div>{tuning&&<button className="tw-compare" type="button" aria-pressed={compare} onClick={()=>setCompare(!compare)}>{compare?'Тюнинг':'Оригинал'}</button>}<button type="button" className="cp-close" disabled={attachBusy} onClick={()=>setPicker(null)} aria-label="Закрыть">×</button></header>
     <div className="cp-vehicle-stage"><CarWithPlate id={picker.model} name={name} plate={current?.plate} kind={current?.plate_kind} look={tuning&&compare?undefined:appearance}/>
      </div>
     <div className="cp-vehicle-meta"><span className="cp-vehicle-rarity"><i/>{tiers[rarity].label}</span><span>{count?'В коллекции ×'+count:'Не получена'}</span></div>
     {!tuning&&instances.length>1&&<label className="cp-instance-label">Экземпляр автомобиля<select value={current?.id??''} disabled={blocked} onChange={e=>{setAttachError('');setPicker({...picker,instance:e.target.value});}}><option value="" disabled>Выбери машину</option>{instances.map((c,i)=><option key={c.id} value={c.id}>Машина {i+1}{c.plate?' · '+c.plate:''}{c.is_listed?' · на рынке':''}</option>)}</select></label>}
     <div className="cp-vehicle-scroll" key={picker.mode}>
     {selling?<div className="cp-vehicle-controls cp-offer">
       {blocked?<p role="status">{attachBusy?'Продаём…':'Проверяем машину…'}</p>:!current||current.is_listed?
         <p>Экземпляр недоступен для продажи.</p>:<>
         <strong>Выкуп · {offer.toLocaleString('ru-RU')} ₽</strong>
         <p>{percent}% цены контейнера. Продажа необратима. Тюнинг и стайлинг останутся на проданной машине.</p>
         {current.plate&&<p>Номер {current.plate} останется в гараже.</p>}
       </>}
       <div className="cp-actions">
         <button className="cp-secondary" type="button" disabled={attachBusy} onClick={()=>{setAttachError('');setPicker({...picker,mode:'details'});}}>Отмена</button>
         <button className="cp-gold" type="button" disabled={blocked||!current||current.is_listed||!!attachError} onClick={()=>current&&void sellCar(current,name,offer)}>Подтвердить</button>
       </div>
     </div>:tuning?<Workshop initData={initData} sync={sync} owned={current?.build?.owned??[]} id={current&&!current.is_listed&&!blocked?current.id:undefined} draft={tuningPreview} change={v=>{setCompare(false);setTuningPreview(v);}} close={ok=>{if(ok)setNotice('Тюнинг сохранён');setPicker({...picker,mode:'details'});}}/>:changing?<div className="cp-vehicle-controls">
      <div className="cp-mounted-status"><span>Установленный номер</span><strong>{current?.plate??'Без номера'}</strong></div>
      {current?.plate&&<button type="button" className="cp-secondary" disabled={blocked} onClick={()=>void saveAttachment(current.id,null)}>Снять номер</button>}
      {current&&!current.is_listed&&<><input value={attachSearch} onChange={e=>setAttachSearch(e.target.value)} placeholder="Найти номер" aria-label="Найти номер"/><div className="cp-choices">{choices.map(p=><button type="button" key={p.id} disabled={blocked} aria-pressed={p.id===current.plate_id} onClick={()=>void saveAttachment(current.id,p.id)}><div className="cp-face"><CompactGaragePlate plate={p.plate} kind={p.plate_kind}/></div><span>{Number(p.reward).toLocaleString('ru-RU')} ₽</span><i>{p.id===current.plate_id?'✓':'›'}</i></button>)}</div>{!choices.length&&!attachLoading&&<p>Нет свободных номеров в гараже.</p>}</>}
      {current?.id===away&&<p>Машина в экспедиции</p>}
      {current?.is_listed&&<p>Сначала сними автомобиль с рынка, чтобы установить номер.</p>}
      {!current&&!attachLoading&&<p>Автомобиль недоступен для установки номера.</p>}
      <p>Один номер на одну машину. При продаже или передаче номер автоматически снимается.</p>
      <button type="button" className="cp-secondary" disabled={attachBusy} onClick={()=>setPicker({...picker,instance:current?.id??picker.instance,mode:'details'})}>‹ К автомобилю</button>
     </div>:<div className="cp-vehicle-controls">
      {appearance.rim>0&&<div className="tw-wheel"><Wheel index={appearance.rim}/>Выбранные диски</div>}
      <div className="cp-description"><h4>Об автомобиле</h4><p>{carDescriptions[picker.model]??'Коллекционная модель из автомобильных контейнеров N0MEROK.'}</p></div>
      <div className="cp-mounted-status"><span>Номер автомобиля</span><strong>{current?.plate??'Не установлен'}</strong></div>
      {current?.plate&&<div className="cp-detail-plate"><CompactGaragePlate plate={current.plate} kind={current.plate_kind??undefined}/></div>}
      <div className="cp-actions">
      {current&&current.id!==away&&!current.is_listed&&<button type="button" className="dr402-enter" disabled={blocked} onClick={()=>setPicker({...picker,instance:current.id,mode:'race'})}>Тренировка</button>}
      {current&&current.id!==away&&!current.is_listed&&<button type="button" className="dr402-enter" disabled={blocked} onClick={()=>setPicker({...picker,instance:current.id,mode:'online'})}>Гонка 1 на 1</button>}
      {current&&!current.is_listed&&<button type="button" className="cp-secondary" disabled={blocked} onClick={()=>setPicker({...picker,instance:current.id,mode:'performance'})}>Тюнинг</button>}
      {count>0&&<button type="button" className="cp-gold" disabled={blocked||!current||current.is_listed} onClick={()=>{setAttachSearch('');setPicker({...picker,instance:current?.id??picker.instance,mode:'plates'});}}>{current?.plate?'Сменить номер':'Поставить номер'}</button>}
      {current&&!current.is_listed&&<button type="button" className="cp-secondary" disabled={blocked} onClick={()=>{setCompare(false);setTuningPreview({...stock,...current.build?.look});setPicker({...picker,instance:current.id,mode:'tuning'});}}>Стайлинг</button>}
      {current&&current.id!==away&&!current.is_listed&&<button type="button" className="cp-sale" disabled={blocked} onClick={()=>setPicker({...picker,instance:current.id,mode:'sell'})}>Продать</button>}
      </div>
      {!count&&<p>Открой автомобиль в контейнере, чтобы добавить его в коллекцию.</p>}
      {current?.id===away&&<p>Машина в экспедиции</p>}
      {current?.is_listed&&<p>Автомобиль выставлен на рынке.</p>}
      {count>0&&!current&&!attachLoading&&<p>Данные экземпляра недоступны. <button type="button" className="cp-secondary" onClick={()=>void loadAttachments()}>Обновить</button></p>}
     </div>}
     {attachLoading&&<p className="cp-loading" role="status">Обновляем коллекцию…</p>}
     {attachError&&<p className="cp-dialog-error" role="alert">{attachError} <button type="button" className="cp-secondary" disabled={attachBusy} onClick={()=>void loadAttachments()}>Повторить</button></p>}
     </div>
    </section>
   </CarDialog>;
  })()}
  </section>;
}

export function RaceShortcut({initData,onBalance,close,containers}:{
 initData:string;onBalance:(coins:number)=>void;close:()=>void;containers:()=>void;
}){
 const [cars,setCars]=useState<AttachedCar[]|null>(null);
 const [index,select]=useState(0);
 const [error,setError]=useState(false);
 const [attempt,retry]=useState(0);
 const stakeActive=useRef(false);
 useEffect(()=>{
  let active=true;
  setError(false);
  gameApi<AttachmentState>(initData,'car_plate_state').then(data=>{
   if(active)setCars(data.cars.filter(car=>!car.is_listed&&carById(car.car_id)));
  }).catch(()=>{if(active)setError(true);});
  return()=>{active=false;};
 },[initData,attempt]);
 function back(){
  if(!stakeActive.current||window.confirm('Выйти из гонки? После начала отсчёта соперник получит весь банк.'))close();
 }
 const car=cars?.[index];
 return <CarDialog label="Гонка онлайн" onDismiss={back}>
  {car&&cars?<OnlineDrag key={car.id} unit={car} modelName={id=>carById(id)?.name??id}
   initData={initData} onBalance={onBalance} stakeActive={stakeActive} back={back}
   carPicker={<select className="dr-car-choice" aria-label="Машина для гонки" value={index} onChange={e=>select(Number(e.target.value))}>
    {cars.map((c,i)=><option key={c.id} value={i}>{i+1}. {carById(c.car_id)?.name} {c.plate??''}</option>)}
   </select>}/>:
   <section className="dr402 dr-stakes">
    <header><h3>Гонка онлайн</h3><button type="button" aria-label="Закрыть" className="cp-close" onClick={back}>×</button></header>
    <p role="status">{error?'Не удалось загрузить машины.':cars?'Для гонки нужна машина, которая не выставлена на продажу.':'Загружаем машины…'}</p>
    {(error||cars)&&<button type="button" className="dr402-go" onClick={error?()=>retry(n=>n+1):containers}><span>{error?'Повторить':'К контейнерам'}</span></button>}
   </section>}
 </CarDialog>;
}

/// <reference types="vite/client" />
import { useEffect, useRef, useState } from 'react';
import { gameApi } from '../lib/gameApi';
import './CarCollectionPreview.css';

type CarRarity = 'common' | 'rare' | 'epic' | 'legendary';
const tiers: Record<CarRarity, {label: string; color: string; chance: number}> = {
  common: {label: 'Обычный', color: '#8899a6', chance: 65},
  rare: {label: 'Редкий', color: '#00aaff', chance: 25},
  epic: {label: 'Эпический', color: '#aa55ff', chance: 8},
  legendary: {label: 'Легендарный', color: '#ffaa00', chance: 2},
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
const containers: {id:string; name:string; rarity:CarRarity}[] = [
  {id:'toolbox_common',name:'Ящик для инструментов',rarity:'common'},
  {id:'garage_box_rare',name:'Гаражный бокс',rarity:'rare'},
  {id:'trailer_epic',name:'Автомобильный трейлер',rarity:'epic'},
  {id:'vault_legendary',name:'Автомобильный сейф',rarity:'legendary'},
];

function Sprite({folder,id,name}:{folder:'cars'|'containers';id:string;name:string}) {
  const [failed,setFailed] = useState(false);
  return <div className="cc-sprite">
    {failed ? <span className="cc-fallback" role="img" aria-label={name}>{folder==='cars'?'🚘':'📦'}</span>
      : <img src={import.meta.env.BASE_URL+'assets/'+folder+'/'+id+'.png'} alt={name} width={512} height={512} loading="lazy" decoding="async" onError={()=>setFailed(true)} />}
  </div>;
}

type Collection = { progress: number; owned: Record<string, number>; boxes: {rarity: CarRarity; count: number; next_id: string}[] };
type OpenResult = { ok: boolean; car_id: string; already_opened: boolean; collection: Collection };

export function CarCollectionPreview({ initData }: {initData: string}) {
  const [collection,setCollection] = useState<Collection|null>(null);
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [reward,setReward] = useState<string|null>(null);
  const [pending,setPending] = useState<{id:string;rarity:CarRarity}|null>(null);
  const lock = useRef(false);
  const request = useRef(0);

  async function refresh() {
    if(lock.current || !initData) return;
    lock.current = true;
    const token = ++request.current;
    setBusy(true);setError('');
    try {
      const result = await gameApi<Collection>(initData,'car_collection');
      if(request.current===token) setCollection(result);
    } catch(e) { if(request.current===token) setError(e instanceof Error?e.message:'Не удалось загрузить коллекцию'); }
    finally { if(request.current===token){lock.current=false;setBusy(false);} }
  }
  useEffect(()=>{
    lock.current=false;
    setCollection(null);setPending(null);setReward(null);
    void refresh();
    return ()=>{++request.current;lock.current=false;};
  },[initData]);

  async function openBox(box:{id:string;rarity:CarRarity}) {
    if(lock.current || !initData) return;
    lock.current=true;
    const token=++request.current;
    setPending(box);setBusy(true);setError('');setReward(null);
    try {
      const result = await gameApi<OpenResult>(initData,'open_car_container',{containerId:box.id});
      if(request.current!==token) return;
      setCollection(result.collection);setReward(result.car_id);setPending(null);
    } catch(e) {
      if(request.current===token) setError((e instanceof Error?e.message:'Не удалось открыть контейнер')+'. Повтори открытие того же контейнера.');
    } finally { if(request.current===token){lock.current=false;setBusy(false);} }
  }
  const [filter,setFilter] = useState<CarRarity|'all'>('all');
  const visible = cars.filter(car=>filter==='all'||car.rarity===filter);
  return <section className="cc-panel" aria-label="Каталог автомобилей">
    <div className="cc-heading"><h3>Коллекция автомобилей</h3><span>{collection ? cars.filter(c=>(collection.owned[c.id]??0)>0).length : '—'} / {cars.length}</span></div>
    <p className="cc-note">За каждые 10 новых генераций получай один контейнер. Коллекция сохраняется за Telegram-аккаунтом.</p>
    <div className="cc-progress" aria-label="Прогресс до контейнера"><span style={{width:((collection?.progress??0)*10)+'%'}} /></div>
    <p className="cc-note">{collection ? collection.progress+'/10 генераций' : 'Прогресс пока недоступен'}</p>
    {busy && <p className="cc-note" role="status">Загрузка…</p>}
    {error && <p className="cc-error" role="alert">{error}</p>}
    {!initData && <p className="cc-note">Открой игру через Telegram для доступа к коллекции.</p>}
    <button className="cc-action" type="button" disabled={busy||!initData||!!pending} onClick={()=>void refresh()}>Обновить коллекцию</button>
    {pending && !busy && <button className="cc-action" type="button" onClick={()=>void openBox(pending)}>Повторить открытие</button>}
    {reward && <div className="cc-reward" role="status"><Sprite folder="cars" id={reward} name={cars.find(c=>c.id===reward)?.name??reward}/><b>Получена машина: {cars.find(c=>c.id===reward)?.name??reward}</b></div>}
    <div className="cc-filters" aria-label="Редкость автомобилей">
      <button type="button" aria-pressed={filter==='all'} onClick={()=>setFilter('all')}>Все</button>
      {(Object.keys(tiers) as CarRarity[]).map(r=><button type="button" key={r} aria-pressed={filter===r} onClick={()=>setFilter(r)}>{tiers[r].label}</button>)}
    </div>
    <div className="cc-grid">{visible.map(car=><article key={car.id} className="cc-card" style={{borderColor:tiers[car.rarity].color}}>
      <div className={collection && !collection.owned[car.id]?'cc-locked':''}><Sprite folder="cars" id={car.id} name={car.name}/></div>
      <h4>{car.name}</h4><small style={{color:tiers[car.rarity].color}}>{tiers[car.rarity].label}</small><small>{collection ? (collection.owned[car.id] ? 'В коллекции: ×'+collection.owned[car.id] : 'Не получена') : '—'}</small>
    </article>)}</div>
    <div className="cc-heading"><h3>Контейнеры</h3><span>4 типа</span></div>
    <div className="cc-grid">{containers.map(box=><article className="cc-card" key={box.id} style={{borderColor:tiers[box.rarity].color}}>
      <Sprite folder="containers" id={box.id} name={box.name}/><h4>{box.name}</h4>
      <small style={{color:tiers[box.rarity].color}}>{tiers[box.rarity].label} · {tiers[box.rarity].chance}%</small>
      <small>Доступно: {collection?.boxes.find(b=>b.rarity===box.rarity)?.count??'—'}</small>
      <button className="cc-action" type="button" disabled={busy||!!pending||!collection?.boxes.find(b=>b.rarity===box.rarity)?.next_id} onClick={()=>{const entry=collection?.boxes.find(b=>b.rarity===box.rarity);if(entry)void openBox({id:entry.next_id,rarity:entry.rarity});}}>Открыть</button>
    </article>)}</div>
    <p className="cc-note">Шансы выдачи контейнеров: 65/25/8/2%. Каждый контейнер содержит одну из двух машин своего уровня с равными шансами.</p>
  </section>;
}

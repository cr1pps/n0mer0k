/// <reference types="vite/client" />
import { useState } from 'react';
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

export function CarCollectionPreview() {
  const [filter,setFilter] = useState<CarRarity|'all'>('all');
  const visible = cars.filter(car=>filter==='all'||car.rarity===filter);
  return <section className="cc-panel" aria-label="Каталог автомобилей">
    <div className="cc-heading"><h3>Коллекция автомобилей</h3><span>{cars.length} моделей</span></div>
    <p className="cc-note">Предпросмотр каталога. Получение машин и открытие контейнеров пока недоступны.</p>
    <div className="cc-filters" aria-label="Редкость автомобилей">
      <button type="button" aria-pressed={filter==='all'} onClick={()=>setFilter('all')}>Все</button>
      {(Object.keys(tiers) as CarRarity[]).map(r=><button type="button" key={r} aria-pressed={filter===r} onClick={()=>setFilter(r)}>{tiers[r].label}</button>)}
    </div>
    <div className="cc-grid">{visible.map(car=><article key={car.id} className="cc-card" style={{borderColor:tiers[car.rarity].color}}>
      <Sprite folder="cars" id={car.id} name={car.name}/>
      <h4>{car.name}</h4><small style={{color:tiers[car.rarity].color}}>{tiers[car.rarity].label}</small>
    </article>)}</div>
    <div className="cc-heading"><h3>Контейнеры</h3><span>4 типа</span></div>
    <div className="cc-grid">{containers.map(box=><article className="cc-card" key={box.id} style={{borderColor:tiers[box.rarity].color}}>
      <Sprite folder="containers" id={box.id} name={box.name}/><h4>{box.name}</h4>
      <small style={{color:tiers[box.rarity].color}}>{tiers[box.rarity].label} · {tiers[box.rarity].chance}%*</small>
    </article>)}</div>
    <p className="cc-note">* Предварительные шансы выдачи контейнеров; серверная механика ещё не подключена.</p>
  </section>;
}

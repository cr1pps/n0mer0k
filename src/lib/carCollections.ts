export type CollectionCar={id:string;name:string;rarity:string};
export type OwnershipFilter='all'|'owned'|'missing'|'duplicates';
export const CAR_SETS=[
 {id:'japan',name:'Японская классика',ids:['toyota_supra_mk4','nissan_skyline_r34','honda_nsx_na1','mazda_rx_7_fd','mazda_mx5_na','toyota_mark_ii_jzx90','honda_civic_ek9']},
 {id:'germany',name:'Немецкие легенды',ids:['bmw_e30','bmw_e34','bmw_m3_e46','bmw_m5_f90','mercedes_w124','mercedes_benz_w140','audi_rs2','audi_rs6_c8']},
 {id:'italy',name:'Итальянские суперкары',ids:['ferrari_f40','ferrari_laferrari','lamborghini_huracan','lamborghini_countach','lamborghini_miura','pagani_zonda']},
 {id:'lada',name:'Отечественная классика',ids:['lada_niva','lada_granta','lada_vesta','lada_2107','lada_kalina','uaz_bukhanka']},
] as const;
export function ownedCount(owned:Record<string,number>|undefined,id:string){
 const count=owned?.[id];return typeof count==='number'&&Number.isSafeInteger(count)&&count>0?count:0;
}
export function collectionStats(catalog:readonly CollectionCar[],owned:Record<string,number>|undefined){
 const unique=[...new Set(catalog.map(c=>c.id))];
 const models=unique.filter(id=>ownedCount(owned,id)>0).length;
 const total=unique.reduce((n,id)=>n+ownedCount(owned,id),0);
 return {models,total,duplicates:total-models,available:unique.length,percent:unique.length?Math.round(models/unique.length*100):0};
}
export function collectionSets(catalog:readonly CollectionCar[],owned:Record<string,number>|undefined){
 return CAR_SETS.map(set=>{const cars=catalog.filter(c=>(set.ids as readonly string[]).includes(c.id));return {id:set.id,name:set.name,...collectionStats(cars,owned)};}).filter(set=>set.available>0);
}
function normalize(value:string){return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N}]/gu,'');}
export function filterCars<T extends CollectionCar>(catalog:readonly T[],owned:Record<string,number>|undefined,filters:{query:string;rarity:string;ownership:OwnershipFilter;set:string}):T[]{
 const query=normalize(filters.query);const set=CAR_SETS.find(s=>s.id===filters.set);
 return catalog.filter(car=>{
  if(filters.rarity!=='all'&&car.rarity!==filters.rarity)return false;
  if(set&&!(set.ids as readonly string[]).includes(car.id))return false;
  if(filters.ownership!=='all'&&!owned)return false;
  const count=ownedCount(owned,car.id);
  if(filters.ownership==='owned'&&count===0||filters.ownership==='missing'&&count!==0||filters.ownership==='duplicates'&&count<2)return false;
  return !query||normalize(car.name).includes(query)||normalize(car.id).includes(query);
 });
}

import { PLATE_RARITY_ORDER, type PlateRarity } from '../config/plateRarities';
export type GarageScope='all'|'vault'|'open'|'event';
export type GarageSort='default'|'price-desc'|'price-asc'|'rarity';
export type GarageFilters={query:string;scope:GarageScope;rarity:PlateRarity|'all';sort:GarageSort};
export type GarageRow={plate:string;rarity:PlateRarity;reward:number;isVault?:boolean;seasonalEventId?:string|null};
export const DEFAULT_GARAGE_FILTERS:GarageFilters={query:'',scope:'all',rarity:'all',sort:'default'};
function normalizePlate(value:string){
 const lookalikes:Record<string,string>={A:'А',B:'В',E:'Е',K:'К',M:'М',H:'Н',O:'О',P:'Р',C:'С',T:'Т',Y:'У',X:'Х'};
 return value.toUpperCase().replace(/[ABEKMHOPCTYX]/g,c=>lookalikes[c]).replace(/[\s-]/g,'');
}
// Presentation only: never mutate inventory or use the visible subset for selling.
export function filterGarage<T extends GarageRow>(rows:readonly T[],filters:GarageFilters,regionName?:(row:T)=>string):T[]{
 const query=normalizePlate(filters.query);
 const result=rows.filter(row=>{
  if(filters.scope==='vault'&&!row.isVault)return false;
  if(filters.scope==='open'&&(row.isVault||row.seasonalEventId))return false;
  if(filters.scope==='event'&&!row.seasonalEventId)return false;
  if(filters.rarity!=='all'&&row.rarity!==filters.rarity)return false;
  return !query||normalizePlate(row.plate).includes(query)||
    (regionName && normalizePlate(regionName(row)).includes(query));
 });
 if(filters.sort==='price-desc')result.sort((a,b)=>b.reward-a.reward);
 if(filters.sort==='price-asc')result.sort((a,b)=>a.reward-b.reward);
 if(filters.sort==='rarity')result.sort((a,b)=>PLATE_RARITY_ORDER.indexOf(b.rarity)-PLATE_RARITY_ORDER.indexOf(a.rarity)||b.reward-a.reward);
 return result;
}

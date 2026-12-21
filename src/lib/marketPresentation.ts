import { PLATE_RARITY_ORDER } from '../config/plateRarities';
export type MarketSort='newest'|'price_asc'|'price_desc'|'rarity_desc';
export type MarketTypeFilter='all'|'plate'|'car';
const carRarities=new Set(['common','rare','epic','legendary']);
const rarityRank=new Map<string,number>([...PLATE_RARITY_ORDER,'exclusive'].map((id,i)=>[id,i]));
type MarketOrderRow={id:string;price:number;stars?:boolean;rarity:string;created_at?:string};
export function marketServerSort(sort:MarketSort){return sort==='rarity_desc'?'newest':sort;}
export function marketRarityAllowed(type:MarketTypeFilter,rarity:string){return !rarity||type!=='car'||carRarities.has(rarity);}
export function marketQuery(type:'plate'|'car',query:string){const value=query.trim();return (type==='car'?value.replace(/\s+/g,'_'):value).slice(0,100);}
// Sorting is for the currently loaded pages, not an estimate of all market listings.
// Ruble and Stars prices are not comparable: group currencies before comparing amounts.
export function orderedMarketListings<T extends MarketOrderRow>(rows:readonly T[],sort:MarketSort):T[]{
 return [...rows].sort((a,b)=>{
  if(sort==='price_asc'||sort==='price_desc'){
   const currency=Number(Boolean(a.stars))-Number(Boolean(b.stars));
   if(currency)return currency;
   const delta=Number(a.price)-Number(b.price);
   if(Number.isFinite(delta)&&delta!==0)return sort==='price_asc'?delta:-delta;
  }
  if(sort==='rarity_desc'){
   const rank=(rarityRank.get(b.rarity)??-1)-(rarityRank.get(a.rarity)??-1);
   if(rank)return rank;
  }
  return (Date.parse(b.created_at||'')||0)-(Date.parse(a.created_at||'')||0)||a.id.localeCompare(b.id);
 });
}

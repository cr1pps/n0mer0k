import {PLATE_RARITY_ORDER,type PlateRarity} from '../config/plateRarities';
type Drop={plate:string;rarity:PlateRarity;reward:number;status:string};
export type Entry=Drop & {at:number};
export function prependDrops(rows:Drop[],previous:Entry[],at:number):Entry[]{
 return [...rows.slice().reverse().map(({plate,rarity,reward,status})=>({plate,rarity,reward,status,at})),...previous].slice(0,100);
}
export function readHistory(id:number):Entry[]{
 try{
  const rows=JSON.parse(localStorage.getItem('n0.drops.'+id)??'[]');
  if(Array.isArray(rows))return rows.filter(x=>x&&typeof x.plate==='string'&&PLATE_RARITY_ORDER.includes(x.rarity)&&Number.isFinite(x.reward)&&Number.isFinite(x.at)).slice(0,100);
 }catch{/* Storage may be unavailable in a webview. */}
 return [];
}

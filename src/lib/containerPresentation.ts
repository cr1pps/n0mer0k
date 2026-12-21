// UI-only presentation of server-selected rewards. Never select or grant a reward here.
export const REEL_WINNER_INDEX=18;
export const REEL_TILE_WIDTH=92;
export const REEL_GAP=8;
export const REEL_DURATION_MS=1800;
export const REEL_END_PX=-(REEL_WINNER_INDEX*(REEL_TILE_WIDTH+REEL_GAP)+REEL_TILE_WIDTH/2);
export function buildContainerReel(pool:readonly string[],winner:string):string[]|null{
 if(!winner||!pool.length||!pool.includes(winner)||pool.some(id=>!id))return null;
 const items=Array.from({length:22},(_,i)=>pool[i%pool.length]);
 items[REEL_WINNER_INDEX]=winner;
 return items;
}
export function containerChance(pool:readonly string[],version:number,weights:Record<string,number|null>|undefined,id:string):number|null{
 if(!pool.length||new Set(pool).size!==pool.length||!pool.includes(id))return null;
 if(version===1||version===2)return 100/pool.length;
 if(version!==3||!weights)return null;
 const values=pool.map(car=>weights[car]);
 if(values.some(w=>typeof w!=='number'||!Number.isInteger(w)||w<=0||w>10000))return null;
 if(values.reduce<number>((total,w)=>total+(w??0),0)!==10000)return null;
 const weight=weights[id];
 return typeof weight==='number'?weight/100:null;
}
export function containerChanceLabel(pool:readonly string[],version:number,weights:Record<string,number|null>|undefined,id:string){
 const value=containerChance(pool,version,weights,id);
 if(value===null)return '—';
 return (version<3&&pool.length===3?'≈ ':'')+value.toLocaleString('ru-RU',{maximumFractionDigits:2})+'%';
}

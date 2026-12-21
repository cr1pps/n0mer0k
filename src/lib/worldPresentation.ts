export type WorldRegion={code:string;name:string};
export type RegionFilter='all'|'owned'|'missing';
export const WORLD_HUBS=[
 {code:'77',name:'Столичный узел'},
 {code:'78',name:'Северный порт'},
 {code:'23',name:'Южная трасса'},
 {code:'16',name:'Волжский маршрут'},
 {code:'66',name:'Уральский узел'},
 {code:'54',name:'Сибирская трасса'},
 {code:'25',name:'Восточный порт'},
] as const;
export function regionInventory(regions:readonly WorldRegion[],codes:readonly (string|null)[]){
 const known=new Set(regions.map(r=>r.code));const counts=new Map<string,number>();
 for(const code of codes)if(code!==null&&known.has(code))counts.set(code,(counts.get(code)??0)+1);
 return {counts,covered:counts.size,total:known.size,plates:[...counts.values()].reduce((a,b)=>a+b,0)};
}
export function filterWorldRegions<T extends WorldRegion>(regions:readonly T[],counts:ReadonlyMap<string,number>,query:string,filter:RegionFilter):T[]{
 const q=query.trim().toLowerCase().replace(/ё/g,'е');
 const seen=new Set<string>();
 return regions.filter(r=>{if(seen.has(r.code))return false;seen.add(r.code);const owned=(counts.get(r.code)??0)>0;return (filter==='all'||(filter==='owned'?owned:!owned))&&(!q||r.code.includes(q)||r.name.toLowerCase().replace(/ё/g,'е').includes(q));});
}

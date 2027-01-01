// Exact game pairs, not all codes belonging to the same area.
export const historicalSeries = new Set(["АМР 77","ЕКХ 77","САС 77","ССС 77","АОО 77","ВОО 77","МОО 77","СОО 77","АМР 97","ЕКХ 97","ССС 97","ЕКХ 99","ССС 99","ЕКХ 177"]);
export const seriesFactor=(pair:string)=>historicalSeries.has(pair)?10:3;
export function seriesCaption(pair:string){
 return (historicalSeries.has(pair)?'Историческая серия ':'Спецсерия ')+pair+' ×'+seriesFactor(pair);
}
export function seriesHint(region:string,series:string[],query:string){
 const code=query.trim().toUpperCase();
 if(series.includes(code))return code+' ×'+seriesFactor(code+' '+region);
 const top=series.filter(s=>historicalSeries.has(s+' '+region));
 return top.length?'×10 · '+top.join(' · '):'×3 · '+series.slice(0,3).join(' · ');
}

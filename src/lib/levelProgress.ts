export function levelProgress(xp:number,level:number){
 const n=Math.max(0,level-1);
 const start=10*n*(n+9);
 const needed=100+20*n;
 const current=Math.max(0,Math.min(needed,xp-start));
 return {current,needed,percent:Math.min(100,current/needed*100),left:Math.max(0,needed-current)};
}
export function rankName(level:number){
 return level>=500?'Абсолютный мастер':level>=250?'Элита':level>=100?'Легенда':level>=50?'Автомагнат':level>=25?'Эксперт':level>=10?'Коллекционер':level>=5?'Любитель':'Новичок';
}

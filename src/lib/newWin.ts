export type WinEvent={id:number;category:string;nickname:string;label:string;rarity:string|null;amount:number;kind:string;happened:string};
const money=new Intl.NumberFormat('ru-RU');
export function newWin(rows:WinEvent[],last:number,now=Date.now()){
 let cursor=last;
 let best:WinEvent|undefined;
 let car:WinEvent|undefined;
 for(const row of rows){
  if(!Number.isSafeInteger(row.id)||row.id<=last)continue;
  cursor=Math.max(cursor,row.id);
  const age=now-Date.parse(row.happened);
  if(!Number.isFinite(age)||age>60000||age< -10000)continue;
  if(row.category==='car'){
   if(row.rarity==='mythic'||row.rarity==='legendary'){
    if(!car||row.rarity==='mythic'&&car.rarity!=='mythic')car=row;
   }
  }else if((row.category==='plate'||row.category==='upgrade')&&Number.isFinite(row.amount)&&row.amount>3000000){
   if(!best||row.amount>best.amount)best=row;
  }
 }
 const win=best??car;
 if(!win)return {cursor,message:''};
 const user=win.nickname||'Игрок';
 const title=win.category==='plate'?win.label:win.category==='upgrade'?'Успешный апгрейд':
  (win.rarity==='mythic'?'Мифическая машина':'Легендарная машина')+' · '+win.label.replace(/_/g,' ').toUpperCase();
 return {cursor,message:user+' · '+title+(best?' · '+money.format(best.amount)+' ₽':'')};
}

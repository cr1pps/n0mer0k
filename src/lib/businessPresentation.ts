// Draft game-economy parameters; never used for server transactions or rewards.
export const BUSINESSES=[
 {id:'wash',name:'Автомойка',description:'Мойка и уход за автомобилями',cost:500000,gross:6500,expenses:2500},
 {id:'tires',name:'Шиномонтаж',description:'Шины, балансировка и ремонт колёс',cost:900000,gross:11000,expenses:4500},
 {id:'service',name:'Автосервис',description:'Обслуживание и ремонт машин',cost:1800000,gross:22000,expenses:9000},
 {id:'dealer',name:'Автосалон',description:'Продажа автомобилей',cost:5000000,gross:60000,expenses:26000},
] as const;
export type BusinessId=typeof BUSINESSES[number]['id'];
export const MAX_BUSINESS_LEVEL=5;
export function businessPlan(id:string,level:number,hours:number){
 const business=BUSINESSES.find(b=>b.id===id);
 if(!business||!Number.isInteger(level)||level<1||level>MAX_BUSINESS_LEVEL||!Number.isInteger(hours)||hours<1||hours>8)return null;
 const upgradeCost=Array.from({length:level-1},(_,i)=>Math.round(business.cost*(i+1)*0.4)).reduce((a,b)=>a+b,0);
 const totalCost=business.cost+upgradeCost;
 const multiplier=1+(level-1)*0.35;
 const gross=Math.round(business.gross*multiplier)*hours;
 const expenses=Math.round(business.expenses*multiplier)*hours;
 const net=gross-expenses;
 return {business,level,hours,totalCost,upgradeCost,gross,expenses,net,paybackDays:Math.ceil(totalCost/net)};
}

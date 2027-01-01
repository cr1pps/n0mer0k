export type NightLot={slot:number;plate:string;rarity:string;price:number;base:number;discount:number;mine:boolean;sold:boolean;taken:boolean};
export type NightState={open:boolean;period?:string;offers:NightLot[];seconds:number;garageId?:number|null};
export function clock(seconds:number){
 const sec=Math.max(0,Math.ceil(seconds));
 return [Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60].map(n=>String(n).padStart(2,'0')).join(':');
}
export function availability(lot:NightLot,bought:boolean){
 if(lot.mine)return 'Куплено тобой';
 if(lot.sold)return 'Продано';
 if(lot.taken)return 'Недоступен';
 if(bought)return 'Лимит исчерпан';
 return '';
}

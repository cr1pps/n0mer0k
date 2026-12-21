export type ShopSort='catalog'|'price_asc'|'price_desc';
type CatalogItem={id:string;slot:string;name:string;description:string;price:number};
export function validStarPrice(price:unknown):price is number{return typeof price==='number'&&Number.isSafeInteger(price)&&price>0;}
export function vipTimeLeft(until:string|null|undefined,now:number){
 const end=until?Date.parse(until):NaN;
 const ms=Number.isFinite(end)&&Number.isFinite(now)?Math.max(0,end-now):0;
 const minutes=Math.ceil(ms/60000),hours=Math.floor(minutes/60),days=Math.floor(hours/24);
 return {active:ms>0,label:days>0?days+' д. '+hours%24+' ч.':hours>0?hours+' ч. '+minutes%60+' мин.':minutes+' мин.'};
}
export function filterShopItems<T extends CatalogItem>(catalog:readonly T[],owned:readonly string[],equipped:Record<string,string>,filter:{slots?:readonly string[];query:string;sort:ShopSort;ownedOnly:boolean;equippedOnly:boolean}):T[]{
 const query=filter.query.trim().toLowerCase();const ownedIds=new Set(owned);
 const result=catalog.filter(i=>i.slot!=='vip'&&(!filter.slots||filter.slots.includes(i.slot))&&(!filter.ownedOnly||ownedIds.has(i.id))&&(!filter.equippedOnly||equipped[i.slot]===i.id)&&(!query||[i.name,i.description,i.id].some(value=>value.toLowerCase().includes(query))));
 if(filter.sort!=='catalog')result.sort((a,b)=>{const aValid=validStarPrice(a.price),bValid=validStarPrice(b.price);if(aValid!==bValid)return aValid?-1:1;if(!aValid||!bValid)return 0;return filter.sort==='price_asc'?a.price-b.price:b.price-a.price;});
 return result;
}

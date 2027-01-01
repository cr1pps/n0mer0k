export type DirectionFilter='all'|'incoming'|'outgoing';
export function directionMatches(incoming:boolean,filter:DirectionFilter){return filter==='all'||(filter==='incoming'?incoming:!incoming);}
// The server stores give/want from the sender's perspective. Reverse for the recipient.
export function tradeSides(offer:{give:string;want:string;incoming:boolean}){
 return offer.incoming?{give:offer.want,want:offer.give}:{give:offer.give,want:offer.want};
}
export function friendMatches(name:string,query:string){return name.replace(/^@/,'').toLowerCase().includes(query.trim().replace(/^@/,'').toLowerCase());}
export function selectedTradeItem<T extends {id:number}>(items:readonly T[],value:string){
 if(!/^\d+$/.test(value))return undefined;
 const id=Number(value);return Number.isSafeInteger(id)&&id>0?items.find(item=>item.id===id):undefined;
}

// Positive means that the current viewer pays.
export function viewerCash(offer:{incoming:boolean;cash?:number}){
 const value=offer.cash??0;
 return offer.incoming&&value ? -value:value;
}
export function cashTerms(amount:number){
 if(!amount)return 'Без доплаты';
 return (amount>0?'Я доплачиваю ':'Мне доплачивают ')+Math.abs(amount).toLocaleString('ru-RU')+' ₽';
}
export function tradeConfirmation(give:string,want:string,amount:number){
 return 'Отдаю '+give+' · получаю '+want+'. '+cashTerms(amount)+'.';
}

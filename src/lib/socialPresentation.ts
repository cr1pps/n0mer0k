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

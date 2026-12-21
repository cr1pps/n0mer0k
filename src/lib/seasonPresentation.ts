export type SeasonTierView={tier:number;target:number;claimed:boolean;premium_claimed?:boolean;premium_reward?:number};
export type RewardFilter='all'|'ready'|'claimed'|'locked';
export type RewardStatus=Exclude<RewardFilter,'all'>;
export function seasonCountdown(endsAt:string,now:number){
 const end=Date.parse(endsAt);
 if(!Number.isFinite(end)||!Number.isFinite(now))return {text:'Срок неизвестен',expired:false,known:false};
 const ms=end-now;
 if(ms<=0)return {text:'Сезон завершён',expired:true,known:true};
 const minutes=Math.floor(ms/60000),hours=Math.floor(minutes/60),days=Math.floor(hours/24);
 const text=days>0?days+' д. '+hours%24+' ч.':hours>0?hours+' ч. '+minutes%60+' мин.':minutes>0?minutes+' мин.':'Менее минуты';
 return {text,expired:false,known:true};
}
export function rewardStatus(t:SeasonTierView,spins:number,premium=false,activePremium=false,expired=false):RewardStatus{
 if(premium?t.premium_claimed:t.claimed)return 'claimed';
 return !expired&&spins>=t.target&&(!premium||activePremium)?'ready':'locked';
}
export function filterSeasonTiers<T extends SeasonTierView>(tiers:readonly T[],spins:number,filter:RewardFilter,premium=false,activePremium=false,expired=false):T[]{
 return [...tiers].sort((a,b)=>a.target-b.target||a.tier-b.tier).filter(t=>filter==='all'||rewardStatus(t,spins,premium,activePremium,expired)===filter);
}
export function premiumTotal(tiers:readonly SeasonTierView[]):number|null{
 if(!tiers.length||tiers.some(t=>!Number.isSafeInteger(t.premium_reward)||Number(t.premium_reward)<0))return null;
 const total=tiers.reduce((sum,t)=>sum+Number(t.premium_reward),0);return Number.isSafeInteger(total)?total:null;
}

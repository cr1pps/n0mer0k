export type Goal={tier:number;target:number;personal:number;prize:number;claimed:boolean};
export type Progress={today:number;active:number;mine:number};
export function remaining(goal:Goal,progress:Progress){
 const reasons:string[]=[];
 if(goal.claimed)return reasons;
 if(progress.today<goal.target)reasons.push('клубу ещё '+(goal.target-progress.today));
 if(progress.mine<goal.personal)reasons.push('тебе ещё '+(goal.personal-progress.mine));
 if(progress.active<goal.tier)reasons.push('участников '+progress.active+'/'+goal.tier);
 return reasons;
}

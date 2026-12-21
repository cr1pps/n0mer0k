export type DailyTask={id:string;title:string;description:string;metric:string;target:number;progress:number;reward:number;day:string;claimed:boolean;reset_at:string};
export function validDailyTask(value:unknown):value is DailyTask{
 if(!value||typeof value!=='object')return false;
 const t=value as DailyTask;
 return typeof t.id==='string'&&typeof t.title==='string'&&typeof t.description==='string'&&typeof t.metric==='string'&&typeof t.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(t.day)&&typeof t.reset_at==='string'&&Number.isFinite(Date.parse(t.reset_at))&&Number.isSafeInteger(t.target)&&t.target>0&&Number.isSafeInteger(t.progress)&&t.progress>=0&&Number.isSafeInteger(t.reward)&&t.reward>=0&&typeof t.claimed==='boolean';
}
export function missionView(task:DailyTask,now:number){
 const progress=Math.min(task.target,task.progress);
 const seconds=Math.max(0,Math.ceil((Date.parse(task.reset_at)-now)/1000));
 return {progress,percent:Math.round(progress/task.target*100),complete:progress===task.target,expired:seconds===0,remaining:[Math.floor(seconds/3600),Math.floor(seconds%3600/60),seconds%60].map(v=>String(v).padStart(2,'0')).join(':'),status:task.claimed?'Награда получена':seconds===0?'Задание завершилось':progress===task.target?'Готово к получению':'В процессе'};
}
export function missionMetric(metric:string){return ({spins:'Открытия номеров',xp:'Опыт',bonuses:'Бесплатные бонусы',login:'Вход в игру'} as Record<string,string>)[metric]??'Действия';}

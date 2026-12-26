// Fixed 10 ms simulation steps, metres and seconds. Both lanes use the same class.
export const distance=402;
const limits=[13,23,33,44,57,74];
const acceleration=[7.6,6.2,4.9,3.9,3.1,2.4];
function driver(){
 return {metres:0,speed:0,gear:0,ready:0,launch:-1,finish:0,perfect:0};
}
type Driver=ReturnType<typeof driver>;
export const rev=(car:Driver)=>car.speed/limits[car.gear];
export const green=(car:Driver)=>rev(car)>=.84&&rev(car)<=.97;
export function race(power:number,delay:number){
 return {power,start:delay,tick:0,you:driver(),cpu:driver(),feedback:'',until:0,result:''};
}
export type Race=ReturnType<typeof race>;
function shift(car:Driver,time:number,cpu=false){
 if(car.gear>=limits.length-1||time<car.ready)return '';
 const good=green(car);
 const early=rev(car)<.84;
 const delay=cpu?31:good?10:early?72:48;
 car.ready=time+delay;
 car.gear++;
 if(good)car.perfect++;
 return good?'Идеально!':early?'Слишком рано':'Поздно';
}
export function press(r:Race){
 if(r.result)return;
 if(r.tick<r.start){r.result='Фальстарт';return;}
 const t=r.tick-r.start;
 if(r.you.launch<0){
  r.you.launch=t;
  r.feedback='Реакция '+(t/100).toFixed(2)+' с';
 }else{
  const message=shift(r.you,t);
  if(!message)return;
  r.feedback=message;
 }
 r.until=t+70;
}
function step(car:Driver,t:number,power:number){
 if(car.launch<0||car.finish)return;
 if(t>=car.ready)car.speed=Math.min(limits[car.gear],car.speed+power*acceleration[car.gear]/100);
 car.metres+=car.speed/100;
 if(car.metres>=distance){car.finish=t;car.metres=distance;}
}
export function advance(r:Race,target:number){
 while(!r.result&&r.tick<target){
  const t=++r.tick-r.start;
  if(t<0)continue;
  if(t===42)r.cpu.launch=t;
  if(rev(r.cpu)>=.94)shift(r.cpu,t,true);
  step(r.cpu,t,r.power);
  step(r.you,t,r.power);
  if(r.you.finish||r.cpu.finish){
   r.result=r.you.finish&&r.cpu.finish?'Ничья':r.you.finish?'Победа':'Поражение';
  }
 }
}

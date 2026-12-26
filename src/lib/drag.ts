// Fixed 10 ms simulation steps, metres and seconds. Both lanes use the same class.
export const distance=402;
export const standard={engine:0,turbo:0,gearbox:0,nitro:0};
export type Setup=typeof standard;
export const classPower=(rarity:string)=>({common:.83,rare:1,epic:1.18,legendary:1.38} as Record<string,number>)[rarity]??1;
const limits=[13,23,33,44,57,74];
const acceleration=[7.6,6.2,4.9,3.9,3.1,2.4];
function driver(){
 return {metres:0,speed:0,gear:0,ready:0,launch:-1,finish:0,perfect:0};
}
type Driver=ReturnType<typeof driver>;
export const rev=(car:Driver)=>car.speed/limits[car.gear];
export const green=(car:Driver)=>rev(car)>=.84&&rev(car)<=.97;
export function race(power:number,delay:number,setup:Setup=standard){
 return {power,setup,boostEnd:0,start:delay,tick:0,you:driver(),cpu:driver(),feedback:'',until:0,result:''};
}
export type Race=ReturnType<typeof race>;
function shift(car:Driver,time:number,cpu=false,gearbox=0){
 if(car.gear>=limits.length-1||time<car.ready)return '';
 const good=green(car);
 const early=rev(car)<.84;
 const delay=cpu?31:good?10:early?72:48;
 car.ready=time+Math.round(delay*(1-.2*gearbox));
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
  const message=shift(r.you,t,false,r.setup.gearbox);
  if(!message)return;
  r.feedback=message;
 }
 r.until=t+70;
}
export function canBoost(r:Race){
 return !r.result&&r.setup.nitro>0&&!r.boostEnd&&r.you.launch>=0&&r.you.gear>=2;
}
export function boost(r:Race){
 if(canBoost(r))r.boostEnd=r.tick+100*r.setup.nitro;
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
  const bonus=4*r.setup.engine+(r.you.gear>=2?6*r.setup.turbo:0)+(r.tick<=r.boostEnd?40:0);
  step(r.you,t,r.power*(1+bonus/100));
  if(r.you.finish||r.cpu.finish){
   r.result=r.you.finish&&r.cpu.finish?'Ничья':r.you.finish?'Победа':'Поражение';
  }
 }
}

// Use the race simulation itself for the workshop estimate, including shift delays.
export function estimate(power:number,setup:Setup){
 const r=race(power,0,setup);
 advance(r,25);
 press(r);
 while(!r.result&&r.tick<3000){
  advance(r,r.tick+1);
  if(r.you.gear<5&&green(r.you))press(r);
  if(r.tick>=r.you.ready)boost(r);
 }
 return r.you.finish;
}

// Replay only server-stamped controls. Neither player submits a time or a distance.
export type Lane={model:string;inputs:number[];boost:number|null;spec:Setup};
export function laneAt(lane:Lane,tick:number,power:number){
 const r=race(power,0,{...standard,...lane.spec,nitro:3});
 let next=0;
 const inputs=lane.inputs;
 if(inputs[0]<0){r.result='Фальстарт';return r;}
 for(let t=0;t<=Math.min(tick,4200)&&!r.you.finish;t++){
  r.tick=t;
  if(t>0)step(r.you,t,power*(1+(4*r.setup.engine+(r.you.gear>=2?6*r.setup.turbo:0)+(t<=r.boostEnd?40:0))/100));
  if(inputs[next]===t){press(r);next++;}
  if(lane.boost===t)boost(r);
 }
 return r;
}

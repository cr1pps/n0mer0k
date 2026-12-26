import {memo,useEffect,useRef,useState} from 'react';
import {readSetup,classPower,boost,canBoost,advance,distance,green,press,race,rev} from '../lib/drag';
import {CarVisual} from './CarVisual';
import {saved} from './Workshop';
import {NightStrip,Tachometer} from './NightStrip';
import './DragRace.css';

type Model={id:string;name:string;rarity:string};
type Props={car:Model;rival:Model;unit:{id:string;plate:string|null;plate_kind:string|null};back:()=>void};
const Vehicle=memo(function Vehicle({model,unit}:{model:Model;unit?:Props['unit']}){
 return <CarVisual id={model.id} name={model.name} look={unit?saved(unit.id):undefined} plate={unit?.plate} kind={unit?.plate_kind}/>;
});
const seconds=(ticks:number)=>(ticks/100).toFixed(2).replace('.',',')+' с';
function record(key:string){
 try{const n=Number(localStorage.getItem(key));return Number.isSafeInteger(n)&&n>0?n:0;}catch{return 0;}
}
export function DragRace({car,rival,unit,back}:Props){
 const power=classPower(car.rarity);
 const [setup]=useState(()=>readSetup(unit.id));
 const key='n0mer0k:402:v1:'+car.id;
 const [best,setBest]=useState(()=>record(key));
 const [newBest,setNewBest]=useState(false);
 const [reduce]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.classList.contains('n0merok-reduce-motion'));
 const [running,setRunning]=useState(false);
 const state=useRef(race(power,0,setup)),origin=useRef(0);
 const [,render]=useState(0);
 function update(input?:'press'|'boost'){
  const r=state.current;
  if(r.result)return;
  advance(r,Math.floor((performance.now()-origin.current)/10));
  if(input==='press')press(r);
  if(input==='boost')boost(r);
  if(r.result){
   setRunning(false);
   const n=r.you.finish;
   if(n&&(!best||n<best)){
    setBest(n);setNewBest(true);
    try{localStorage.setItem(key,String(n));}catch{/* Session best still works. */}
   }
  }
  render(v=>v+1);
 }
 useEffect(()=>{
  if(!running)return;
  let frame=0,last=-100;
  function draw(now:number){
   if(now-last>=30){last=now;update();}
   if(!state.current.result)frame=requestAnimationFrame(draw);
  }
  function pause(){
   if(document.hidden&&!state.current.result){state.current.result='Заезд прерван';setRunning(false);}
  }
  document.addEventListener('visibilitychange',pause);
  frame=requestAnimationFrame(draw);
  return ()=>{cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',pause);};
 },[running]);
 function action(){
  if(running){update('press');return;}
  state.current=race(power,230+Math.floor(Math.random()*80),setup);
  origin.current=performance.now();setNewBest(false);setRunning(true);
 }
 const {you,cpu,tick,start,feedback,until,result}=state.current;
 const time=tick-start,waiting=running&&time<0,launch=you.launch<0;
 const zone=green(you)&&you.gear<5;
 const instructions=waiting?'Жди зелёного':launch?'Жми газ!':you.gear===5?'До финиша на шестой':zone?'Переключай!':time<until?feedback:rev(you)>.97?'Повысь передачу':'Лови зелёную зону';
 const remaining=running?Math.max(0,state.current.boostEnd-tick):0;
 const enabled=running&&canBoost(state.current);
 const gap=Math.abs(you.metres-cpu.metres);
 return <section className="dr402">
  <header><div><small>УЛИЧНЫЕ ГОНКИ</small><h3>Спринт · 402 м</h3></div><button className="cp-close" type="button" aria-label="К автомобилю" onClick={back}>×</button></header>
  <div className="dr402-stage" data-boost={remaining>0}>
   <NightStrip metres={reduce?0:Math.max(you.metres,cpu.metres)} speed={reduce?0:Math.max(you.speed,cpu.speed)}/>
   <div className="dr402-lights">{[0,1,2].map(n=><i key={n} style={{color:!running?'#424a57':!waiting?'#50f5ac':tick>=n*70?'#ff4f50':'#424a57'}}/>)}</div>
   {[car,rival].map((model,i)=><div key={i} className="dr402-driver" style={{transform:reduce?'none':'scale('+(1-Math.min(.44,Math.max(0,(i?you.metres-cpu.metres:cpu.metres-you.metres)*.018)))+')'}}>
    <Vehicle model={model} unit={i?undefined:unit}/></div>)}
  </div>
  <div className="dr402-names"><b>Ты · {car.name}</b><b>ИИ · {rival.name}</b></div>
  <div className="dr402-lanes">{[you,cpu].map((c,i)=><div key={i}><i style={{width:c.metres/distance*100+'%'}}/><span>{Math.floor(c.metres)} м</span></div>)}</div>
  <div className="dr402-stats"><b>{Math.round(you.speed*3.6)} км/ч</b><b className="dr402-gear" aria-label={'Передача '+(you.gear+1)}>{you.gear+1} <small>/ 6</small></b><b>{seconds(Math.max(0,time))}</b></div>
  <Tachometer ratio={rev(you)} zone={zone&&running}/>
  <div className="dr402-msg" role="status"><strong>{result||(!running?'Тренировка без ставок':instructions)}</strong>
   <small>{result?(result==='Фальстарт'?'Нажми «Газ» после зелёного сигнала':you.finish||cpu.finish?(newBest?'Новый рекорд! ':'')+'Разрыв '+gap.toFixed(1)+' м · Точных смен '+you.perfect:'Вернись на старт'):running?'Тахометр · × 1000 об/мин':'На зелёный жми «Газ», затем повышай передачу в зелёной зоне.'}</small>
  </div>
  <div className="dr402-pedals">
  <button type="button" className="dr402-go" data-go={running&&(!waiting&&launch||zone)} onClick={action} disabled={running&&you.gear===5}
   onKeyDown={e=>{if(e.repeat)e.preventDefault();}}><span>{!running?result?'Ещё заезд':'На старт':launch?'Газ':you.gear===5?'Финишная прямая':'Передача ↑'}</span></button>
  {setup.nitro>0&&<button type="button" aria-label="Нитро" className="dr402-boost" disabled={!enabled} data-active={remaining>0} onClick={()=>update('boost')}>
   <span>НИТРО<small>{remaining?seconds(remaining):running&&state.current.boostEnd?'Пусто':enabled?seconds(setup.nitro*100):'с 3-й'}</small></span>
  </button>}
  </div>
  <footer>{best?'Рекорд модели · '+seconds(best):'Рекорд модели · —'}<button type="button" onClick={back}>К машине</button></footer>
 </section>;
}

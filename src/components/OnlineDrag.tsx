import {useEffect,useRef,useState} from 'react';
import {classPower,distance,green,rev,laneAt,type Lane} from '../lib/drag';
import {gameApi} from '../lib/gameApi';
import type {Build,GarageUnit} from './PerformanceShop';
import {CarVisual} from './CarVisual';
import {NightStrip,Tachometer} from './NightStrip';
import './DragRace.css';
import type {Style} from './Workshop';
const rub=(n:number)=>n.toLocaleString('ru-RU')+' ₽';
type Receipt={outcome:string;paid:number;coins:number};
type Snapshot={coins?:number;waiting?:boolean;tick:number|null;me:Lane;peer:Lane&{look?:Style};name:string;class:string};
type Props={carPicker?:React.ReactNode;stakeActive:{current:boolean};onBalance:(coins:number)=>void;unit:GarageUnit&{car_id:string};initData:string;modelName:(id:string)=>string;back:()=>void};
const time=(t:number)=>(t/100).toFixed(2).replace('.',',')+' с';
export function OnlineDrag(props:Props){
 const [amount,choose]=useState(0),[start,launch]=useState(false);
 const [balance,show]=useState<number>(),[error,fail]=useState('');
 useEffect(()=>{
  let live=true;
  gameApi<Build>(props.initData,'drag_info',{carId:props.unit.id}).then(b=>{if(live)show(b.coins);}).catch(()=>{if(live)fail('Не удалось получить баланс');});
  return()=>{live=false;};
 },[props.initData,props.unit.id]);
 if(start)return <Match {...props} amount={amount}/>;
 const short=amount>(balance??0);
 return <section className="dr402 dr-stakes">
  <header><div><small>ОНЛАЙН · 402 М</small><h3>Гонка 1 на 1</h3></div><button type="button" className="cp-close" aria-label="Закрыть" onClick={props.back}>×</button></header>
  <div className="dr402-stage"><NightStrip speed={0} metres={0}/><div className="dr-wait-car"><CarVisual id={props.unit.car_id} name={props.modelName(props.unit.car_id)} plate={props.unit.plate} kind={props.unit.plate_kind} look={props.unit.build?.look}/></div></div>
  {props.carPicker}
  <div className="dr-stake-line"><b>Ставка</b><span>{balance===undefined?error||'Загрузка…':'Баланс '+rub(balance)}</span></div>
  <div className="dr-options">{[0,10000,50000,100000].map(n=><button type="button" aria-pressed={amount===n} key={n} onClick={()=>choose(n)}>{n?rub(n):'Без ставки'}</button>)}</div>
  <div className="dr-rules" role="status">{amount?<><strong>Банк победителя · {rub(2*amount)}</strong>
  С каждого спишется {rub(amount)} в начале отсчёта. Ничья — возврат. Выход после начала отсчёта или фальстарт — поражение. При обрыве связи заезд продолжится.</>:'Бесплатный заезд. Подберём игрока на машине твоего класса с такой же ставкой.'}</div>
  <button type="button" className="dr402-go" disabled={short} onClick={()=>launch(true)}><span>{short?'Не хватает ₽':amount?'Играть за '+rub(amount):'Найти соперника'}</span></button>
 </section>;
}
function Match({carPicker,unit,initData,modelName,back,amount,onBalance,stakeActive}:Props&{amount:number}){
 const [receipt,settled]=useState<Receipt>();
 const wallet=useRef(onBalance);
 wallet.current=onBalance;
 const [snap,setSnap]=useState<Snapshot>(),[error,fail]=useState(''),[fuel,setFuel]=useState(0);
 const [tick,clock]=useState(-500),[busy,setBusy]=useState(false);
 const [reduce]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.classList.contains('n0merok-reduce-motion'));
 const send=useRef<(op:string)=>void>(()=>{});
 const done=useRef(false);
 useEffect(()=>{
  const ticket=crypto.randomUUID();
  let live=true,joined=false,origin=Infinity,last=-Infinity,request=0,applied=0,pending=false;
  let timer=0,frame=0;
  function exit(){
   if(!live)return;
   stakeActive.current=false;live=false;clearTimeout(timer);cancelAnimationFrame(frame);
   if(joined&&!done.current)void gameApi<Partial<Receipt>>(initData,'drag_leave',{ticket}).then(r=>{if(r.coins!=null)wallet.current(r.coins);}).catch(()=>{});
  }
  function hidden(){if(document.hidden&&!done.current&&!stakeActive.current){exit();fail('Заезд прерван');}}
  function draw(now:number){
   if(!live||done.current)return;
   if(now-last>30&&Number.isFinite(origin)){
    last=now;clock(Math.floor((now-origin)/10));
   }
   frame=requestAnimationFrame(draw);
  }
  let seq=0,failures=0;
  async function poll(event?:string){
   if(!live||done.current||event&&pending)return;
   if(!event&&pending){timer=window.setTimeout(()=>poll(),120);return;}
   if(event){pending=true;setBusy(true);}
   const id=++request,at=performance.now();
   try{
    const s=await gameApi<Snapshot|Receipt>(initData,'drag_poll',{ticket,event,seq});
    if(!live||done.current||id<applied)return;
    failures=0;
    if('outcome' in s){
     stakeActive.current=false;
     done.current=true;clearTimeout(timer);cancelAnimationFrame(frame);
     wallet.current(s.coins);settled(s);return;
    }
    if(amount){
     stakeActive.current=!s.waiting;
     if(s.coins!=null)wallet.current(s.coins);
    }
    const now=performance.now();
    if(typeof s.tick==='number'){
     if(!amount&&!Number.isFinite(origin)&&s.tick>=0)throw Error('Старт пропущен. Начни новый поиск.');
     if(!Number.isFinite(origin)||s.tick< -100&&now-at<500)origin=(at+now)/2-s.tick*10;
     seq=s.me.inputs.length;
    }
    applied=Math.max(id,applied);setSnap(s);
   }catch(e){
    if(live&&!done.current&&id>=applied){
     if(stakeActive.current&&++failures<5)return;
     if(stakeActive.current)joined=false;
     exit();fail(e instanceof Error?e.message:'Соединение потеряно');}
   }finally{
    if(event){pending=false;if(live)setBusy(false);}
    if(!event&&live&&!done.current)timer=window.setTimeout(()=>poll(),Number.isFinite(origin)?500:1250);
   }
  }
  send.current=event=>void poll(event);
  async function join(){
   try{
    const info=await gameApi<Build>(initData,'drag_info',{carId:unit.id});
    if(!live)return;
    setFuel(info.fuel);
    await gameApi(initData,'drag_join',{ticket,price:amount,carId:unit.id});
    if(!live){void gameApi<Partial<Receipt>>(initData,'drag_leave',{ticket}).then(r=>{if(r.coins!=null)wallet.current(r.coins);}).catch(()=>{});return;}
    joined=true;frame=requestAnimationFrame(draw);void poll();
   }catch(e){if(live)fail(e instanceof Error?e.message:'Ошибка поиска');}
  }
  void join();document.addEventListener('visibilitychange',hidden);
  return()=>{document.removeEventListener('visibilitychange',hidden);exit();};
 },[unit.id,initData,amount,stakeActive]);
 const t=snap?.tick;
 const racing=typeof t==='number'&&!!snap;
 const p=classPower(snap?.class??'common');
 const horizon=Math.max(tick,t??tick);
 const mine=racing?laneAt(snap.me,horizon,p):null,theirs=racing?laneAt(snap.peer,horizon,p):null;
 // Freeze both lanes at the first crossing, independent of polling latency.
 const first=Math.min(mine?.you.finish||Infinity,theirs?.you.finish||Infinity);
 const you=racing&&first<horizon?laneAt(snap.me,first,p):mine;
 const peer=racing&&first<horizon?laneAt(snap.peer,first,p):theirs;
 const a=you?.you,b=peer?.you;
 const finish=a?.finish&&b?.finish?Math.min(a.finish,b.finish):a?.finish||b?.finish||0;
 const foul=you?.result==='Фальстарт',theirFoul=peer?.result==='Фальстарт';
 const localResult=foul||theirFoul?foul&&theirFoul?'Два фальстарта':foul?'Фальстарт':'Соперник стартовал раньше времени':
  finish&&t!=null&&t>=finish?a?.finish===b?.finish?'Ничья':a?.finish===finish?'Победа':'Поражение':t!=null&&t>=4200?'Время истекло':'';
 const result=amount?'':localResult;
 useEffect(()=>{if(result)done.current=true;},[result]);
 const close=<button type="button" className="cp-close" aria-label="Закрыть" onClick={back}>×</button>;
 const header=<header><div><small>ОНЛАЙН · 1 НА 1</small><h3>Спринт · 402 м</h3></div>{close}</header>;
 if(receipt)return <section className="dr402 dr-stakes">{header}
  <div className="dr-rules" role="status"><strong>{receipt.outcome}</strong>
  {receipt.paid===amount?'Возврат '+rub(amount):receipt.paid?'Банк '+rub(receipt.paid)+' · Прибыль +'+rub(amount):'Потеряно '+rub(amount)}
  <div>Баланс {rub(receipt.coins)}</div></div>
  <button type="button" className="dr402-go" onClick={back}><span>{carPicker?'В меню':'К машине'}</span></button></section>;
 if(error||!racing||!a||!b)return <section className="dr402">{header}
  <div className="dr402-stage"><NightStrip speed={0} metres={0}/><div className="dr-wait-car"><CarVisual id={unit.car_id} name={modelName(unit.car_id)} plate={unit.plate} kind={unit.plate_kind} look={unit.build?.look}/></div></div>
  <div className="dr402-msg" role="status"><strong>{error||(!snap?'Подключение…':snap.waiting?'Ищем игрока…':'Соперник найден')}</strong>
   <small>{error?'Можно вернуться в гараж.':amount?'Ставка '+rub(amount)+' · Ищем игрока твоего класса с такой же ставкой.':'Подбираем машину твоего класса. Оставь окно открытым. На зелёный нажми «Газ».'}</small></div>
  <button type="button" className="dr402-go" onClick={back}><span>{error?'Назад':'Отменить поиск'}</span></button>
 </section>;
 const zone=green(a)&&a.gear<5,launch=a.launch<0;
 const used=snap.me.boost!==null;
 return <section className="dr402">{header}
  <div className="dr402-stage" data-boost={you.boostEnd>tick&&tick>0}>
   <NightStrip speed={reduce?0:Math.max(a.speed,b.speed)} metres={reduce?0:Math.max(a.metres,b.metres)}/>
   <div className="dr402-lights">{[0,1,2].map(i=><i key={i} style={{color:tick>=0?'#50f5ac':tick>=-300+i*100?'#ff4f50':'#424a57'}}/>)}</div>
   {[snap.me,snap.peer].map((lane,i)=><div className="dr402-driver" key={i} style={{transform:reduce?'none':'scale('+(1-Math.min(.44,Math.max(0,(i?a.metres-b.metres:b.metres-a.metres)*.018)))+')'}}>
    <CarVisual id={lane.model} name={modelName(lane.model)} plate={i?null:unit.plate} kind={unit.plate_kind} look={i?snap.peer.look:unit.build?.look}/></div>)}
  </div>
  <div className="dr402-names"><b>Ты · {modelName(snap.me.model)}</b><b>{snap.name} · {modelName(snap.peer.model)}</b></div>
  <div className="dr402-lanes">{[a,b].map((c,i)=><div key={i}><i style={{width:c.metres/distance*100+'%'}}/><span>{Math.floor(c.metres)} м</span></div>)}</div>
  <div className="dr402-stats"><b>{Math.round(a.speed*3.6)} км/ч</b><b className="dr402-gear">{a.gear+1} / 6</b><b>{time(Math.max(0,finish||tick))}</b></div>
  <Tachometer ratio={rev(a)} zone={zone&&!result}/>
  <div className="dr402-msg" role="status"><strong>{result||(tick<0?'Старт через '+Math.ceil(-tick/100):finish?'Проверка финиша…':launch?'Жми газ!':zone?'Переключай!':a.gear===5?'Финишная прямая':tick<you.until?you.feedback:'Лови зелёную зону')}</strong>
   <small>{result?'Заезд завершён':tick<0?'Дождись зелёного сигнала':'Онлайн · время нажатий фиксирует сервер'}</small></div>
  <div className="dr402-pedals">
   <button type="button" className="dr402-go" data-go={!result&&tick>=0&&(launch||zone)} disabled={!result&&(busy||!!finish||a.gear===5)} onClick={()=>result?back():send.current('press')}><span>{result?(carPicker?'В меню':'К машине'):launch?'Газ':'Передача ↑'}</span></button>
   {fuel>0&&!result&&<button type="button" className="dr402-boost" data-active={used&&you.boostEnd>tick} disabled={busy||used||a.gear<2||!!finish} onClick={()=>send.current('boost')}><span>НИТРО<small>{used?you.boostEnd>tick?time(you.boostEnd-tick):'Пусто':'×'+fuel}</small></span></button>}
  </div>
  <footer>{amount?'Банк '+rub(amount*2):'Без ставок'}<button type="button" onClick={back}>{amount?'Сдаться':'Выйти'}</button></footer>
 </section>;
}

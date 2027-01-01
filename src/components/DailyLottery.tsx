import {useCallback,useEffect,useRef,useState} from 'react';
import {gameApi} from '../lib/gameApi';
import {GameDialog} from './GameDialog';
import './DailyLottery.css';

type Result={draw_at:string;prize:number;winning_ticket:number;ticket:number|null};
type Round={draw:string;server_time:string;balance:number;prize:number;count:number;ticket:number|null;history:Result[]};
const money=(n:number)=>n.toLocaleString('ru-RU')+' ₽';
const date=(s:string)=>new Date(s).toLocaleDateString('ru-RU',{day:'numeric',month:'short',timeZone:'Europe/Moscow'});
const ticket=(n:number)=>'№ '+String(n).padStart(4,'0');
function clock(seconds:number){
 return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
}
export function DailyLottery({initData,onBalance,onClose}:{initData:string;onBalance:(n:number)=>void;onClose:()=>void}){
 const [round,setRound]=useState<Round|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [remaining,setRemaining]=useState(0);
 const serial=useRef(0);
 const deadline=useRef(0);
 const load=useCallback(async(draw?:string)=>{
  const id=++serial.current;
  setBusy(true);setError('');
  try{
   const next=await gameApi<Round>(initData,draw?'lottery_join':'lottery_status',draw?{draw}:{});
   if(id!==serial.current)return;
   const left=Date.parse(next.draw)-Date.parse(next.server_time);
   deadline.current=Date.now()+left;
   setRemaining(Math.max(0,Math.ceil(left/1000)));
   setRound(next);
   onBalance(Number(next.balance));
  }catch(e){
   if(id===serial.current)setError(e instanceof Error?e.message:'Не удалось загрузить данные');
  }finally{if(id===serial.current)setBusy(false);}
 },[initData,onBalance]);
 useEffect(()=>{
  void load();
  const timer=window.setInterval(()=>setRemaining(Math.max(0,Math.ceil((deadline.current-Date.now())/1000))),1000);
  return ()=>{serial.current++;clearInterval(timer);};
 },[load]);
 useEffect(()=>{
  if(!round||busy||error||remaining>0)return;
  const timer=window.setTimeout(()=>void load(),500);
  return ()=>clearTimeout(timer);
 },[round,remaining,busy,error,load]);
 return <GameDialog title="Лотерея дня" variant="lottery-window" onClose={onClose}>
  <div className="lottery-body">
   {round&&<>
    <section className="lottery-prize">
     <small>Розыгрыш {date(round.draw)} в 21:00 МСК</small>
     <b>{money(round.prize)}</b>
     <span>До розыгрыша · {clock(remaining)}</span>
    </section>
    <div className="lottery-row"><span>Участников</span><b>{round.count.toLocaleString('ru-RU')}</b></div>
    <p>Один бесплатный билет на розыгрыш. У всех равные шансы. Победитель автоматически получит игровые рубли.</p>
    {round.ticket&&<div className="lottery-owned" role="status">Твой билет {ticket(round.ticket)}</div>}
   </>}
   {error&&<p role="alert">{error}</p>}
   {busy?<p role="status">Загрузка…</p>:error||round?.ticket||!remaining?
    <button type="button" onClick={()=>void load()}>Обновить</button>:
    <button className="lottery-join" type="button" onClick={()=>void load(round?.draw)}>Получить бесплатный билет</button>}
   {!!round?.history.length&&<section className="lottery-history">
    <b>Результаты розыгрышей</b>
    {round.history.map(r=><div className="lottery-row" key={r.draw_at}>
     <span>{date(r.draw_at)} · {ticket(r.winning_ticket)}</span>
     {r.ticket===r.winning_ticket?<strong>Твой выигрыш +{money(r.prize)}</strong>:<small>{r.ticket?'Твой '+ticket(r.ticket):'Без участия'}</small>}
    </div>)}
   </section>}
  </div>
 </GameDialog>
}

import {useEffect,useRef,useState} from 'react';
import {gameApi} from '../lib/gameApi';
import './Casino.css';

const names={wheel:'Рулетка',dice:'Кости',slots:'Слоты'};
type Game=keyof typeof names;
const options:Record<Game,[string,string,string,string][]> = {
 wheel:[['red','Красное','18 из 37','2'],['black','Чёрное','18 из 37','2'],['zero','Зеро','1 из 37','36']],
 dice:[['low','Меньше 7','15 из 36','2,3'],['seven','Ровно 7','6 из 36','5,7'],['high','Больше 7','15 из 36','2,3']],
 slots:[['spin','Барабаны','','']]
};
type Bet={game:Game;choice:string;stake:number;roundId:string};
type Round=Omit<Bet,'roundId'>&{round_id:string;draw:number[];paid:number};
type State={coins:number;round:Round|null;history:Round[]};
const money=(n:number)=>n.toLocaleString('ru-RU')+' ₽';
const delta=(r:Round)=>r.paid===r.stake?'Возврат':(r.paid>r.stake?'+':'')+money(r.paid-r.stake);
const symbols=['◆','♠','♥','★','7'];
const wheel=[0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26];
const color=(n:number)=>!n?'Зеро':wheel.indexOf(n)%2?'Красное':'Чёрное';
const outcome=({game,draw:d}:Round)=>game==='wheel'?d[0]+' · '+color(d[0]):game==='dice'?d[0]+' + '+d[1]+' = '+(d[0]+d[1]):d.map(i=>symbols[i]).join(' ');
function Table({game,draw}:{game:Game;draw?:number[]}){
 if(game==='wheel'){
  const n=draw?.[0];
  return <svg className="cs-wheel" viewBox="-100 -100 200 200" aria-hidden="true">
   <circle r="97" fill="#18202a" stroke="#e3b465" strokeWidth="4"/>
   <g transform={'rotate('+(-360*wheel.indexOf(n??0)/37)+')'}>{wheel.map((v,i)=><g key={v} transform={'rotate('+i*360/37+')'}>
    <path d="M-8 -94H8L5 -60H-5Z" fill={!i?'#148060':i%2?'#b83448':'#121620'} stroke="#e3b465" strokeWidth=".55"/>
    <text x="0" y="-76" textAnchor="middle" fill="white" fontSize="9">{v}</text></g>)}</g>
   <circle r="58" fill="#102c29" stroke="#e6bb74" strokeWidth="3"/>
   <circle r="48" fill={n===undefined?'#132721':!n?'#147654':wheel.indexOf(n)%2?'#a72841':'#131924'}/>
   <text y="14" textAnchor="middle" fontSize="42" fontWeight="bold" fill="#fff2cd">{n??'?'}</text>
   <path d="M-10 -99H10L0 -83Z" fill="#ffd88a"/>
  </svg>;
 }
 return <div className="cs-reels" aria-hidden="true">{(draw??(game==='dice'?[3,4]:[4,2,0])).map((v,i)=>
  <b key={i} className={game==='dice'?'cs-die':'cs-symbol cs-s'+v}>{game==='dice'?String.fromCodePoint(0x267f+v):symbols[v]}</b>)}</div>;
}
type Props={initData:string;balance:number;onBalance:(n:number)=>void;back:()=>void};
export function Casino({initData,balance,onBalance,back}:Props){
 const [game,setGame]=useState<Game>('wheel'),[choice,choose]=useState('red'),[stake,bet]=useState(1000);
 const [rows,history]=useState<Round[]>([]),[last,result]=useState<Round|null>(null);
 const [busy,wait]=useState(true),[msg,notice]=useState(''),[ready,enable]=useState(false);
 const [pending,retry]=useState<Bet|null>(null);
 const lock=useRef(false);
 useEffect(()=>{
  let live=true;
  gameApi<State>(initData,'casino_state').then(data=>{
   if(live){onBalance(data.coins);history(data.history);enable(true);}
  }).catch(()=>{if(live)notice('Не удалось загрузить баланс. Открой раздел заново.');})
   .finally(()=>{if(live)wait(false);});
  return()=>{live=false;};
 },[initData,onBalance]);
 async function play(){
  if(lock.current||busy||!ready)return;
  const request=pending??{game,choice,stake,roundId:crypto.randomUUID()};
  lock.current=true;wait(true);notice('');result(null);
  try{
   const [data]=await Promise.all([gameApi<State>(initData,'casino_play',request),new Promise(r=>setTimeout(r,650))]);
   if(!data.round||data.round.round_id!==request.roundId)throw Error();
   result(data.round);history(data.history);onBalance(data.coins);retry(null);
  }catch(e){
   if(e instanceof Error&&(e as Error&{status?:number}).status===409){notice(e.message);retry(null);}
   else{retry(request);notice('Нет ответа. Повтори запрос с тем же номером раунда.');}
  }finally{lock.current=false;wait(false);}
 }
 const disabled=busy||!!pending||!ready;
 const rule=options[game].find(o=>o[0]===choice)!;
 return <section className="cs-room" aria-label="Казино">
  <header><button type="button" aria-label="Назад в Ещё" onClick={back}>‹</button><h2>Казино</h2><strong>{money(balance)}</strong></header>
  <div className="cs-row">{(Object.keys(names) as Game[]).map(g=><button type="button" key={g} disabled={disabled} aria-pressed={g===game} onClick={()=>{if(g===game)return;setGame(g);choose(options[g][0][0]);result(null);notice('');}}>{names[g]}</button>)}</div>
  <div className="cs-table" data-moving={busy&&ready}>
   <Table game={game} draw={last?.draw}/>
   <div role="status">{msg||(busy?(ready?'Идёт раунд…':'Загрузка…'):last?<>{outcome(last)} <b data-sign={Math.sign(last.paid-last.stake)}>{delta(last)}</b></>:game==='slots'?'Собери три одинаковых символа':game==='dice'?'Угадай сумму двух костей':'Выбери цвет или зеро')}</div>
  </div>
  {game!=='slots'&&<div className="cs-row">{options[game].map(([id,label,,mult])=><button type="button" data-pick={id} key={id} disabled={disabled} aria-pressed={choice===id} onClick={()=>choose(id)}>{label}<small>×{mult}</small></button>)}</div>}
  <div className="cs-info">{game==='slots'?'Три одинаковых — ×12 (4%). Пара — возврат (48%). Иначе ставка сгорает.':rule[1]+' · Шанс '+rule[2]+' · Выплата '+money(Math.round(stake*Number(rule[3].replace(',','.'))))}</div>
  <div className="cs-row">{[1000,5000,10000,50000].map(n=><button type="button" key={n} disabled={disabled} aria-pressed={stake===n} onClick={()=>bet(n)}>{money(n)}</button>)}</div>
  <button type="button" className="cs-play" disabled={busy||!ready||(!pending&&stake>balance)} onClick={play}>{busy?'Подожди…':pending?'Повторить запрос':!ready?'Недоступно':stake>balance?'Не хватает ₽':'Сыграть за '+money(stake)}</button>
  <div className="cs-note">Только игровые ₽, без вывода. Выплата включает ставку.</div>
  {!!rows.length&&<div className="cs-history"><h3>Последние раунды</h3>{rows.map(r=><div key={r.round_id}><span>{names[r.game]} · {money(r.stake)}<small>{options[r.game].find(o=>o[0]===r.choice)?.[1]} → {outcome(r)}</small></span><b data-sign={Math.sign(r.paid-r.stake)}>{delta(r)}</b></div>)}</div>}
 </section>;
}

import {useEffect,useRef,useState} from 'react';
import {gameApi} from '../lib/gameApi';
import {GaragePlate} from './GaragePlate';
import './CollectorOrders.css';

type Match={id:number;plate:string;extra:number;total:number};
type Order={slot:number;title:string;pct:number;cap:number;paid:number|null;matches:Match[]};
type Board={day:string;orders:Order[]};
type Receipt={paid:number;coins:number;extra:number};
export type CollectorProps={
  initData:string; stars:ReadonlySet<number>|null; busy:boolean;
  checkStar:(id:number)=>boolean; settle:(id:number,receipt:Receipt)=>void;
  sync:()=>Promise<void>; lockSale:(busy:boolean)=>void;
};
const cash=(amount:number)=>amount.toLocaleString('ru-RU')+' ₽';
export function CollectorOrders({initData,stars,busy,checkStar,settle,sync,lockSale}:CollectorProps){
  const [board,setBoard]=useState<Board|null>(null);
  const [error,setError]=useState('');
  const [version,reload]=useState(0);
  const [expanded,expand]=useState(0);
  const [sending,setSending]=useState(false);
  const locked=useRef(false);
  useEffect(()=>{
    let live=true;
    setBoard(null);
    gameApi<Board>(initData,'collector_state').then(data=>{
      if(live)setBoard(data);
    }).catch(()=>{if(live)setError('Не удалось загрузить заказы. Повтори попытку.');});
    return ()=>{live=false;};
  },[initData,version]);
  useEffect(()=>{
    if(!board)return;
    const next=Date.parse(board.day+'T00:00:00+03:00')+86400000;
    const timer=setTimeout(()=>{if(!locked.current)reload(n=>n+1);},Math.max(60000,next-Date.now()+500));
    return ()=>clearTimeout(timer);
  },[board]);
  async function submit(order:Order,match:Match){
    if(!board||locked.current||busy||!stars||stars.has(match.id))return;
    if(!window.confirm('Продать '+match.plate+' коллекционеру за '+cash(match.total)+'? Доплата '+cash(match.extra)+' уже включена. Номер исчезнет из гаража.'))return;
    if(!checkStar(match.id)){setError('Номер защищён или избранное недоступно.');return;}
    locked.current=true;
    setSending(true);lockSale(true);setError('');
    try{
      const result=await gameApi<Receipt>(initData,'collector_sell',{day:board.day,slot:order.slot,id:match.id,total:match.total});
      settle(match.id,result);
      expand(0);
    }catch(e){
      setError(e instanceof Error?e.message:'Проверь состояние заказа.');
      try{await sync();}catch{setError('Не удалось проверить результат. Обнови гараж.');}
    }finally{
      setBoard(null);reload(n=>n+1);setSending(false);lockSale(false);locked.current=false;
    }
  }
  return <section className="co-panel" aria-label="Заказы коллекционеров">
    <div className="co-row"><b>До 00:00 МСК</b>
      <button type="button" disabled={busy||sending} onClick={()=>{setError('');reload(n=>n+1);}}>Обновить</button>
    </div>
    <p>Каждый заказ можно выполнить раз в день. Доплата считается от базовой цены. Цифры региона не учитываются.</p>
    {error&&<p role="alert">{error}</p>}
    {!board&&!error&&<p role="status">Загружаем заказы…</p>}
    {board?.orders.map(order=>{
      const choices=order.matches.filter(m=>stars&&!stars.has(m.id));
      const open=expanded===order.slot;
      return <article key={order.slot}>
        <strong>{order.title}</strong>
        {order.paid!==null?<p className="co-paid">✓ Выполнено · получено {cash(order.paid)}</p>:<>
          <div className="co-row"><b>+{order.pct}% · до {cash(order.cap)}</b>
            <button type="button" disabled={!choices.length||busy} aria-expanded={open}
              onClick={()=>expand(open?0:order.slot)}>{open?'Скрыть':choices.length?'Выбрать ('+choices.length+')':'Нет номеров'}</button>
          </div>
          {open&&choices.map(m=><div className="co-match" key={m.id}>
            <GaragePlate plate={m.plate} kind="civilian"/>
            <small>Включая доплату {cash(m.extra)}</small>
            <button type="button" disabled={busy||sending} onClick={()=>void submit(order,m)}>Продать за {cash(m.total)}</button>
          </div>)}
        </>}
      </article>;
    })}
    <p>Подходят свободные гражданские номера из гаража, кроме мифических, событийных и избранных. Номера в сейфе, на машине, торгах и в обменах защищены.</p>
  </section>;
}

import {useState} from 'react';
import {gameApi} from '../lib/gameApi';
import {GameDialog} from './GameDialog';
import './Promo.css';

const rewards={coins:'Игровые рубли',tickets:'Билеты',vip:'VIP в днях',common:'Обычный контейнер',rare:'Редкий контейнер',epic:'Эпический контейнер',legendary:'Легендарный контейнер'};
type Kind=keyof typeof rewards;
type Campaign={code:string;kind:Kind;amount:number;cap:number;used:number;active:boolean;expires:string};
function label(k:Kind,n:number){
 return k==='coins'?n.toLocaleString('ru-RU')+' ₽':k==='tickets'?'Билеты × '+n:k==='vip'?'VIP на '+n+' дн.':rewards[k];
}
export function Promo({initData,admin=false,onReward}:{initData:string;admin?:boolean;onReward?:(coins:number,tickets:number)=>void}){
 const [open,show]=useState(false);
 const [busy,wait]=useState(false);
 const [message,tell]=useState('');
 const [code,edit]=useState('');
 const [kind,select]=useState<Kind>('coins');
 const [items,list]=useState<Campaign[]>([]);
 const max=kind==='coins'?10000000:kind==='tickets'?1000:kind==='vip'?365:1;
 async function run(action:string,payload:Record<string,unknown>={}){
  if(busy)return;
  wait(true);tell('');
  try{
   if(action==='promo_redeem'){
    const r=await gameApi<{coins:number;tickets:number;kind:Kind;amount:number}>(initData,action,payload);
    onReward?.(r.coins,r.tickets);
    tell('Получено · '+label(r.kind,r.amount));edit('');
   }else{
    const r=await gameApi<{items:Campaign[]}>(initData,action,payload);
    list(r.items);
    if(action==='promo_create'){tell('Код '+code+' активен');edit('');}
    if(action==='promo_disable')tell('Код отключён');
   }
  }catch(e){tell(e instanceof Error?e.message:'Попробуй ещё раз');}
  finally{wait(false);}
 }
 return <>
  <button type="button" className="mh-return" onClick={()=>{show(true);tell('');if(admin)void run('promo_list')}}>{admin?'Управление промокодами':'Промокоды'}</button>
  {open&&<GameDialog title={admin?'Управление промокодами':'Промокод из TikTok'} locked={busy} onClose={()=>show(false)}>
   <div className="promo-panel">
    <form onSubmit={e=>{
     e.preventDefault();
     const data=new FormData(e.currentTarget);
     void run(admin?'promo_create':'promo_redeem',admin?{code,kind,amount:Number(data.get('amount')||1),cap:Number(data.get('cap')),hours:Number(data.get('hours'))}:{code});
    }}>
     <label>Промокод<input required value={code} minLength={4} maxLength={32} pattern="[-A-Z0-9_]{4,32}" title="4–32 символа, латиница, цифры, дефис или подчёркивание" placeholder="Введи код" autoCapitalize="characters" onChange={e=>{edit(e.target.value.trim().toUpperCase());tell('')}}/></label>
     {admin&&<>
      <label>Награда<select value={kind} onChange={e=>select(e.target.value as Kind)}>{Object.entries(rewards).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
      {max>1&&<label>Количество<input key={kind} name="amount" type="number" min="1" max={max} required defaultValue={kind==='coins'?150000:1}/></label>}
      <label>Лимит активаций<input name="cap" type="number" min="1" max="100000" required defaultValue="100"/></label>
      <label>Срок в часах<input name="hours" type="number" min="1" max="8760" required defaultValue="24"/></label>
     </>}
     <button disabled={busy}>{busy?'Подожди…':admin?'Создать и запустить':'Активировать'}</button>
    </form>
    <strong role="status">{message}</strong>
    {admin&&<button disabled={busy} onClick={()=>run('promo_list')}>Обновить статистику</button>}
    {admin&&items.map(c=><article key={c.code}>
     <b>{c.code} · {c.used}/{c.cap}</b>
     <span>{label(c.kind,c.amount)}</span>
     <span>{!c.active?'Отключён':c.used>=c.cap?'Лимит исчерпан':Date.parse(c.expires)<=Date.now()?'Срок истёк':'До '+new Date(c.expires).toLocaleString('ru-RU')}</span>
     {c.active&&c.used<c.cap&&Date.parse(c.expires)>Date.now()&&<button disabled={busy} onClick={()=>{if(window.confirm('Отключить '+c.code+' навсегда?'))void run('promo_disable',{code:c.code})}}>Отключить</button>}
    </article>)}
   </div>
  </GameDialog>}
 </>;
}

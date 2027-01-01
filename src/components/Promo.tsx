import {useState} from 'react';
import {gameApi} from '../lib/gameApi';
import {GameDialog} from './GameDialog';
import './Promo.css';

const rewards={coins:'Игровые рубли',tickets:'Билеты',vip:'VIP в днях',common:'Обычный контейнер',rare:'Редкий контейнер',epic:'Эпический контейнер',legendary:'Легендарный контейнер'};
type Kind=keyof typeof rewards;
type Bundle=Partial<Record<Kind,number>>;
const kinds=Object.keys(rewards) as Kind[];
const limit=(k:Kind)=>k==='coins'?10000000:k==='tickets'?1000:k==='vip'?365:10;
function describe(c:{rewards?:Bundle;kind:Kind;amount:number}){
 const bundle:Bundle=c.rewards??{[c.kind]:c.amount};
 return kinds.filter(k=>bundle[k]).map(k=>label(k,bundle[k]!)).join(' + ');
}
type Campaign={rewards?:Bundle;code:string;kind:Kind;amount:number;cap:number;used:number;active:boolean;expires:string};
function label(k:Kind,n:number){
 return k==='coins'?n.toLocaleString('ru-RU')+' ₽':k==='tickets'?'Билеты × '+n:k==='vip'?'VIP на '+n+' дн.':rewards[k]+' × '+n;
}
export function Promo({initData,admin=false,onReward}:{initData:string;admin?:boolean;onReward?:(coins:number,tickets:number)=>void}){
 const [open,show]=useState(false);
 const [busy,wait]=useState(false);
 const [message,tell]=useState('');
 const [code,edit]=useState('');
 const [enabled,enable]=useState<Kind[]>(['coins']);
 const [count,setCount]=useState('10');
 const [filter,setFilter]=useState('');
 const [last,setLast]=useState('');
 const codes=code.toUpperCase().split(/[,;\s]+/).filter(Boolean);
 function generate(){
  const size=Number(count);
  if(!Number.isInteger(size)||size<1||size>100)return tell('Укажи от 1 до 100 кодов');
  const next=new Set<string>();
  while(next.size<size)next.add('NM-'+Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join(''));
  edit([...next].join('\n'));tell('');
 }
 async function copy(value:string){
  try{await navigator.clipboard.writeText(value);tell('Список скопирован');}
  catch{tell('Выдели и скопируй список вручную');}
 }
 const [items,list]=useState<Campaign[]>([]);
 async function run(action:string,payload:Record<string,unknown>={}){
  if(busy)return;
  wait(true);tell('');
  try{
   if(action==='promo_redeem'){
    const r=await gameApi<{coins:number;tickets:number;rewards?:Bundle;kind:Kind;amount:number}>(initData,action,payload);
    onReward?.(r.coins,r.tickets);
    tell('Получено · '+describe(r));edit('');
   }else{
    const r=await gameApi<{items:Campaign[]}>(initData,action,payload);
    list(r.items);
    if(action==='promo_batch'){setLast(codes.join('\n'));tell('Создано кодов — '+codes.length);edit('');}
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
     if(!admin){void run('promo_redeem',{code});return;}
     if(!codes.length||codes.length>100||codes.some(c=>!/^[-A-Z0-9_]{4,32}$/.test(c)))return tell('Введи 1–100 кодов по 4–32 символа. Допустимы A–Z, цифры, дефис и подчёркивание.');
     if(new Set(codes).size!==codes.length)return tell('В списке есть повторы');
     if(!enabled.length)return tell('Выбери хотя бы одну награду');
     const bundle=Object.fromEntries(enabled.map(k=>[k,Number(data.get(k))]));
     void run('promo_batch',{codes,rewards:bundle,cap:Number(data.get('cap')),hours:Number(data.get('hours'))});
    }}>
    {!admin?<label>Промокод<input required value={code} minLength={4} maxLength={32} pattern="[-A-Z0-9_]{4,32}" placeholder="Введи код" onChange={e=>{edit(e.target.value.trim().toUpperCase());tell('')}}/></label>:<>
      <label>Коды · {codes.length} из 100<textarea rows={3} disabled={busy} placeholder="По одному в строке или через запятую" value={code} onChange={e=>{edit(e.target.value.toUpperCase());tell('')}}/></label>
      <div className="promo-line"><input aria-label="Сколько кодов создать" type="number" value={count} min={1} max={100} onChange={e=>setCount(e.target.value)}/><button type="button" disabled={busy} onClick={generate}>{code?'Заменить список':'Сгенерировать'}</button></div>
      <b>Награды за каждый код</b>
      {kinds.map(k=><div key={k} className="promo-line">
       <label><input type="checkbox" checked={enabled.includes(k)} onChange={e=>enable(e.target.checked?[...enabled,k]:enabled.filter(x=>x!==k))}/>{rewards[k]}</label>
       {enabled.includes(k)&&<input aria-label={'Количество · '+rewards[k]} name={k} type="number" min={1} max={limit(k)} required defaultValue={k==='coins'?150000:1}/>}
      </div>)}
      <label>Активаций на каждый код<input name="cap" type="number" min="1" max="100000" required defaultValue="100"/></label>
      <label>Срок в часах<input name="hours" type="number" min="1" max="8760" required defaultValue="24"/></label>
     </>}
     <button disabled={busy}>{busy?'Подожди…':admin?'Запустить · '+codes.length:'Активировать'}</button>
    </form>
    <strong role="status">{message}</strong>
    {admin&&last&&<><textarea aria-label="Последняя партия" readOnly value={last}/><button type="button" onClick={()=>copy(last)}>Скопировать созданные коды</button></>}
    {admin&&<input type="search" placeholder="Поиск по коду" value={filter} onChange={e=>setFilter(e.target.value.toUpperCase())}/>}
    {admin&&<button disabled={busy} onClick={()=>run('promo_list')}>Обновить статистику</button>}
    {admin&&items.filter(c=>c.code.includes(filter.trim())).map(c=><article key={c.code}>
     <b>{c.code} · {c.used}/{c.cap}</b>
     <span>{describe(c)}</span>
     <span>{!c.active?'Отключён':c.used>=c.cap?'Лимит исчерпан':Date.parse(c.expires)<=Date.now()?'Срок истёк':'До '+new Date(c.expires).toLocaleString('ru-RU')}</span>
     {c.active&&c.used<c.cap&&Date.parse(c.expires)>Date.now()&&<button disabled={busy} onClick={()=>{if(window.confirm('Отключить '+c.code+' навсегда?'))void run('promo_disable',{code:c.code})}}>Отключить</button>}
    </article>)}
   </div>
  </GameDialog>}
 </>;
}

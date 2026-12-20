import { useState, type CSSProperties } from 'react';
import { gameApi } from '../lib/gameApi';
import type { TelegramWebApp } from '../lib/telegram';
import './StarsShop.css';
export type ShopItem = {id:string;slot:string;name:string;price:number;color:string;icon:string;description:string;slots:number};
export type ShopState = {catalog:ShopItem[];owned:string[];equipped:Record<string,string>;username:string|null;vault_slots:number;enabled:boolean};
const groups:Record<string,string[]>={ 'Рамки':['frame'], 'Эффекты':['effect'], 'Гараж':['garage'], 'Профиль':['nick','avatar','profile','title','badge'], 'Авто':['car'], 'Улучшения':['vault'] };
export function equippedItem(state:ShopState|null,slot:string) {
 return state?.catalog.find(i=>i.id===state.equipped[slot] && i.slot===slot);
}
export function shopStyles(state:ShopState|null):CSSProperties {
 const css:Record<string,string>={};
 for(const slot of ['frame','effect','garage','nick','avatar','profile','title','badge','car']){
  const item=equippedItem(state,slot); if(item) css['--shop-'+slot]=item.color;
 }
 return css as CSSProperties;
}
export function ShopProfile({state}:{state:ShopState|null}){
 if(!state)return null;
 const title=equippedItem(state,'title'),badge=equippedItem(state,'badge'),nick=equippedItem(state,'nick');
 const username=state.username?'@'+state.username:'Игрок N0MER0K';
 return <div className={'ss-profile '+(equippedItem(state,'profile')?'ss-profile-animated':'')} style={shopStyles(state)}>
   <div className="ss-avatar">{username.replace('@','').slice(0,1).toUpperCase()}</div>
   <div className="ss-profile-text"><b className={nick?'ss-nick-'+nick.id.split('-')[1]:''}>{username} {badge?.icon}</b><small>{title?title.icon+' '+title.name:'Коллекционер номеров'}</small></div>
 </div>;
}
function Preview({item}:{item:ShopItem}){
 return <div className={'ss-preview ss-preview-'+item.slot} style={{'--preview':item.color} as CSSProperties}>
 {item.slot==='frame'?<div className="ss-plate"><b>А777АА</b><span>777<small>RUS</small></span></div>:<span aria-hidden="true">{item.icon}</span>}
 {item.slot==='vault'&&<b>+{item.slots}</b>}
 </div>;
}
export function StarsShop({tg,state,refresh,onEquip,error}:{tg:TelegramWebApp|null;state:ShopState|null;refresh:()=>Promise<ShopState>;onEquip:(slot:string,id:string|null)=>Promise<void>;error:string}){
 const [category,setCategory]=useState('Все');
 const [ownedOnly,setOwnedOnly]=useState(false);
 const [selected,setSelected]=useState<ShopItem|null>(null);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const pause=(ms:number)=>new Promise<void>(resolve=>window.setTimeout(resolve,ms));
 async function buy(item:ShopItem){
  if(!tg?.initData||!tg.openInvoice||!state?.enabled||busy)return;
  setBusy(true);setMessage('');
  try{
   const invoice=await gameApi<{invoice_url:string}>(tg.initData,'shop_create_invoice',{itemId:item.id});
   const before=state.vault_slots;
   tg.openInvoice(invoice.invoice_url,status=>{
    void(async()=>{
     try{
      if(status==='paid'||status==='pending'){
       setMessage('Проверяем подтверждение Telegram…');
       for(let n=0;n<6;n++){
        const next=await refresh();
        if(item.slots>0?next.vault_slots>=before+item.slots:next.owned.includes(item.id)){
         setMessage('Покупка получена!');setSelected(null);return;
        }
        await pause(1200);
       }
       setMessage('Подтверждение ещё не поступило. Обнови покупки позже. Не оплачивай повторно.');
      }else setMessage(status==='failed'?'Оплата не завершена.':'Оплата отменена.');
     }catch{setMessage('Не удалось проверить покупку. Обнови список позже.');}
     finally{setBusy(false);}
    })();
   });
  }catch(e){setMessage(e instanceof Error?e.message:'Не удалось открыть оплату');setBusy(false);}
 }
 async function equip(item:ShopItem){
  if(busy)return;
  setBusy(true);setMessage('');
  try{await onEquip(item.slot,state?.equipped[item.slot]===item.id?null:item.id);setSelected(null);}
  catch(e){setMessage(e instanceof Error?e.message:'Не удалось применить предмет');}
  finally{setBusy(false);}
 }
 const items=(state?.catalog||[]).filter(i=>(category==='Все'||groups[category]?.includes(i.slot))&&(!ownedOnly||state?.owned.includes(i.id)));
 return <section className="stars-shop">
  <header className="ss-hero"><span>✦ N0MER0K STORE</span><h2>Магазин</h2><p>Твой стиль. Твои правила.</p><small>Без влияния на редкость и шансы выпадения.</small></header>
  <ShopProfile state={state}/>
  <div className="ss-toolbar"><button type="button" className={!ownedOnly?'ss-active':''} onClick={()=>setOwnedOnly(false)}>Каталог</button><button type="button" className={ownedOnly?'ss-active':''} onClick={()=>setOwnedOnly(true)}>Мои покупки · {state?.owned.length??0}</button><button type="button" disabled={busy} onClick={()=>{void refresh().catch(e=>setMessage(String(e.message||e)));}}>↻</button></div>
  <div className="ss-tabs">{['Все',...Object.keys(groups)].map(g=><button type="button" key={g} aria-pressed={category===g} className={category===g?'ss-active':''} onClick={()=>setCategory(g)}>{g}</button>)}</div>
  {state&&!state.enabled&&<p className="ss-notice">Каталог открыт для просмотра. Оплата новых товаров пока не активирована.</p>}
  {error&&!state&&<p className="ss-notice">Не удалось загрузить магазин. {error}</p>}
  {!state&&!error&&<p className="ss-notice">Загрузка каталога…</p>}
  {message&&<p className="ss-notice" role="status">{message}</p>}
  {state&&items.length===0&&<p className="ss-notice">В этой категории пока ничего нет.</p>}
  <div className="ss-grid">{items.map(item=>{
   const owned=state?.owned.includes(item.id),active=state?.equipped[item.slot]===item.id;
   return <button type="button" className="ss-item" key={item.id} disabled={busy} onClick={()=>{setSelected(item);setMessage('');}}><Preview item={item}/><b>{item.name}</b><span className="ss-price">{active?'✓ Надето':owned?'В коллекции':item.price+' ⭐'}</span></button>;
  })}</div>
  <p className="ss-footer">Украшения покупаются навсегда. Оплата через Telegram Stars. Поддержка: /paysupport в боте.</p>
  {selected&&<div className="ss-backdrop" onClick={()=>{if(!busy)setSelected(null);}}><section className="ss-dialog" role="dialog" aria-modal="true" aria-label={selected.name} onClick={e=>e.stopPropagation()}>
    <button className="ss-close" type="button" aria-label="Закрыть" disabled={busy} onClick={()=>setSelected(null)}>×</button><Preview item={selected}/><h3>{selected.name}</h3><p>{selected.description}</p>
    {selected.slots>0&&<p>Вместимость сейфа: {state?.vault_slots??3} → {(state?.vault_slots??3)+selected.slots}</p>}
    {message&&<p role="status">{message}</p>}
    {state?.owned.includes(selected.id)?<button type="button" className="ss-buy" disabled={busy} onClick={()=>void equip(selected)}>{busy?'Обработка…':state.equipped[selected.slot]===selected.id?'Снять':'Надеть'}</button>:<button type="button" className="ss-buy" disabled={busy||!state?.enabled||!tg?.initData} onClick={()=>void buy(selected)}>{busy?'Обработка…':state?.enabled?'Подтвердить · '+selected.price+' ⭐':'Оплата пока недоступна'}</button>}
   </section></div>}
 </section>;
}

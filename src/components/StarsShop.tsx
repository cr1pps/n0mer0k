import { useEffect, useState, type CSSProperties } from 'react';
import { gameApi } from '../lib/gameApi';
import type { TelegramWebApp } from '../lib/telegram';
import './StarsShop.css';
export type ShopItem = {id:string;slot:string;name:string;price:number;color:string;icon:string;description:string;slots:number};
export type ShopState = {catalog:ShopItem[];owned:string[];equipped:Record<string,string>;username:string|null;vault_slots:number;vip_until?:string|null;prestige_rank?:number;enabled:boolean};
const groups:Record<string,string[]>={ 'Рамки':['frame'], 'Эффекты':['effect'], 'Гараж':['garage'], 'Профиль':['nick','avatar','profile','title','badge'], 'Авто':['car'], 'Улучшения':['vault'] };
export function equippedItem(state:ShopState|null,slot:string) {
 return state?.catalog.find(i=>i.id===state.equipped[slot] && i.slot===slot);
}
export function vipActive(state:ShopState|null){
 return Boolean(state?.vip_until && Date.parse(state.vip_until)>Date.now());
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
   <div className="ss-profile-text"><b className={nick?'ss-nick-'+nick.id.split('-')[1]:''}>{username} {Boolean(state.prestige_rank)&&<span title={'Возрождение '+state.prestige_rank}>🦅 {state.prestige_rank}</span>} {badge?.icon} {vipActive(state)&&<span className="ss-vip-badge">VIP</span>}</b><small>{title?title.icon+' '+title.name:'Коллекционер номеров'}</small></div>
 </div>;
}
function PlatePreview({item}:{item:ShopItem}){
 const variant=item.id.replace('frame-','');
 return <svg className="ss-registration" viewBox="0 0 544 136" role="img" aria-label={item.name+': А777АА 777 RUS'} style={{'--preview':item.color} as CSSProperties}>
  <rect x="5" y="5" width="534" height="126" rx="14" className={'ss-plate-frame ss-frame-'+variant}/>
  <rect x="12" y="12" width="520" height="112" rx="9" fill="#fafafa" stroke="#181b20" strokeWidth="3"/>
  <rect x="17" y="17" width="510" height="102" rx="6" fill="none" stroke="#bfc2c5" strokeWidth="1.5"/>
  <path d="M398 13V123" stroke="#171717" strokeWidth="3"/>
  <text className="ss-registration-body" x="30" y="95" textLength="350" lengthAdjust="spacingAndGlyphs">А777АА</text>
  <text className="ss-registration-region" x="465" y="70" textAnchor="middle" textLength="102" lengthAdjust="spacingAndGlyphs">777</text>
  <text className="ss-registration-rus" x="416" y="101">RUS</text>
  <rect x="475" y="80" width="39" height="22" rx="1" fill="#fff" stroke="#252525" strokeWidth="1.1"/>
  <path d="M476 87.5H513V94.5H476Z" fill="#1749ae"/>
  <path d="M476 94.5H513V101H476Z" fill="#d82432"/>
 </svg>;
}
function ProductArtwork({item}:{item:ShopItem}){
 const [failed,setFailed]=useState(false);
 if(failed)return <span className="ss-art-fallback" aria-hidden="true">{item.icon}</span>;
 return <img className="ss-product-art" src={import.meta.env.BASE_URL+'assets/shop/'+encodeURIComponent(item.id)+'.svg'} alt={item.name} width={320} height={180} loading="lazy" decoding="async" onError={()=>setFailed(true)}/>;
}
function Preview({item}:{item:ShopItem}){
 return <div className={'ss-preview ss-preview-'+item.slot} style={{'--preview':item.color} as CSSProperties}>
 {item.slot==='frame'?<PlatePreview item={item}/>:<ProductArtwork key={item.id} item={item}/>}
 </div>;
}
export function StarsShop({tg,state,refresh,onEquip,error}:{tg:TelegramWebApp|null;state:ShopState|null;refresh:()=>Promise<ShopState>;onEquip:(slot:string,id:string|null)=>Promise<void>;error:string}){
 const [category,setCategory]=useState('Все');
 const [department,setDepartment]=useState<'items'|'vip'>('items');
 const [clock,setClock]=useState(Date.now);
 useEffect(()=>{const timer=window.setInterval(()=>setClock(Date.now()),1000);return ()=>window.clearInterval(timer);},[]);
 const vip=state?.catalog.find(i=>i.slot==='vip');
 const vipUntil=state?.vip_until?Date.parse(state.vip_until):0;
 const remaining=Math.max(0,vipUntil-clock);
 const activeVip=remaining>0;
 const remainingLabel=remaining>=86400000?Math.ceil(remaining/86400000)+' дн.':Math.ceil(remaining/60000)+' мин.';
 const [ownedOnly,setOwnedOnly]=useState(false);
 const [selected,setSelected]=useState<ShopItem|null>(null);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const pause=(ms:number)=>new Promise<void>(resolve=>window.setTimeout(resolve,ms));
 async function buy(item:ShopItem){
  if(!tg?.initData||!tg.openInvoice||!state?.enabled||busy)return;
  setBusy(true);setMessage('');
  try{
   const invoice=await gameApi<{invoice_url:string;order_id:string}>(tg.initData,'shop_create_invoice',{itemId:item.id});
   tg.openInvoice(invoice.invoice_url,status=>{
    void(async()=>{
     try{
      if(status==='paid'||status==='pending'){
       setMessage('Проверяем подтверждение Telegram…');
       for(let n=0;n<6;n++){
        const receipt=await gameApi<{status:string;item_id:string}>(tg.initData,'shop_order_status',{orderId:invoice.order_id});
        if(receipt.status==='paid'&&receipt.item_id===item.id){
         await refresh();setMessage(item.slot==='vip'?'VIP активирован!':'Покупка получена!');setSelected(null);return;
        }
        if(receipt.status==='refunded'){setMessage('Заказ не выдан. Запрошен возврат Stars. Поддержка: /paysupport.');return;}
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
 const items=(state?.catalog||[]).filter(i=>i.slot!=='vip'&&(category==='Все'||groups[category]?.includes(i.slot))&&(!ownedOnly||state?.owned.includes(i.id)));
 return <section className="stars-shop">
  <header className="ss-hero ss-hero-compact"><div><span>✦ N0MER0K STORE</span><h2>Магазин</h2><p>Твой стиль. Твои правила.</p></div><svg viewBox="0 0 60 60" aria-hidden="true"><path d="M13 21h34l-3 32H16Z" fill="#71552e" stroke="#e8c98d" strokeWidth="2"/><path d="M22 22v-6a8 8 0 0 1 16 0v6" fill="none" stroke="#e8c98d" strokeWidth="3" strokeLinecap="round"/><path d="m30 29 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z" fill="#f3d9a1"/></svg></header>
  <ShopProfile state={state}/>
  <button type="button" className="ss-universal-vip" aria-pressed={department==='vip'} onClick={()=>{setDepartment(department==='vip'?'items':'vip');setOwnedOnly(false);}}><span className="ss-vip-crown">♛</span><span><b>VIP N0MER0K</b><small>{activeVip?'Активен · '+remainingLabel:'30 дней · '+(vip?vip.price+' ⭐':'Премиум-статус')}</small></span><strong>{department==='vip'?'К предметам ›':'Подробнее ›'}</strong></button>
  {department==='items'&&<>
  <div className="ss-toolbar"><button type="button" className={!ownedOnly?'ss-active':''} onClick={()=>setOwnedOnly(false)}>Каталог</button><button type="button" className={ownedOnly?'ss-active':''} onClick={()=>setOwnedOnly(true)}>Мои покупки · {state?.owned.length??0}</button><button type="button" disabled={busy} onClick={()=>{void refresh().catch(e=>setMessage(String(e.message||e)));}}>↻</button></div>
  <div className="ss-tabs ss-category-grid">{['Все',...Object.keys(groups)].map(g=><button type="button" key={g} aria-pressed={category===g} className={category===g?'ss-active':''} onClick={()=>setCategory(g)}><span aria-hidden="true">{{'Все':'▦','Рамки':'▱','Эффекты':'✦','Гараж':'⌂','Профиль':'◎','Авто':'🚘','Улучшения':'◆'}[g]??'✦'}</span><b>{g}</b></button>)}</div>
  </>}
  {state&&!state.enabled&&<p className="ss-notice">Каталог открыт для просмотра. Оплата новых товаров пока не активирована.</p>}
  {error&&!state&&<p className="ss-notice">Не удалось загрузить магазин. {error}</p>}
  {!state&&!error&&<p className="ss-notice">Загрузка каталога…</p>}
  {message&&<p className="ss-notice" role="status">{message}</p>}
  {department==='vip'&&vip&&<div className="ss-vip-card">
   <Preview item={vip}/><span className="ss-vip-badge">N0MER0K VIP</span><h3>VIP на 30 дней</h3>
   <p>{activeVip?'Активен до '+new Date(vipUntil).toLocaleString('ru-RU')+' · '+remainingLabel:'Разовая покупка · без автопродления'}</p>
   <ul><li>Золотой VIP-значок и оформление профиля</li><li>Эксклюзивная золотая рамка номера</li><li>Золотая тема гаража</li></ul>
   <small>Выбранные личные украшения сохраняются и имеют приоритет. VIP не меняет шансы выпадения.</small>
   <button type="button" className="ss-buy" disabled={busy} onClick={()=>{setSelected(vip);setMessage('');}}>{activeVip?'Продлить на 30 дней':'Купить VIP'} · {vip.price} ⭐</button>
  </div>}
  {department==='items'&&<>
  {state&&items.length===0&&<p className="ss-notice">В этой категории пока ничего нет.</p>}
  <div className="ss-grid">{items.map(item=>{
   const owned=state?.owned.includes(item.id),active=state?.equipped[item.slot]===item.id;
   return <button type="button" className="ss-item" key={item.id} disabled={busy} onClick={()=>{setSelected(item);setMessage('');}}><Preview item={item}/><b>{item.name}</b><small className="ss-card-desc">{item.description}</small><span className={'ss-price'+(active?' ss-equipped-price':owned?' ss-owned-price':'')}>{active?'✓ Надето':owned?'Куплено':item.price+' ⭐'}</span></button>;
  })}</div>
  </>}
  <p className="ss-footer">Украшения покупаются навсегда, VIP действует 30 дней. Оплата через Telegram Stars. Поддержка: /paysupport в боте.</p>
  {selected&&<div className="ss-backdrop" onClick={()=>{if(!busy)setSelected(null);}}><section className="ss-dialog" role="dialog" aria-modal="true" aria-label={selected.name} onClick={e=>e.stopPropagation()}>
    <button className="ss-close" type="button" aria-label="Закрыть" disabled={busy} onClick={()=>setSelected(null)}>×</button><Preview item={selected}/><h3>{selected.name}</h3><p>{selected.description}</p>
    {selected.slot==='vip'&&<p>Срок: 30 дней. {activeVip?'Продление прибавит 30 дней к текущему сроку.':'Срок начнётся после подтверждения платежа.'} Автоматических списаний нет.</p>}
    {selected.slots>0&&<p>Вместимость сейфа: {state?.vault_slots??3} → {(state?.vault_slots??3)+selected.slots}</p>}
    {message&&<p role="status">{message}</p>}
    {selected.slot!=='vip'&&state?.owned.includes(selected.id)?<button type="button" className="ss-buy" disabled={busy} onClick={()=>void equip(selected)}>{busy?'Обработка…':state.equipped[selected.slot]===selected.id?'Снять':'Надеть'}</button>:<button type="button" className="ss-buy" disabled={busy||!state?.enabled||!tg?.initData} onClick={()=>void buy(selected)}>{busy?'Обработка…':state?.enabled?'Подтвердить · '+selected.price+' ⭐':'Оплата пока недоступна'}</button>}
   </section></div>}
 </section>;
}

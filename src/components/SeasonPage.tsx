import {useEffect,useState} from 'react';
import {gameApi} from '../lib/gameApi';
import {getTelegram} from '../lib/telegram';
import './Social.css';
import './SeasonPage.css';
type Tier={tier:number;target:number;reward:number;claimed:boolean;tickets:number;box:string|null;premium_claimed?:boolean;premium_reward?:number};
type Prize={kind:'plate';item:{plate:string;reward:number;rarity:string}}|{kind:'car';car_id:string;rarity:string};
type Box={id:string;tier:number;name:string;plate_chance:number;plate_rarity:string;car_rarity:string;opened:boolean;prize:Prize|null};
const boxNames:Record<string,string>={silver:'Серебряный ящик',gold:'Золотой ящик',final:'Финальный ящик'};
const rarityNames:Record<string,string>={common:'Обычные+',rare:'Редкие+',epic:'Эпические+',legendary:'Легендарные+'};
const prizeLabel=(p:Prize)=>p.kind==='plate'?p.item.plate+' · '+money(p.item.reward)+' ₽':p.car_id.replace(/[-_]/g,' ').toUpperCase()+' · авто';
type Hall={season_id:number;place:number;username:string;plate:string;reward:number;mine:boolean};
type Season={id:number;starts_at:string;ends_at:string;spins:number;tickets:number;premium?:boolean;premium_price?:number;premium_sale_open?:boolean;premium_enabled?:boolean;boxes:Box[];tiers:Tier[];hall:Hall[]};
type Prestige={rank:number;level:number;required:number;sale_bonus:number;xp_bonus:number;next_reward:number;eligible:boolean};
type Player={coins:number;xp:number;level:number;achievements:Record<string,boolean>};
const money=(n:number)=>Number(n).toLocaleString('ru-RU');
function remaining(s:Season){const hours=Math.max(0,Math.ceil((Date.parse(s.ends_at)-Date.now())/3600000));return Math.floor(hours/24)+' д. '+hours%24+' ч.';}
export function SeasonBanner({initData,onOpen}:{initData:string;onOpen:()=>void}){
 const [state,setState]=useState<Season|null>(null);
 useEffect(()=>{let alive=true;let previous:number|null=null;const load=()=>gameApi<Season>(initData,'season_state').then(s=>{if(!alive||!s)return;if(previous!==null&&previous!==s.id){window.location.reload();return;}previous=s.id;setState(s)}).catch(()=>{});void load();const t=window.setInterval(()=>{if(document.visibilityState==='visible')void load()},60000);return()=>{alive=false;window.clearInterval(t)};},[initData]);
 return <button className="se-banner" type="button" onClick={onOpen}><b>🏁 {state?'Сезон '+state.id:'Сезон'}</b><span>{state?'До конца '+remaining(state):'Батл-пасс'}</span><strong>›</strong></button>;
}
export function SeasonPage({initData,onBalance,onTickets,onInventoryChanged,onBack}:{initData:string;onBalance:(n:number)=>void;onTickets:(n:number)=>void;onInventoryChanged:()=>Promise<void>;onBack:()=>void}){
 const [state,setState]=useState<Season|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [reveal,setReveal]=useState<Prize|null>(null);
 const [reload,setReload]=useState(0);
 useEffect(()=>{let alive=true;gameApi<Season>(initData,'season_state').then(s=>{if(alive){setState(s);onTickets(s.tickets);}}).catch(e=>{if(alive)setError(e.message)});return()=>{alive=false};},[initData,onTickets,reload]);
 async function claim(t:Tier){if(!state||busy)return;setBusy(true);try{const r=await gameApi<{state:Season;coins:number;paid:number}>(initData,'season_pass_claim',{seasonId:state.id,tier:t.tier});setState(r.state);onBalance(r.coins);onTickets(r.state.tickets);setNotice('Получено '+money(r.paid)+' ₽ и сезонные награды');}catch(e){setError(e instanceof Error?e.message:'Ошибка');}finally{setBusy(false);}}
 async function openBox(box:Box){if(busy||box.opened)return;setBusy(true);setError('');try{const r=await gameApi<{state:Season;coins:number;prize:Prize}>(initData,'season_box_open',{boxId:box.id});setState(r.state);onTickets(r.state.tickets);onBalance(r.coins);setReveal(r.prize);await onInventoryChanged().catch(()=>{});}catch(e){setError(e instanceof Error?e.message:'Ошибка');}finally{setBusy(false);}}
 const [tab,setTab]=useState<'pass'|'boxes'|'hall'|'premium'>('pass');
 const [paying,setPaying]=useState(false),[payConfirm,setPayConfirm]=useState(false);
 const [paymentMessage,setPaymentMessage]=useState('');
 async function buyPremium(){
  if(!state||state.premium||paying||!state.premium_enabled||!state.premium_sale_open)return;
  const tg=getTelegram();if(!tg?.openInvoice){setPaymentMessage('Открой игру в Telegram.');return;}
  setPayConfirm(false);setPaying(true);setPaymentMessage('');
  try{
   const invoice=await gameApi<{invoice_url:string;order_id:string}>(initData,'season_premium_invoice',{seasonId:state.id});
   tg.openInvoice(invoice.invoice_url,status=>{void(async()=>{
    try{
     if(status==='paid'||status==='pending'){
      setPaymentMessage('Проверяем оплату…');
      for(let i=0;i<8;i++){
       const receipt=await gameApi<{status:string}>(initData,'season_premium_status',{orderId:invoice.order_id});
       if(receipt.status==='paid'){setReload(v=>v+1);setTab('premium');setPaymentMessage('Premium активирован!');return;}
       if(receipt.status==='refunded'){setPaymentMessage('Заказ не выдан. Запрошен возврат Stars. /paysupport');return;}
       await new Promise<void>(resolve=>window.setTimeout(resolve,1200));
      }
      setPaymentMessage('Подтверждение ещё не поступило. Не оплачивай повторно; обнови экран.');
     }else setPaymentMessage(status==='failed'?'Оплата не завершена.':'Оплата отменена.');
    }catch{setPaymentMessage('Не удалось проверить платёж. Не оплачивай повторно; /paysupport.');}
    finally{setPaying(false);}
   })();});
  }catch(e){setPaymentMessage(e instanceof Error?e.message:'Ошибка оплаты');setPaying(false);}
 }
 async function claimPremium(t:Tier){
  if(!state?.premium||busy||t.premium_claimed||state.spins<t.target)return;
  setBusy(true);setError('');
  try{const r=await gameApi<{state:Season;coins:number;paid:number}>(initData,'season_premium_claim',{seasonId:state.id,tier:t.tier});setState(r.state);onBalance(r.coins);setNotice('Premium: +'+money(r.paid)+' ₽');}
  catch(e){setError(e instanceof Error?e.message:'Ошибка');}finally{setBusy(false);}
 }
 const completed=state?.tiers.filter(t=>state.spins>=t.target).length??0;
 const claimed=state?.tiers.filter(t=>t.claimed).length??0;
 const available=state?.boxes.filter(b=>!b.opened).length??0;
 const goal=state?Math.max(1,...state.tiers.map(t=>t.target)):150;
 const next=state?.tiers.find(t=>state.spins<t.target);
 const totalTickets=state?.tiers.reduce((sum,t)=>sum+t.tickets,0)??0;
 const totalBoxes=state?.tiers.filter(t=>t.box).length??0;
 const [rules,setRules]=useState(false);
 return <section className="se-compact" aria-label="Сезон и батл-пасс">
  <header className="se-c-top"><button type="button" className="se-c-icon-button" onClick={onBack} aria-label="Назад">‹</button><h2>Сезон и батл-пасс</h2><button type="button" className="se-c-icon-button" onClick={()=>setRules(true)} aria-label="Правила сезона">?</button></header>
  {state?<>
   <div className="se-c-hero">
    <div className="se-c-hero-line"><div className="se-c-emblem" aria-hidden="true"><svg viewBox="0 0 40 40"><path d="M20 2 35 9v17l-15 12L5 26V9Z" fill="#222137" stroke="#ad94df" strokeWidth="1.5"/><path d="m20 9 3.2 7.5 8.1.7-6.1 5.3 1.8 8-7-4.2-7 4.2 1.8-8-6.1-5.3 8.1-.7Z" fill="#e5c080"/></svg></div><div className="se-c-heading"><small>СЕЗОН {state.id}</small><b>Путь коллекционера</b></div><span className="se-c-time">⏳ {remaining(state)}</span></div>
    <div className="se-c-progress"><span>Открытия <b>{state.spins}/{goal}</b></span><span>{next?'До этапа '+next.tier+': '+(next.target-state.spins):'Все цели выполнены'}</span></div>
    <div className="se-c-track" role="progressbar" aria-label="Прогресс сезона" aria-valuenow={Math.min(state.spins,goal)} aria-valuemin={0} aria-valuemax={goal}><i style={{width:Math.min(100,state.spins/goal*100)+'%'}}/></div>
    <div className="se-c-statline"><span>Этапы <b>{completed}/{state.tiers.length}</b></span><span>Получено <b>{claimed}/{state.tiers.length}</b></span><span>🎟 <b>{state.tickets}</b> тик.</span></div>
   </div>
   <div className="se-premium-entry"><div><b>✦ Premium Pass</b><small>{state.premium?'Активен до конца сезона':'Доп. награды до 155 000 ₽'}</small></div><button type="button" onClick={()=>setTab('premium')}>{state.premium?'Открыть':(state.premium_price??149)+' ⭐'}</button></div>
   <div className="se-c-tabs se-four-tabs" role="group" aria-label="Раздел сезона">{([['pass','Награды'],['premium','Premium'],['boxes','Ящики'],['hall','Зал славы']] as const).map(([id,label])=><button type="button" key={id} aria-pressed={tab===id} onClick={()=>setTab(id)}>{label}{id==='boxes'&&available>0&&<b>{available}</b>}</button>)}</div>
   {tab==='pass'&&<>
    <div className="se-c-label"><b>Бесплатный батл-пасс</b><small>🎟 {totalTickets} · 🎁 {totalBoxes}</small></div>
    <div className="se-c-pass">
     <div className="se-c-tablehead"><span>Этап</span><span>Награда</span><span>Тикеты</span><span>Ящик</span><span>Статус</span></div>
     {state.tiers.map(t=>{const ready=state.spins>=t.target;return <article key={t.tier} className={'se-c-tier'+(t.claimed?' is-claimed':ready?' is-ready':'')}>
      <div className="se-c-tier-index"><b>{t.tier}</b><small>{t.target} откр.</small></div>
      <div className="se-c-cash"><b>+{money(t.reward)} ₽</b><div className="se-c-track mini"><i style={{width:Math.min(100,state.spins/t.target*100)+'%'}}/></div></div>
      <span className="se-c-tickets">🎟 {t.tickets}</span>
      <span className={'se-c-box-icon '+(t.box?'box-'+t.box:'')} title={t.box?boxNames[t.box]:'Нет ящика'}>{t.box?<svg viewBox="0 0 24 24" aria-label={boxNames[t.box]}><path d="m3 7 9-4 9 4v13H3Z" fill="currentColor" fillOpacity=".22" stroke="currentColor" strokeWidth="1.5"/><path d="M3 9h18M8 7v13m8-13v13M10 10h4v4h-4Z" fill="none" stroke="currentColor" strokeWidth="1.5"/></svg>:'—'}</span>
      <button type="button" className="se-c-claim" disabled={busy||t.claimed||!ready} aria-label={t.claimed?'Этап '+t.tier+' получен':ready?'Забрать этап '+t.tier:'Этап '+t.tier+' закрыт'} onClick={()=>void claim(t)}>{t.claimed?'✓':ready?'Забрать':'🔒'}</button>
     </article>})}
    </div>
    <p className="se-c-note">1 тикет = 1 прокрутка обычной редкости.</p>
   </>}
   {tab==='premium'&&<>
    <div className="se-premium-panel"><b>✦ Дополнительная дорожка</b><small>За каждый выполненный этап — ещё одна фиксированная денежная награда. Бесплатный пасс и ящики доступны без покупки. Действует до конца текущего сезона, без автопродления.</small>
    {!state.premium&&<button type="button" className="se-premium-buy" disabled={paying||!state.premium_enabled||!state.premium_sale_open} onClick={()=>setPayConfirm(true)}>{paying?'Проверяем оплату…':!state.premium_sale_open?'Продажа закрыта':!state.premium_enabled?'Оплата пока недоступна':'Купить за '+(state.premium_price??149)+' ⭐'}</button>}
    {!state.premium&&<small>Продажа закрывается за 24 часа до конца сезона. Неполученные награды сгорают при сбросе.</small>}
    </div>
    <div className="se-c-pass">{state.tiers.map(t=><article className="se-premium-tier" key={t.tier}><span>Этап {t.tier}<small>{t.target} откр.</small></span><b>+{money(t.premium_reward??t.reward)} ₽</b><button type="button" className="se-c-claim" disabled={busy||!state.premium||!!t.premium_claimed||state.spins<t.target} onClick={()=>void claimPremium(t)}>{t.premium_claimed?'✓':state.premium&&state.spins>=t.target?'Забрать':'🔒'}</button></article>)}</div>
   </>}
   {tab==='boxes'&&<>
    <div className="se-c-label"><b>Сезонные ящики</b><small>{available} доступно</small></div>
    <div className="se-c-boxes">{[3,5,6].map(t=>{const b=state.boxes.find(x=>x.tier===t);const meta=t===3?{name:'Серебряный',plate:80,pr:'Редкие+',car:'Обычное'}:t===5?{name:'Золотой',plate:65,pr:'Эпические+',car:'Редкое'}:{name:'Финальный',plate:50,pr:'Эпические+',car:'Эпическое'};const odds=b?.plate_chance??meta.plate;return <article className={'se-c-box se-box-'+t} key={t}>
     <svg className="se-c-chest" viewBox="0 0 84 60" aria-hidden="true"><path d="M5 18 42 3 79 18v35H5Z" fill="#151a25" stroke="currentColor" strokeWidth="2"/><path d="M5 18h74v14H5zM19 18v35m46-35v35M34 28h16v13H34z" fill="#2a3445" stroke="currentColor" strokeWidth="2"/><path d="M42 3v15M34 32h16" stroke="currentColor" strokeWidth="2"/></svg>
     <div className="se-c-box-info"><b>{b?.name??meta.name+' ящик'}</b><small>Этап {t} · номер {odds}% / авто {100-odds}%</small><small>{b?rarityNames[b.plate_rarity]:meta.pr} · {b?rarityNames[b.car_rarity]:meta.car}</small>{b?.opened&&b.prize&&<strong>{prizeLabel(b.prize)}</strong>}</div>
     <button type="button" className="se-c-claim" disabled={!b||busy||b.opened} onClick={()=>b&&void openBox(b)}>{b?.opened?'✓':b?'Открыть':'🔒'}</button>
    </article>})}</div>
    <p className="se-c-note">Ящики выдаются только за этапы 3, 5 и 6.</p>
   </>}
   {tab==='hall'&&<>
    <div className="se-c-label"><b>🏆 Зал славы</b><small>Победители сезонов</small></div>
    {state.hall.map(h=><article className="se-c-hall" key={h.season_id+'-'+h.place}><div className={'se-c-medal medal-'+h.place}>{h.place}</div><div><b>{h.username}{h.mine?' · Вы':''}</b><small>Сезон {h.season_id} · {h.plate}</small></div><strong>{money(h.reward)} ₽</strong></article>)}
    {!state.hall.length&&<div className="se-c-empty">🏆<b>Здесь появятся победители</b><small>После окончания первого сезона</small></div>}
   </>}
   {reveal&&<div className="dm-backdrop"><section className="dm-window" role="dialog" aria-modal="true" aria-label="Награда"><h2>Твоя награда</h2><strong>{prizeLabel(reveal)}</strong><p>{reveal.kind==='car'?'Машина добавлена в автопарк.':'Номер добавлен в гараж.'}</p><button className="dm-action" onClick={()=>setReveal(null)}>Забрать</button></section></div>}
  </>:<div className="se-c-empty"><small>{error||'Загрузка сезона…'}</small>{error&&<button className="se-c-claim" onClick={()=>{setError('');setReload(v=>v+1)}}>Повторить</button>}</div>}
  {paymentMessage&&<p className="se-c-notice" role="status">{paymentMessage}</p>}
  {payConfirm&&state&&<div className="dm-backdrop"><section className="dm-window" role="dialog" aria-modal="true" aria-label="Покупка Premium"><h2>Premium Pass · {state.premium_price??149} ⭐</h2><p>Разовая покупка для сезона {state.id}. Дополнительные награды нужно получить до {new Date(state.ends_at).toLocaleString("ru-RU")}. Монеты после смены сезона сбрасываются. Покупка не продлевается автоматически.</p><button className="dm-action" onClick={()=>void buyPremium()}>Перейти к оплате</button><button className="se-c-claim" onClick={()=>setPayConfirm(false)}>Отмена</button></section></div>}
  {notice&&<p className="se-c-notice" role="status">{notice}</p>}{error&&state&&<p className="se-c-error" role="alert">{error}</p>}
  {rules&&<div className="dm-backdrop" onClick={()=>setRules(false)}><section className="dm-window" role="dialog" aria-modal="true" aria-label="Правила сезона" onClick={e=>e.stopPropagation()}><button className="dm-close" onClick={()=>setRules(false)} aria-label="Закрыть">×</button><h2>Правила сезона</h2><p>Каждые 12 дней баланс возвращается к 50 000 ₽; номера, уровень, XP, сезонные открытия, рынок, тикеты и неоткрытые сезонные ящики сбрасываются. Автопарк, контейнеры за Stars, VIP, активная удача, украшения, звёздный баланс, друзья, реферальные начисления, достижения, возрождение и зал славы остаются. Эпические и легендарные авто защищены от продажи первые 48 часов.</p>{state&&<small>Окончание: {new Date(state.ends_at).toLocaleString('ru-RU')}</small>}<button className="dm-action" onClick={()=>setRules(false)}>Закрыть</button></section></div>}
 </section>;
}
export function PrestigePage({initData,onPlayer,onBack}:{initData:string;onPlayer:(p:Player)=>void;onBack:()=>void}){
 const [state,setState]=useState<Prestige|null>(null),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{let alive=true;gameApi<Prestige>(initData,'prestige_state').then(s=>{if(alive)setState(s)}).catch(e=>{if(alive)setError(e.message)});return()=>{alive=false};},[initData]);
 async function claim(){if(!state||busy)return;setBusy(true);try{const r=await gameApi<{state:Prestige;player:Player}>(initData,'prestige_claim',{rank:state.rank});setState(r.state);onPlayer(r.player);setConfirm(false);}catch(e){setError(e instanceof Error?e.message:'Ошибка');}finally{setBusy(false);}}
 return <section className="sc-page se-page"><button className="sc-btn" onClick={onBack}>‹ Ещё</button><h2>🦅 Возрождение</h2>{state?<><div className="sc-card"><b>Ранг {state.rank} / 20</b><span>Уровень {state.level} · требуется {state.required}</span><div className="dm-track"><i style={{width:Math.min(100,state.level/state.required*100)+'%'}}/></div><strong>Продажа +{state.sale_bonus}% · XP +{state.xp_bonus}%</strong></div><div className="sc-card"><b>Следующий ранг</b><span>+2% к продаже номеров · +3% к опыту навсегда</span><strong>Награда {money(state.next_reward)} ₽</strong><small>Уровень и опыт вернутся к 1 и 0. Баланс и имущество сохранятся. Максимум 20 рангов.</small></div><button className="dm-action" disabled={!state.eligible||busy} onClick={()=>setConfirm(true)}>Возродиться</button>{confirm&&<div className="dm-backdrop"><section className="dm-window"><h2>Подтвердить возрождение?</h2><p>Уровень и опыт будут сброшены. Постоянные бонусы сохраняются между сезонами.</p><button className="dm-action" disabled={busy} onClick={()=>void claim()}>Подтвердить</button><button className="sc-btn" disabled={busy} onClick={()=>setConfirm(false)}>Отмена</button></section></div>}</>:<p>{error||'Загрузка…'}</p>}{error&&<p role="alert">{error}</p>}</section>;
}

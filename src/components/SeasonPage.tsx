import {PassIcon,type PassArt} from './PassIcon';
import {carImageUrl} from '../lib/carImages';
import {GameDialog} from './GameDialog';
import {useEffect,useRef,useState} from 'react';
import {gameApi} from '../lib/gameApi';
import {getTelegram} from '../lib/telegram';
import './Social.css';
import './SeasonPage.css';
import './SeasonRefresh.css';
import { seasonCountdown, rewardStatus, filterSeasonTiers, premiumTotal, type RewardFilter } from '../lib/seasonPresentation';
import './PrestigePage.css';
type Tier={tier:number;target:number;reward:number;claimed:boolean;tickets:number;premium_box:PassArt|null;premium_claimed?:boolean;premium_reward?:number};
type Prize={kind:'plate';item:{plate:string;reward:number;rarity:string}}|{kind:'car';car_id:string;rarity:string};
type Box={id:string;tier:number;name:string;plate_chance:number;plate_rarity:string;car_rarity:string;opened:boolean;prize:Prize|null};
const boxNames:Record<string,string>={silver:'Серебряный ящик',gold:'Золотой ящик',final:'Финальный ящик'};
const rarityNames:Record<string,string>={common:'Обычные+',rare:'Редкие+',epic:'Эпические+',legendary:'Легендарные+'};
const prizeLabel=(p:Prize)=>p.kind==='plate'?p.item.plate+' · '+money(p.item.reward)+' ₽':p.car_id.replace(/[-_]/g,' ').toUpperCase()+' · авто';
type Hall={season_id:number;place:number;username:string;plate:string;reward:number;mine:boolean};
export type Season={id:number;starts_at:string;ends_at:string;spins:number;tickets:number;premium?:boolean;premium_price?:number;premium_sale_open?:boolean;premium_enabled?:boolean;boxes:Box[];tiers:Tier[];hall:Hall[]};
type Prestige={rank:number;level:number;required:number;sale_bonus:number;xp_bonus:number;next_reward:number;eligible:boolean};
type Player={coins:number;xp:number;level:number;achievements:Record<string,boolean>};
const money=(n:number)=>Number(n).toLocaleString('ru-RU');
function remaining(s:Season){return seasonCountdown(s.ends_at,Date.now()).text;}
export function SeasonBanner({initData,onOpen,clock}:{clock:number;initData:string;onOpen:()=>void}){
 const [state,setState]=useState<Season|null>(null);
 useEffect(()=>{let alive=true;let previous:number|null=null;const load=()=>gameApi<Season>(initData,'season_state').then(s=>{if(!alive||!s)return;if(previous!==null&&previous!==s.id){window.location.reload();return;}previous=s.id;setState(s)}).catch(()=>{});void load();const t=window.setInterval(()=>{if(document.visibilityState==='visible')void load()},60000);return()=>{alive=false;window.clearInterval(t)};},[initData]);
 if(!state||!Number.isFinite(Date.parse(state.ends_at))||Date.parse(state.ends_at)<=clock)return null;
 return <button className="se-banner"  type="button" onClick={onOpen}><b>Сезон {state.id}</b><span>До конца {remaining(state)}</span><strong>›</strong></button>;
}
export function SeasonPage({initData,onBalance,onTickets,onInventoryChanged,onBack,onDaily}:{onDaily:()=>void;initData:string;onBalance:(n:number)=>void;onTickets:(n:number)=>void;onInventoryChanged:()=>Promise<void>;onBack:()=>void}){
 const [state,setState]=useState<Season|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [reveal,setReveal]=useState<Prize|null>(null);
 const [reload,setReload]=useState(0);
 const [clock,setClock]=useState(Date.now);
 const [rewardFilter,setRewardFilter]=useState<RewardFilter>('all');
 useEffect(()=>{const timer=window.setInterval(()=>setClock(Date.now()),15000);return()=>window.clearInterval(timer);},[]);
 useEffect(()=>{let alive=true;gameApi<Season>(initData,'season_state').then(s=>{if(alive){setState(s);onTickets(s.tickets);}}).catch(e=>{if(alive)setError(e.message)});return()=>{alive=false};},[initData,onTickets,reload]);
 async function claim(t:Tier){if(!state||busy)return;setBusy(true);setError('');setNotice('');try{const r=await gameApi<{state:Season;coins:number;paid:number}>(initData,'season_pass_claim',{seasonId:state.id,tier:t.tier});setState(r.state);onBalance(r.coins);onTickets(r.state.tickets); setNotice(r.paid>0?'Получено '+money(r.paid)+' ₽'+(t.tickets?' · Билеты ×'+t.tickets:''):'Награда уже получена');}catch(e){setError(e instanceof Error?e.message:'Ошибка');}finally{setBusy(false);}}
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
  try{const r=await gameApi<{state:Season;coins:number;paid:number}>(initData,'season_premium_claim',{seasonId:state.id,tier:t.tier});setState(r.state);onBalance(r.coins);setNotice(r.paid>0?'+'+money(r.paid)+' ₽'+(t.premium_box?' · '+boxNames[t.premium_box]:''):'Награда уже получена');}
  catch(e){setError(e instanceof Error?e.message:'Ошибка');}finally{setBusy(false);}
 }
 const countdown=state?seasonCountdown(state.ends_at,clock):null;
 const expired=countdown?.expired===true;
 const premiumSum=state?premiumTotal(state.tiers):null;
 const freeReady=state?.tiers.filter(t=>rewardStatus(t,state.spins,false,false,expired)==='ready').length??0;
 const premiumReady=state?.tiers.filter(t=>rewardStatus(t,state.spins,true,!!state.premium,expired)==='ready').length??0;
 const displayed=state?filterSeasonTiers(state.tiers,state.spins,rewardFilter,tab==='premium',!!state.premium,expired):[];
 const completed=state?.tiers.filter(t=>state.spins>=t.target).length??0;
 const claimed=state?.tiers.filter(t=>tab==='premium'?t.premium_claimed:t.claimed).length??0;
 const available=state?.boxes.filter(b=>!b.opened).length??0;
 const goal=state?Math.max(1,...state.tiers.map(t=>t.target)):500;
 const next=state?filterSeasonTiers(state.tiers,state.spins,'all').find(t=>state.spins<t.target):undefined;
 const totalTickets=state?.tiers.reduce((sum,t)=>sum+t.tickets,0)??0;
 const totalBoxes=state?.tiers.filter(t=>t.premium_box).length??0;
 const [rules,setRules]=useState(false);
 return <section className="se-compact" aria-label="Сезон и батл-пасс">
  <header className="journey-head">
   <button type="button" onClick={onBack} aria-label="Назад">‹</button><h2>Боевой пропуск</h2>
   <button type="button" onClick={()=>setRules(true)} aria-label="Правила сезона">Правила</button>
  </header>
  {state?<>
   <div className="journey-card season-aurora">
    <div className="aurora-preview"><div><small>{state.spins>=goal?'НАГРАДА ПОЛУЧЕНА':'ЗА 500 ОЧКОВ · БЕСПЛАТНО'}</small><b>Aurora 21</b><span>{state.spins>=goal?'Авто получено':'Авто за прогресс'}</span></div><img src={carImageUrl('aurora_21')} alt="Aurora 21"/></div>
    <div className="journey-line"><strong>Сезон {state.id}</strong><span>{expired?'Завершён':'Осталось '+countdown?.text}</span></div>
    <div className="journey-line"><small>{!expired&&Date.parse(state.ends_at)-clock<=259200000?'Очки · ×2 активно':'Очки сезона'}</small><b>{money(state.spins)} / {money(goal)}</b></div>
    <div className="journey-track" role="progressbar" aria-label="Прогресс сезона" aria-valuenow={Math.min(state.spins,goal)} aria-valuemin={0} aria-valuemax={goal}><i style={{width:Math.min(100,state.spins/goal*100)+'%'}}/></div>
    <div className="journey-line"><small>{expired?'Сезон завершён':next?'До этапа '+next.tier+' · осталось '+money(next.target-state.spins)+' очк.':'Все цели выполнены'}</small><small>Билеты · {state.tickets}</small></div>
   </div>
   <div className="journey-shortcuts">
    <button type="button" disabled={busy||paying} onClick={onDaily}>Задания дня ›</button>
    <button type="button" disabled={busy||paying||expired} onClick={()=>{if(tab!=='premium')setTab('pass');setRewardFilter('ready');}}>Доступно · {tab==='premium'?premiumReady:freeReady}</button>
   </div>
   <div className="se-c-tabs se-four-tabs" role="group" aria-label="Раздел сезона">{([['pass','Награды'],['premium','Premium'],['boxes','Ящики'],['hall','Зал славы']] as const).map(([id,label])=><button type="button" key={id} aria-pressed={tab===id} onClick={()=>{setTab(id);setRewardFilter('all');}}>{label}{id==='boxes'&&available>0&&<b>{available}</b>}</button>)}</div>
   <div className="se-refresh-row">
    <span>{tab==='pass'||tab==='premium'?'Получено '+claimed+' из '+state.tiers.length:'Пройдено этапов '+completed+' из '+state.tiers.length}</span>
    <button type="button" disabled={busy||paying} onClick={()=>{setError('');setReload(v=>v+1);setClock(Date.now());}}>↻ Обновить</button>
   </div>
   {(tab==='pass'||tab==='premium')&&<div className="se-reward-filter" role="group" aria-label="Фильтр наград">{([['all','Все'],['ready','Доступны'],['claimed','Получены'],['locked','Закрыты']] as const).map(([id,label])=><button type="button" key={id} aria-pressed={rewardFilter===id} onClick={()=>setRewardFilter(id)}>{label}</button>)}</div>}
   {tab==='pass'&&<div className="journey-caption">Бесплатно · {money(state.tiers.reduce((sum,t)=>sum+t.reward,0))} ₽ · Билеты ×{totalTickets}</div>}
   {tab==='premium'&&<>
    <div className="se-premium-panel"><b>{state.premium?'Premium активен':'Premium'}{premiumSum!==null?' · +'+money(premiumSum)+' ₽':''}</b><small>Дополнительные рубли на каждом уровне и {totalBoxes} ящиков за сезон. Забирай ящик каждые 5 уровней. Действует до конца текущего сезона, без автопродления.</small>
    {!state.premium&&<button type="button" className="se-premium-buy" disabled={paying||expired||!state.premium_enabled||!state.premium_sale_open||!Number.isSafeInteger(state.premium_price)||Number(state.premium_price)<=0} onClick={()=>setPayConfirm(true)}>{paying?'Проверяем оплату…':!state.premium_sale_open?'Продажа закрыта':!state.premium_enabled?'Оплата пока недоступна':typeof state.premium_price==='number'?'Купить за '+state.premium_price+' ⭐':'Цена недоступна'}</button>}
    {!state.premium&&<small>Продажа закрывается за 24 часа до конца сезона. Неполученные награды сгорают при сбросе.</small>}
    </div>
   </>}
   {(tab==='pass'||tab==='premium')&&<div className="pass-list">
    {displayed.map(t=>{
     const premium=tab==='premium';
     const status=rewardStatus(t,state.spins,premium,!!state.premium,expired);
     const value=premium?t.premium_reward:t.reward;
     const title=status==='ready'?'Забрать':status==='claimed'?'Получено':expired?'Завершён':premium&&!state.premium?'Premium':'Закрыто';
     return <article className="pass-step" data-status={status} key={t.tier}>
      <div className="pass-art"><PassIcon art={premium?(t.premium_box??'premium'):(t.tickets?'ticket':'coins')}/><span>{t.tier}</span></div>
      <div className="step-description">
       <b>{typeof value==='number'?'+'+money(value)+' ₽':'—'}</b>
       <small>Очки · {money(Math.min(state.spins,t.target))} / {money(t.target)}</small>
       {!premium&&t.tickets>0&&<small>Билеты ×{t.tickets}</small>}
       {premium&&t.premium_box&&<small>{boxNames[t.premium_box]}</small>}
      </div>
      <button type="button" disabled={busy||status!=='ready'} aria-label={title+' · этап '+t.tier} onClick={()=>void (premium?claimPremium(t):claim(t))}>{title}</button>
     </article>;
    })}
    {!displayed.length&&<p className="se-c-empty">Нет наград по выбранному фильтру.</p>}
    {tab==='pass'&&<p className="se-c-note">За открытие начисляется 1 очко. В последние 72 часа сезона — 2 очка.</p>}
   </div>}
   {tab==='boxes'&&<>
    <div className="se-c-label"><b>Ящики Premium</b><small>{available} доступно</small></div>
    <div className="se-c-boxes">{state.tiers.filter(x=>x.premium_box).map(({tier:t,premium_box:box})=>{const b=state.boxes.find(x=>x.tier===t);const meta=box==='silver'?{name:'Серебряный',plate:80,pr:'Редкие+',car:'Обычное'}:box==='gold'?{name:'Золотой',plate:65,pr:'Эпические+',car:'Редкое'}:{name:'Финальный',plate:50,pr:'Эпические+',car:'Эпическое'};const odds=b?.plate_chance??meta.plate;return <article className={'se-c-box se-box-'+(box==='silver'?3:box==='gold'?5:6)} key={t}>
     <PassIcon art={box??"silver"}/>
     <div className="se-c-box-info"><b>{b?.name??meta.name+' ящик'}</b><small>Этап {t} · номер {odds}% / авто {100-odds}%</small><small>{b?rarityNames[b.plate_rarity]:meta.pr} · {b?rarityNames[b.car_rarity]:meta.car}</small>{b?.opened&&b.prize&&<strong>{prizeLabel(b.prize)}</strong>}</div>
     <button type="button" className="se-c-claim" disabled={!b||busy||b.opened||expired} onClick={()=>b&&void openBox(b)}>{b?.opened?'✓':b?'Открыть':'🔒'}</button>
    </article>})}</div>
    <p className="se-c-note">Ящики доступны только в Premium. Забери награду на каждом пятом уровне и открой ящик до конца сезона.</p>
   </>}
   {tab==='hall'&&<>
    <div className="se-c-label"><b>🏆 Зал славы</b><small>Победители сезонов</small></div>
    {state.hall.map(h=><article className="se-c-hall" key={h.season_id+'-'+h.place}><div className={'se-c-medal medal-'+h.place}>{h.place}</div><div><b>{h.username}{h.mine?' · Вы':''}</b><small>Сезон {h.season_id} · {h.plate}</small></div><strong>{money(h.reward)} ₽</strong></article>)}
    {!state.hall.length&&<div className="se-c-empty">🏆<b>Здесь появятся победители</b><small>После окончания первого сезона</small></div>}
   </>}
   {reveal&&<div className="dm-backdrop"><section className="dm-window" role="dialog" aria-modal="true" aria-label="Награда"><h2>Твоя награда</h2><strong>{reveal.kind==='car'&&reveal.car_id==='aurora_21'?<><img width="160" style={{display:'block',margin:'auto'}} src={carImageUrl('aurora_21')} alt=""/>Aurora 21</>:prizeLabel(reveal)}</strong><p>{reveal.kind==='car'?'Машина добавлена в автопарк.':'Номер добавлен в гараж.'}</p><button className="dm-action" onClick={()=>setReveal(null)}>Забрать</button></section></div>}
  </>:<div className="se-c-empty"><small>{error||'Загрузка сезона…'}</small>{error&&<button className="se-c-claim" onClick={()=>{setError('');setReload(v=>v+1)}}>Повторить</button>}</div>}
  {paymentMessage&&<p className="se-c-notice" role="status">{paymentMessage}</p>}
  {payConfirm&&state&&<div className="dm-backdrop"><section className="dm-window" role="dialog" aria-modal="true" aria-label="Покупка Premium"><h2>Premium Pass · {state.premium_price} ⭐</h2><p>Разовая покупка для сезона {state.id}. В Premium входят дополнительные рубли и ящики каждые 5 уровней. Шансы указаны во вкладке «Ящики». Забери награды до {new Date(state.ends_at).toLocaleString("ru-RU")}. Монеты после смены сезона сбрасываются. Покупка не продлевается автоматически.</p><button className="dm-action" disabled={expired||paying||!state.premium_sale_open||!state.premium_enabled||!Number.isSafeInteger(state.premium_price)||Number(state.premium_price)<=0} onClick={()=>void buyPremium()}>Перейти к оплате</button><button className="se-c-claim" onClick={()=>setPayConfirm(false)}>Отмена</button></section></div>}
  {notice&&<p className="se-c-notice" role="status">{notice}</p>}{error&&state&&<p className="se-c-error" role="alert">{error}</p>}
  {rules&&<div className="dm-backdrop" onClick={()=>setRules(false)}><section className="dm-window" role="dialog" aria-modal="true" aria-label="Правила сезона" onClick={e=>e.stopPropagation()}><button className="dm-close" onClick={()=>setRules(false)} aria-label="Закрыть">×</button><h2>Правила сезона</h2><p>Сезон длится 21 день. За открытие даётся 1 очко, в последние 72 часа — 2. За 500 очков Aurora 21 автоматически попадает в автопарк без покупки пропуска. Каждые 5 уровней в бесплатной ветке к рублям добавляются билеты, в Premium — ящик.</p><p>Номера в сейфе сохраняются. Остальные номера, уровень, XP, очки сезона, рынок, билеты и неоткрытые сезонные ящики сбрасываются. Баланс возвращается к 50 000 ₽. Автопарк, контейнеры за Stars, VIP, активная удача, украшения, звёздный баланс, друзья, реферальные начисления, достижения, возрождение и зал славы остаются. Эпические и легендарные авто защищены от продажи первые 48 часов.</p>{state&&<small>Окончание: {new Date(state.ends_at).toLocaleString('ru-RU')}</small>}<button className="dm-action" onClick={()=>setRules(false)}>Закрыть</button></section></div>}
 </section>;
}
function PrestigeEmblem({rank}:{rank:number}){
 return <svg className="pr-emblem" viewBox="0 0 128 116" aria-hidden="true">
  <defs><linearGradient id="prMetal" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff0b5"/><stop offset=".37" stopColor="#d7a64e"/><stop offset=".65" stopColor="#f4d28c"/><stop offset="1" stopColor="#94602b"/></linearGradient><radialGradient id="prMedal"><stop stopColor="#514027"/><stop offset="1" stopColor="#1c1b20"/></radialGradient></defs>
  <circle cx="64" cy="51" r="44" stroke="#ad854b" strokeOpacity=".36" strokeDasharray="2 5" fill="none"/>
  <path d="M64 8 98 21v36c0 20-17 33-34 40-17-7-34-20-34-40V21Z" fill="url(#prMedal)" stroke="url(#prMetal)" strokeWidth="2"/>
  <path d="M64 15 92 26v30c0 16-13 28-28 35-15-7-28-19-28-35V26Z" fill="none" stroke="#e1b865" strokeOpacity=".3"/>
  <path d="M56 48 45 39 15 27l9 15 17 10-19-5 8 12 18 7-11-1 9 10 12-4 6 13 6-13 12 4 9-10-11 1 18-7 8-12-19 5 17-10 9-15-30 12-11 9-1-8 9-5-12-5-10 4-2 14Z" fill="url(#prMetal)" stroke="#ffdfa1" strokeWidth=".8" strokeLinejoin="round"/>
  <path d="m43 44 14 13m28-13L71 57M48 61l12 5m20-5-12 5" stroke="#69491f" strokeWidth="1.5" strokeLinecap="round" fill="none"/>
  <circle cx="70" cy="36" r="1.3" fill="#211914"/>
  <path d="M27 86 43 90 64 96 85 90 101 86 96 98 64 110 32 98Z" fill="#2b241b" stroke="#bd965a" strokeWidth="1.2"/>
  <text x="64" y="102" textAnchor="middle" fill="#ffe1a3" fontSize="12" fontWeight="800">{String(rank).padStart(2,'0')}</text>
 </svg>;
}
export function PrestigePage({initData,onPlayer,onBack}:{initData:string;onPlayer:(p:Player)=>void;onBack:()=>void}){
 const [state,setState]=useState<Prestige|null>(null),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[reload,setReload]=useState(0),[earned,setEarned]=useState<{rank:number;reward:number}|null>(null);
 const lock=useRef(false);
 useEffect(()=>{let alive=true;gameApi<Prestige>(initData,'prestige_state').then(s=>{if(alive)setState(s)}).catch(e=>{if(alive)setError(e instanceof Error?e.message:'Не удалось загрузить возрождение');});return()=>{alive=false};},[initData,reload]);
 async function claim(){
  if(!state?.eligible||lock.current)return;
  lock.current=true;setBusy(true);setError('');
  try{const r=await gameApi<{state:Prestige;player:Player}>(initData,'prestige_claim',{rank:state.rank});setState(r.state);onPlayer(r.player);setConfirm(false);setEarned({rank:r.state.rank,reward:state.next_reward});}
  catch(e){setError(e instanceof Error?e.message:'Ошибка возрождения');setConfirm(false);setReload(v=>v+1);}
  finally{lock.current=false;setBusy(false);}
 }
 const max=state!==null&&state.rank>=20;
 const percent=state?Math.min(100,Math.max(0,state.level/Math.max(1,state.required)*100)):0;
 return <section className="pr-page" aria-label="Возрождение">
  <header className="journey-head"><button type="button" onClick={onBack} disabled={busy} aria-label="Назад">‹</button><h2>Возрождение</h2><span className="mode-tag">Престиж</span></header>
  {state?<>
   <div className="pr-hero">
    <div className="pr-hero-content"><PrestigeEmblem rank={state.rank}/><div className="pr-hero-copy"><small>ПОСТОЯННЫЙ РАНГ</small><h3>{state.rank===0?'Начало пути':max?'Высший ранг':'Ранг '+state.rank}</h3><span>{state.rank} из 20 · {state.rank>0?'Значок активен':'Путь к знаку орла'}</span></div></div>
    <div className="pr-rank-track" role="progressbar" aria-label="Ранг возрождения" aria-valuemin={0} aria-valuemax={20} aria-valuenow={state.rank}>{Array.from({length:20},(_,i)=><i key={i} className={i<state.rank?'pr-rank-done':i===state.rank?'pr-rank-next':''}/>)}</div>
    <div className="pr-rank-caption"><span>0</span><span>10</span><span>20</span></div>
   </div>
   <div className="pr-label"><h3>Постоянные бонусы</h3></div>
   <div className="pr-bonuses">
    <div className="pr-bonus pr-sale"><span className="pr-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><ellipse cx="9" cy="6" rx="6" ry="3"/><path d="M3 6v4c0 4 12 4 12 0V6M3 10v4c0 2 3 3 6 3"/><circle cx="16.5" cy="16.5" r="4.5"/><path d="M16.5 14.5v4m-2-2h4"/></svg></span><div><small>Продажа номеров</small><strong>+{state.sale_bonus}%</strong>{!max&&<span>След. +{state.sale_bonus+2}%</span>}</div></div>
    <div className="pr-bonus pr-xp"><span className="pr-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m12 2 2.8 6.2 6.7.7-5 4.5 1.4 6.6-5.9-3.4-5.9 3.4 1.4-6.6-5-4.5 6.7-.7Z"/><path d="M12 9v5m-2.5-2.5h5"/></svg></span><div><small>Опыт (XP)</small><strong>+{state.xp_bonus}%</strong>{!max&&<span>След. +{state.xp_bonus+3}%</span>}</div></div>
   </div>
   {max?<div className="pr-next pr-max"><b>🏆 Все 20 рангов достигнуты</b><small>Постоянные бонусы уже максимальны.</small></div>:<>
    <div className="pr-next"><div className="pr-next-head"><div><small>СЛЕДУЮЩЕЕ ВОЗРОЖДЕНИЕ</small><b>Ранг {state.rank+1}</b></div><span className={'pr-ready'+(state.eligible?' is-ready':'')}>{state.eligible?'Доступно':'🔒 Закрыто'}</span></div>
     <div className="pr-level"><span>Уровень <b>{state.level}/{state.required}</b></span><span>{state.eligible?'Цель достигнута':'Осталось '+Math.max(0,state.required-state.level)}</span></div>
     <div className="pr-progress" role="progressbar" aria-label="Прогресс до возрождения" aria-valuemin={0} aria-valuemax={state.required} aria-valuenow={Math.min(state.level,state.required)}><i style={{width:percent+'%'}}/></div>
     <div className="pr-reward"><span>Награда за ранг</span><strong>+{money(state.next_reward)} ₽</strong></div>
    </div>
    <button type="button" className="pr-action" disabled={!state.eligible||busy} onClick={()=>setConfirm(true)}>{busy?'Возрождение…':state.eligible?'Возродиться':'Возрождение с '+state.required+' уровня'}</button>
   </>}
   <div className="pr-rules"><div><span className="pr-rule-dot pr-reset">↻</span><div><b>Сбрасываются уровень и опыт</b><small>Начнёшь с 1-го уровня и 0 XP.</small></div></div><div><span className="pr-rule-dot pr-keep">✓</span><div><b>Имущество и бонусы остаются</b><small>Баланс, номера, машины и постоянные ранги сохраняются.</small></div></div></div>
  </>:<div className="pr-empty"><PrestigeEmblem rank={0}/><span>{error||'Загрузка ранга…'}</span>{error&&<button type="button" className="pr-secondary" onClick={()=>{setError('');setReload(v=>v+1)}}>Повторить</button>}</div>}
  {error&&state&&<div className="pr-error" role="alert">{error}</div>}
  {confirm&&state&&<GameDialog title={'Перейти на ранг '+(state.rank+1)+'?'} locked={busy} onClose={()=>setConfirm(false)}>
   <div className="rank-reward"><PrestigeEmblem rank={state.rank+1}/><strong>+{money(state.next_reward)} ₽</strong></div>
   <p><b>Уровень сбросится до 1, опыт до 0 XP.</b> Баланс, машины и номера сохранятся.</p>
   <div className="journey-card"><div className="journey-line"><small>Продажа номеров</small><b>+{state.sale_bonus}% → +{state.sale_bonus+2}%</b></div>
    <div className="journey-line"><small>Опыт</small><b>+{state.xp_bonus}% → +{state.xp_bonus+3}%</b></div></div>
   <div className="dialog-actions"><button type="button" disabled={busy} onClick={()=>setConfirm(false)}>Отмена</button><button type="button" className="gold-action" disabled={busy} onClick={()=>void claim()}>{busy?'Подождите…':'Подтвердить'}</button></div>
  </GameDialog>}
  {earned&&<GameDialog title={'Новый ранг · '+earned.rank} onClose={()=>setEarned(null)}>
   <div className="rank-reward"><PrestigeEmblem rank={earned.rank}/><strong>+{money(earned.reward)} ₽</strong></div>
   <p>Постоянные бонусы повышены. Ты снова на первом уровне.</p>
   <button type="button" className="gold-action" onClick={()=>setEarned(null)}>Продолжить</button>
  </GameDialog>}
 </section>;
}

import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {LicensePlate} from './LicensePlate';
import {directionMatches,tradeSides,friendMatches,selectedTradeItem,type DirectionFilter} from '../lib/socialPresentation';
import {gameApi} from '../lib/gameApi';
import './Social.css';
import './FriendsPage.css';
import './SocialRefresh.css';
type Friend={code:string;username:string;level:number;status:string;incoming:boolean};
type Offer={id:string;give:string;want:string;incoming:boolean;name:string;status:string};
type Social={code:string;balance:number;referrals:number;friends:Friend[];offers:Offer[]};
type Item={id:number;plate:string;reward:number};
type Catalog={code:string;name:string;mine:Item[];theirs:Item[]};
const money=(n:number)=>Number(n).toLocaleString('ru-RU');
export function TradeDialog({initData,code,listingId,onClose}:{initData:string;code?:string;listingId?:string;onClose:()=>void}){
 const [data,setData]=useState<Catalog|null>(null),[give,setGive]=useState(''),[want,setWant]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[sent,setSent]=useState(false),[retry,setRetry]=useState(0);
 const ref=useRef<HTMLDialogElement>(null),lock=useRef(false),request=useRef(0);
 useEffect(()=>{const dialog=ref.current;const previous=document.activeElement;if(dialog&&!dialog.open)dialog.showModal();return()=>{if(dialog?.open)dialog.close();if(previous instanceof HTMLElement&&previous.isConnected)previous.focus({preventScroll:true});};},[]);
 useEffect(()=>{const token=++request.current;setData(null);setError('');setGive('');setWant('');setSent(false);setBusy(false);lock.current=false;gameApi<Catalog>(initData,'social_trade_catalog',{code,listingId}).then(r=>{if(request.current===token)setData(r);}).catch(e=>{if(request.current===token)setError(e instanceof Error?e.message:'Ошибка загрузки');});return()=>{++request.current;};},[initData,code,listingId,retry]);
 const giving=selectedTradeItem(data?.mine??[],give),wanting=selectedTradeItem(data?.theirs??[],want);
 async function send(){if(!data||!giving||!wanting||lock.current||sent)return;lock.current=true;const token=request.current;setBusy(true);setError('');try{await gameApi(initData,'social_trade_offer',{code:data.code,give:giving.id,want:wanting.id});if(request.current===token)setSent(true);}catch(e){if(request.current===token)setError((e instanceof Error?e.message:'Ошибка')+'. Проверь исходящие предложения перед повтором.');}finally{if(request.current===token){lock.current=false;setBusy(false);}}}
 return createPortal(<dialog ref={ref} className="dm-window sc-dialog" aria-label="Обмен номерами" onCancel={e=>{e.preventDefault();if(!lock.current)onClose();}} onClick={e=>{if(e.target===e.currentTarget&&!lock.current)onClose();}}><div className="dm-body"><header className="dm-header"><div><small className="dm-kicker">N0MEROK / ОБМЕН</small><h2>Обмен номерами</h2></div><button type="button" className="dm-close" disabled={busy} onClick={onClose} aria-label="Закрыть">×</button></header>
 {sent?<p role="status">Предложение отправлено. Ответ появится в разделе «Друзья».</p>:data?<><p>Игрок {data.name}</p><label>Отдаю номер<select disabled={busy} value={give} onChange={e=>setGive(e.target.value)}><option value="">Выбрать</option>{data.mine.map(g=><option key={g.id} value={g.id}>{g.plate} · {money(g.reward)} ₽</option>)}</select></label>{giving&&<div className="sc-preview"><LicensePlate plate={giving.plate}/><b>{money(giving.reward)} ₽</b></div>}
 <label>Получаю номер<select disabled={busy} value={want} onChange={e=>setWant(e.target.value)}><option value="">Выбрать</option>{data.theirs.map(g=><option key={g.id} value={g.id}>{g.plate} · {money(g.reward)} ₽</option>)}</select></label>{wanting&&<div className="sc-preview"><LicensePlate plate={wanting.plate}/><b>{money(wanting.reward)} ₽</b></div>}
 {(!data.mine.length||!data.theirs.length)&&<p>У одного из игроков нет доступных для обмена номеров.</p>}<small>Обмен состоится после подтверждения второго игрока. Сейф, номера событий и рыночные лоты недоступны.</small><button type="button" className="dm-action" disabled={busy||!giving||!wanting||!!error} onClick={()=>void send()}>{busy?'Отправляем…':'Отправить предложение'}</button></>:!error?<p role="status">Загрузка…</p>:null}
 {error&&<p role="alert" className="dm-error">{error}</p>}{error&&!data&&<button type="button" className="dm-secondary" onClick={()=>setRetry(v=>v+1)}>Повторить загрузку</button>}{(sent||error&&!!data)&&<button type="button" className="dm-secondary" onClick={onClose}>Закрыть</button>}
 </div></dialog>,document.body);
}
export function FriendsPage({initData,onBalance,onChanged}:{initData:string;onBalance:(n:number)=>void;onChanged:()=>void}){
 const [data,setData]=useState<Social|null>(null),[code,setCode]=useState(''),[trade,setTrade]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[tab,setTab]=useState<'friends'|'requests'|'offers'>('friends');
 const [query,setQuery]=useState(''),[direction,setDirection]=useState<DirectionFilter>('all');
 const lock=useRef(false),request=useRef(0);
 async function load(){if(lock.current)return;lock.current=true;const token=++request.current;setBusy(true);setError('');try{const next=await gameApi<Social>(initData,'social_state');if(request.current===token)setData(next);}catch(e){if(request.current===token)setError(e instanceof Error?e.message:'Ошибка');}finally{if(request.current===token){lock.current=false;setBusy(false);}}}
 useEffect(()=>{lock.current=false;setData(null);setTrade('');setNotice('');setBusy(false);void load();return()=>{++request.current;lock.current=false;};},[initData]);
 async function act(action:string,params:Record<string,unknown>){if(lock.current)return;lock.current=true;const token=++request.current;setBusy(true);setError('');setNotice('');try{if(action==='social_claim'){const r=await gameApi<{state:Social;coins:number;paid:number}>(initData,action);if(request.current!==token)return;setData(r.state);onBalance(r.coins);setNotice('Начислено '+money(r.paid)+' ₽');}else{const next=await gameApi<Social>(initData,action,params);if(request.current!==token)return;setData(next);if(action==='social_friend'&&params.op==='request'){setCode('');setNotice('Запрос отправлен');setTab('requests');setDirection('all');setQuery('');}if(action==='social_trade_reply'&&params.op==='accept')onChanged();}}catch(e){if(request.current===token)setError(e instanceof Error?e.message:'Ошибка');}finally{if(request.current===token){lock.current=false;setBusy(false);}}}
 const url=data?'https://t.me/n0mer0k2027_bot?startapp=ref_'+data.code:'';
 async function copy(value:string,label:string){
  try{await navigator.clipboard.writeText(value);setNotice(label);}
  catch{setNotice(value);}
 }
 const friends=data?.friends.filter(f=>f.status==='accepted')??[],requests=data?.friends.filter(f=>f.status!=='accepted')??[];
 const shownFriends=(tab==='friends'?friends:requests).filter(f=>friendMatches(f.username||'Игрок',query)&&(tab==='friends'||directionMatches(f.incoming,direction)));
 const shownOffers=(data?.offers??[]).filter(o=>directionMatches(o.incoming,direction)&&friendMatches(o.name,query));
 return <section className="fr-page"><header className="fr-head"><h2>Друзья</h2><button type="button" disabled={busy} onClick={()=>void load()} aria-label="Обновить">↻</button></header>{data?<>
  <section className="ref-card">
   <div className="ref-summary">
    <div><small>Приглашено</small><b>{data.referrals}</b></div>
    <div><small>К получению</small><b>{money(data.balance)} ₽</b></div>
    <button type="button" className="fr-gold" onClick={()=>void act('social_claim',{})} disabled={busy||!data.balance}>Забрать</button>
   </div>
   <p>Получай 1% от стоимости открытий приглашённых друзей. Они ничего не доплачивают.</p>
   <div className="ref-buttons">
    <button type="button" aria-label={'Скопировать код '+data.code} onClick={()=>void copy(data.code,'Код скопирован')}>
     <span>Мой код</span><strong>{data.code}</strong>
     <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="8" y="8" width="12" height="13" rx="3"/><path d="M5 16H4V4h11v1"/></svg>
    </button>
    <button type="button" onClick={()=>void copy(url,'Ссылка скопирована')}>Скопировать ссылку</button>
   </div>
   {notice&&<p className="ref-feedback" role="status">{notice}</p>}
  </section>
  <details className="fr-add">
   <summary>Добавить друга по коду</summary>
   <form className="ref-form" onSubmit={e=>{e.preventDefault();if(!busy&&code.trim()&&code.trim().toLowerCase()!==data.code.toLowerCase())void act('social_friend',{code:code.trim(),op:'request'});}}>
    <input aria-label="Код друга" value={code} autoCapitalize="none" autoCorrect="off" onChange={e=>setCode(e.target.value)} placeholder="Код друга"/>
    <button type="submit" className="fr-gold" disabled={busy||!code.trim()||code.trim().toLowerCase()===data.code.toLowerCase()}>Добавить</button>
   </form>
  </details>
  <div className="fr-tabs">{([['friends','Друзья',friends.length],['requests','Запросы',requests.length],['offers','Обмены',data.offers.length]] as const).map(([v,label,n])=><button type="button" key={v} aria-pressed={tab===v} onClick={()=>{setTab(v);setDirection('all');setQuery('');}}>{label} · {n}</button>)}</div><input type="search" maxLength={100} aria-label="Поиск игрока" placeholder="Поиск игрока" value={query} onChange={e=>setQuery(e.target.value)}/>{tab!=='friends'&&<div className="fr-direction" role="group" aria-label="Направление">{([['all','Все'],['incoming','Входящие'],['outgoing','Исходящие']] as const).map(([id,label])=><button type="button" key={id} aria-pressed={direction===id} onClick={()=>setDirection(id)}>{label}</button>)}</div>}<div className="fr-list">{tab!=='offers'?shownFriends.map(f=><article className="fr-person" key={f.code}><div className="fr-avatar">{(f.username||'Игрок').replace(/^@/,'').slice(0,1).toUpperCase()}</div><div className="fr-person-name"><b>{f.username||'Игрок'}</b><small>Ур. {f.level} · {f.status==='accepted'?'Друг':f.incoming?'Входящий запрос':'Ожидает'}</small></div>{f.status==='accepted'?<button type="button" disabled={busy} onClick={()=>setTrade(f.code)}>⇄ Обмен</button>:f.incoming?<div className="fr-mini"><button type="button" aria-label="Принять запрос" className="fr-gold" disabled={busy} onClick={()=>void act('social_friend',{code:f.code,op:'accept'})}>✓</button><button type="button" aria-label="Отклонить запрос" disabled={busy} onClick={()=>void act('social_friend',{code:f.code,op:'decline'})}>×</button></div>:null}</article>):shownOffers.map(o=><article className="fr-offer" key={o.id}><div><b>{o.name}</b><small>{o.incoming?'Входящий обмен':'Исходящий обмен'}</small></div><div className="fr-trade-sides"><div><small>Отдаю</small><LicensePlate plate={tradeSides(o).give}/></div><div><small>Получаю</small><LicensePlate plate={tradeSides(o).want}/></div></div><div className="fr-mini">{o.incoming&&<button className="fr-gold" disabled={busy} onClick={()=>{const sides=tradeSides(o);if(window.confirm('Отдать '+sides.give+' и получить '+sides.want+'?'))void act('social_trade_reply',{offerId:o.id,op:'accept'});}}>Принять</button>}<button disabled={busy} onClick={()=>void act('social_trade_reply',{offerId:o.id,op:o.incoming?'decline':'cancel'})}>{o.incoming?'Отклонить':'Отменить'}</button></div></article>)}{(tab==='offers'?shownOffers.length:shownFriends.length)===0&&<p className="fr-empty">{query||direction!=='all'?'Нет совпадений':tab==='friends'?'Пригласи первого друга':tab==='requests'?'Нет запросов':'Нет предложений обмена'}</p>}</div></>:<p className="fr-empty">{error?'Не удалось загрузить друзей':'Загрузка…'}</p>}{error&&<p className="fr-error" role="alert">{error}</p>}{trade&&<TradeDialog initData={initData} code={trade} onClose={()=>{setTrade('');void load();}}/>}</section>;
}

import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {PLATE_RARITIES as tiers,PLATE_RARITY_ORDER as order,type PlateRarity} from '../config/plateRarities';
import {gameApi} from '../lib/gameApi';
import {GameDialog} from './GameDialog';
import {LicensePlate} from './LicensePlate';
import './Contracts.css';

type Plate={id:number;plate:string;kind:string;rarity:PlateRarity;reward:number;album_new?:boolean};
type Preference={auto:boolean;saving:boolean;toggle:()=>void};
const cash=(n:number)=>Number(n).toLocaleString('ru-RU')+' ₽';
const levels=order.slice(0,-1);

export function SaleSwitch({auto,saving,toggle}:Preference){
 return <button className="pref-toggle ct-sale" type="button" role="switch" aria-label="Автопродажа" disabled={saving} aria-checked={auto} onClick={toggle}>
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 20V4h8a5 5 0 0 1 0 10H3m0 3h12"/></svg>
  <span><b>Автопродажа · {saving?'Сохраняем…':auto?'Вкл':'Выкл'}</b><small>{auto?'Отключи, чтобы копить номера':'Все новые номера идут в гараж'}</small></span><i/>
 </button>
}

export function Contracts({initData,back,play,sync,animate,sale,updateSale}:{
 initData:string;back:()=>void;play:()=>void;sync:()=>Promise<void>;animate:boolean;sale:Preference;updateSale:(enabled:boolean)=>void
}){
 const [rows,setRows]=useState<Plate[]>([]);
 const [tier,setTier]=useState<PlateRarity>('common');
 const [chosen,choose]=useState<Plate[]>([]);
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false);
 const [problem,setProblem]=useState(''),[reload,setReload]=useState(0);
 const [request,setRequest]=useState(''),[error,setError]=useState('');
 const [prize,setPrize]=useState<Plate>();
 const lock=useRef(false);
 useEffect(()=>{
   let active=true;
   setLoading(true);setProblem('');
   gameApi<{plates:Plate[];autoSell:boolean}>(initData,'contract_state').then(r=>{
     if(!active)return;
     setRows(r.plates);updateSale(r.autoSell);
     const ready=levels.find(k=>r.plates.filter(x=>x.rarity===k).length>=5);
     setTier(ready??r.plates[0]?.rarity??'common');
   }).catch(()=>{if(active)setProblem('Не удалось загрузить гараж')}).finally(()=>{if(active)setLoading(false)});
   return ()=>{active=false};
 },[initData,reload,updateSale]);
 const list=rows.filter(x=>x.rarity===tier);
 const target=order[order.indexOf(tier)+1];
 const total=chosen.reduce((n,x)=>n+Number(x.reward),0);
 function pick(p:Plate){
   if(chosen.some(x=>x.id===p.id))choose(chosen.filter(x=>x.id!==p.id));
   else if(chosen.length<5)choose([...chosen,p]);
 }
 function reset(){
   if(lock.current)return;
   if(prize||error){choose([]);setReload(v=>v+1);if(error)void sync().catch(()=>{});}
   setRequest('');setPrize(undefined);setError('');
 }
 async function send(){
   if(lock.current||!request||chosen.length!==5)return;
   lock.current=true;setBusy(true);setError('');
   try{
     const r=await gameApi<Plate>(initData,'plate_contract',{ids:chosen.map(x=>x.id),requestId:request});
     void sync().catch(()=>{});
     if(animate)await new Promise(resolve=>setTimeout(resolve,750));
     setPrize(r);
   }catch(e){
     setError(e instanceof Error&&'status' in e&&e.status===409?e.message:'Не удалось проверить результат. Повтори запрос или проверь гараж. Повторного обмена не будет.');
   }finally{lock.current=false;setBusy(false);}
 }
 return <section className="ct" style={{'--tier':tiers[target].color} as CSSProperties}>
  <header className="journey-head"><button onClick={back} aria-label="Назад">‹</button><h2>Контракты</h2></header>
  <div className="ct-hero">
   <small>ОБМЕН · 5 В 1</small>
   <h3>{tiers[target].name} номер</h3>
   <div className="ct-slots">{[0,1,2,3,4].map(i=><button key={i} disabled={!chosen[i]} onClick={()=>pick(chosen[i])} aria-label={chosen[i]?'Убрать '+chosen[i].plate:'Пустое место '+(i+1)}>{chosen[i]?<LicensePlate plate={chosen[i].plate} kind={chosen[i].kind}/>:'+'}</button>)}</div>
   <div className="ct-line"><span>Выбрано {chosen.length} из 5</span><b>{cash(total)}</b></div>
   <button className="ct-action" disabled={chosen.length!==5||busy} onClick={()=>setRequest(crypto.randomUUID())}>Проверить контракт</button>
  </div>
  <div className="pref-box"><SaleSwitch {...sale}/></div>
  <div className="ct-line"><b>Из гаража</b><button disabled={loading} onClick={()=>{choose([]);setReload(x=>x+1)}}>↻ Обновить</button></div>
  <select aria-label="Редкость для обмена" value={tier} onChange={e=>{choose([]);setTier(e.target.value as PlateRarity)}}>
   {levels.map(k=><option key={k} value={k}>{tiers[k].plural} ({rows.filter(x=>x.rarity===k).length}) → {tiers[order[order.indexOf(k)+1]].name}</option>)}
  </select>
  {loading?<p>Загружаем номера…</p>:problem?<p role="alert">{problem}</p>:<>
    {list.length<5?<div className="ct-line"><span>Не хватает · {5-list.length} шт.</span><button onClick={play}>К номерам ›</button></div>:
    <div className="ct-line"><button onClick={()=>choose(list.slice(0,5))}>Выбрать 5 дешёвых</button><button onClick={()=>choose([])}>Сбросить</button></div>}
    <div className="ct-grid">{list.map(p=>{
      const selected=chosen.some(x=>x.id===p.id);
      return <button key={p.id} aria-pressed={selected} disabled={!selected&&chosen.length===5} onClick={()=>pick(p)}>
       <LicensePlate plate={p.plate} kind={p.kind}/><span>{selected?'✓ ':''}{cash(p.reward)}</span>
      </button>
    })}</div>
  </>}
  <details><summary>Правила обмена</summary><p>Пять номеров одной редкости навсегда заменяются одним гражданским номером следующей редкости. Регион случайный. Приз попадает в гараж. Цена может оказаться ниже суммы обмена.</p><p>Не участвуют мифические, событийные и нулевые номера, номера в сейфе, на авто, в продаже или в активном обмене. Контракт не расходует рубли и билеты и не увеличивает счётчик открытий.</p></details>
  {request&&<GameDialog variant="ct-modal" title={prize?'Номер в гараже':busy?'Объединяем номера…':'Подтвердить контракт?'} locked={busy} onClose={reset}>
   {prize?<div className={animate?'ct-win ct-pop':'ct-win'}>
    <b style={{color:tiers[prize.rarity].color}}>{tiers[prize.rarity].name}</b>
    <LicensePlate plate={prize.plate} kind={prize.kind}/><strong>{cash(prize.reward)}</strong>
    {prize.album_new&&<span>Новая карточка в альбоме</span>}
    <button className="ct-action" onClick={reset}>Готово</button>
   </div>:<>
    <div className={'ct-check'+(busy&&animate?' ct-merge':'')}>{chosen.map(x=><div key={x.id}><LicensePlate plate={x.plate} kind={x.kind}/><b>{cash(x.reward)}</b></div>)}</div>
    <p>Эти пять номеров на сумму <b>{cash(total)}</b> исчезнут навсегда. Взамен ты получишь один номер редкости «{tiers[target].name}». Он может стоить дешевле.</p>
    {error&&<p role="alert">{error}</p>}
    <div className="dialog-actions"><button disabled={busy} onClick={reset}>{error?'Обновить':'Отмена'}</button><button className="gold-action" disabled={busy} onClick={send}>{busy?'Обмен…':error?'Повторить':'Обменять 5 номеров'}</button></div>
   </>}
  </GameDialog>}
 </section>
}

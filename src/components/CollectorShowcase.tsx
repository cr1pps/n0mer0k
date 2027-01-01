import {useState} from 'react';
import {CarThumbnail} from './CarVisual';
import {carById} from './CarCollectionPreview';
import {GaragePlate} from './GaragePlate';
import {levelProgress} from '../lib/levelProgress';
import './CollectorShowcase.css';

type Face={plate:string;kind:string};
type Plate=Face&{id:number;reward:number};
type Title={id:string;label:string;rule:string;ok:boolean};
type Display={title:string;label:string;car:string|null;featured:Face[]};
type Personal=Omit<Display,'featured'>&{
  visible:boolean;plates:Plate[];featured:Plate[];cars:{model:string;count:number}[];
  titles:Title[];plateSum:number;carSum:number;vaultCount:number;carsOwned:number;opened:number;xp:number;
};
export type Showcase=Display|Personal;
export type ProfileChoice={model:string|null;selected:number[];badge:string;showPublic:boolean};
const rub=(value:number)=>value.toLocaleString('ru-RU')+' ₽';
const modelName=(id:string)=>carById(id)?.name??id.replace(/_/g,' ');
const choice=(data:Personal):ProfileChoice=>({model:data.car,selected:data.featured.map(p=>p.id),badge:data.title,showPublic:data.visible});

export function CollectorShowcase({data,level,save}:{data:Showcase;level:number;save:(value:ProfileChoice)=>Promise<void>}){
 const owner='plates' in data?data:null;
 const [draft,setDraft]=useState<ProfileChoice|null>(null);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState('');
 const [error,setError]=useState('');
 const model=draft?draft.model:data.car;
 const label=owner?.titles.find(t=>t.id===draft?.badge)?.label??data.label;
 const progress=owner&&levelProgress(owner.xp,level);
 const best=owner?.plates.slice(0,3)??[];
 const featured=draft&&owner?draft.selected.flatMap(id=>owner.plates.filter(p=>p.id===id)):data.featured;
 const automatic=!!owner&&!featured.length;
 const visible=automatic?best:featured;
 function edit(){
   if(!owner)return;
   setNotice('');setError('');setDraft(choice(owner));
 }
 async function submit(){
   if(!draft||busy)return;
   if(draft.showPublic&&!window.confirm('Показать в профиле рынка титул, выбранную машину и закреплённые номера ('+draft.selected.length+')?'))return;
   setBusy(true);setError('');
   try{await save(draft);setDraft(null);setNotice(draft.showPublic?'Витрина видна на рынке':'Витрина видна только тебе');}
   catch(e){setError(e instanceof Error?e.message:'Не удалось сохранить профиль');}
   finally{setBusy(false);}
 }
 return <section className="cs-collector" aria-label="Витрина коллекционера">
   <div className="cs-cover">
     <div className="cs-heading"><strong>{label}</strong>{owner&&!draft&&<button type="button" onClick={edit}>Настроить</button>}</div>
     {model?<><CarThumbnail id={model} name={modelName(model)} eager/><b>{modelName(model)}</b></>:
      owner&&<small>{owner.cars.length?'Выбери любимую машину в настройках витрины':'После открытия контейнера здесь можно выбрать машину'}</small>}
     {owner&&!draft&&<small>{owner.visible?'Витрина открыта на рынке':'Личная витрина'}</small>}
   </div>
   {visible.length>0&&<div className="cs-featured">
     <strong>{automatic?'Самые дорогие · только для тебя':'На витрине'}</strong>
     {visible.map((item,i)=><div className="cs-row" key={i}>
       <GaragePlate plate={item.plate} kind={item.kind}/>
       {owner&&<b>{rub((item as Plate).reward)}</b>}
     </div>)}
   </div>}
   {owner&&draft&&<fieldset disabled={busy}>
     <label>Любимая машина<select value={draft.model??''} onChange={e=>setDraft({...draft,model:e.target.value||null})}>
      <option value="">Не показывать</option>
      {owner.cars.map(c=><option key={c.model} value={c.model}>{modelName(c.model)} × {c.count}</option>)}
     </select></label>
     <label>Титул коллекции<select value={draft.badge} onChange={e=>setDraft({...draft,badge:e.target.value})}>
       {owner.titles.map(t=><option key={t.id} value={t.id} disabled={!t.ok}>{t.label}{t.ok?'':' · закрыт'}</option>)}
     </select></label>
     <details><summary>Как открыть титулы</summary>{owner.titles.map(t=><p key={t.id}>{t.ok?'✓ ':''}{t.label} · {t.rule}</p>)}</details>
     <div className="cs-heading"><b>Номера · {draft.selected.length}/3</b>
       {!!best.length&&<button type="button" onClick={()=>setDraft({...draft,selected:best.map(p=>p.id)})}>Выбрать лучшие</button>}</div>
     {!owner.plates.length&&<small>Пока нет номеров вне сейфа и событий.</small>}
     {[0,1,2].map(i=><label key={i} hidden={i>=owner.plates.length}>Место {i+1}
      <select value={draft.selected[i]??''} disabled={i>draft.selected.length} onChange={e=>{
        const pins=[...draft.selected];
        if(e.target.value)pins[i]=Number(e.target.value);else pins.splice(i,1);
        setDraft({...draft,selected:pins});
      }}><option value="">Свободно</option>
      {owner.plates.map(p=><option key={p.id} value={p.id} disabled={draft.selected.includes(p.id)&&draft.selected[i]!==p.id}>{p.plate} · {rub(p.reward)}</option>)}
      </select></label>)}
     <label className="cs-check"><input type="checkbox" checked={draft.showPublic} onChange={e=>setDraft({...draft,showPublic:e.target.checked})}/>Показывать витрину на рынке</label>
     <small>Другие игроки увидят титул, любимую машину и только закреплённые номера. Статистика и оценка коллекции останутся личными.</small>
     {error&&<p role="alert">{error}</p>}
     <div className="cs-heading"><button type="button" onClick={()=>setDraft(null)}>Отмена</button>
       <button className="cs-save" type="button" onClick={()=>void submit()}>{busy?'Сохраняем…':'Сохранить'}</button></div>
   </fieldset>}
   {notice&&<small role="status">{notice}</small>}
   {owner&&progress&&<div className="cs-stats">
    <div className="cs-heading"><strong>Оценка коллекции</strong><b>{rub(owner.plateSum+owner.carSum)}</b></div>
    <div className="cs-heading"><small>Номера</small><span>{rub(owner.plateSum)}</span></div>
    <div className="cs-heading"><small>Машины</small><span>{rub(owner.carSum)}</span></div>
    <details><summary>Как считается оценка</summary><p>Учитываем базовую стоимость номеров, включая сейф, без событийных номеров и временных надбавок. Каждую машину оцениваем по цене контейнера её редкости. Цена на рынке может отличаться.</p></details>
    <div className="cs-numbers">{[['Открытий',owner.opened],['Моделей',owner.cars.length],['В сейфе',owner.vaultCount]].map(([k,v])=><div key={k}><b>{v.toLocaleString('ru-RU')}</b><small>{k}</small></div>)}</div>
    <div className="cs-heading"><b>Уровень {level}</b><small>До следующего · {progress.left} XP</small></div>
    <progress value={progress.percent} max={100} aria-label="Прогресс уровня"/>
   </div>}
 </section>;
}

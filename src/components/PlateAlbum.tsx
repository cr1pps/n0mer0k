import {useEffect,useState} from 'react';
import {gameApi} from '../lib/gameApi';
import {carImageUrl} from '../lib/carImages';
import {historicalSeries} from '../lib/historicalSeries';
import './PlateAlbum.css';

type Album={cards:Record<string,string>;car:boolean;sets:{id:number;title:string;reward:number;pairs:string[]}[]};
type Player={coins:number;xp:number;level:number;achievements:Record<string,boolean>};
const filters=['Все','Осталось','Собрано','История ×10'];

export function PlateAlbum({initData,onPlayer,back,choose}:{initData:string;onPlayer:(p:Player)=>void;back:()=>void;choose:(region:string)=>void}){
 const [data,setData]=useState<Album>();
 const [failed,setFailed]=useState(false);
 const [attempt,retry]=useState(0);
 const [filter,select]=useState(0);
 useEffect(()=>{
   let active=true;
   gameApi<{album:Album;player:Player}>(initData,'achievements').then(r=>{
     if(!active)return;
     if(!r.album)throw Error();
     setData(r.album);onPlayer(r.player);
   }).catch(()=>{if(active)setFailed(true)});
   return ()=>{active=false};
 },[attempt,initData,onPlayer]);
 const pairs=data?.sets.flatMap(s=>s.pairs)??[];
 const found=(key:string)=>!!data?.cards[key];
 const done=pairs.filter(found).length;
 const percent=pairs.length?Math.floor(done*100/pairs.length):0;
 function visible(key:string){
   return filter===1?!found(key):filter===2?found(key):filter===3?historicalSeries.has(key):true;
 }
 return <section className="pa">
   <header className="journey-head"><button aria-label="Назад" onClick={back}>‹</button><h2>Альбом коллекционера</h2></header>
   {failed?<button onClick={()=>{setFailed(false);retry(x=>x+1)}}>Не удалось загрузить · Повторить</button>:!data?<p>Загружаем альбом…</p>:<>
   <div className="pa-cover">
    <img src={carImageUrl('onyx_gt')} alt="Onyx GT"/>
    <small>КОЛЛЕКЦИЯ 01 · СПЕЦСЕРИИ</small>
    <h3>Onyx GT</h3>
    <span>{data.car?'Награда получена ✓':'За полный альбом'}</span>
    <div><b>{done} из {pairs.length} карточек</b><b>{percent}%</b></div>
    <progress value={done} max={pairs.length} aria-label="Собрано карточек"/>
   </div>
   <details><summary>Как собрать альбом</summary>
    <p>Открывай гражданские номера России. Нужны три буквы и точный код региона, цифры в центре любые. А123МР 97 и А777МР 97 заполняют одну карточку.</p>
    <p>Автопродажа, продажа и смена сезона не стирают находки. При запуске учтены подтверждённые номера из гаража и сохранённых записей. Покупка на рынке не считается открытием.</p>
    <p>За каждый набор рубли начисляются автоматически один раз при обновлении профиля или альбома. Собери все наборы, чтобы получить легендарный Onyx GT. Метка ×10 обозначает историческую пару.</p>
   </details>
   <nav aria-label="Карточки альбома">{filters.map((f,i)=><button key={i} aria-pressed={filter===i} onClick={()=>select(i)}>{f}</button>)}</nav>
   {!pairs.some(visible)?<p>{filter===1?'Все карточки собраны!':'Пока нет находок. Выбери регион во вкладке «Все».'}</p>:<>
   {filter!==2&&<small>Нажми пустую карточку, чтобы выбрать регион.</small>}
   {data.sets.map(s=>{
    const cards=s.pairs.filter(visible);
    if(!cards.length)return null;
    const count=s.pairs.filter(found).length;
    return <article key={s.id}>
     <div><b>{s.title} · {count}/{s.pairs.length}</b><span>{count===s.pairs.length?'✓ ': '+'}{s.reward.toLocaleString('ru-RU')} ₽</span></div>
     <section>{cards.map(k=>{
       const [letters,region]=k.split(' ');
       const value=data.cards[k]?.split(' ')[0]??letters[0]+'···'+letters.slice(1);
       return <button key={k} disabled={found(k)} aria-label={found(k)?data.cards[k]:'Выбрать регион · '+k} onClick={()=>choose(region)}>
         <strong>{value}<em>{region}</em></strong>
         <small>{found(k)?'✓ Собрано':'Регион '+region+' ›'}{historicalSeries.has(k)&&<i>×10</i>}</small>
       </button>
     })}</section>
    </article>
   })}
   </>}
   </>}
 </section>
}

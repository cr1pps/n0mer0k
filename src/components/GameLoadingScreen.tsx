import './GameLoadingScreen.css';
import { LicensePlate } from './LicensePlate';
type Stage = 'telegram'|'subscription'|'profile'|'error'|'external';
const stages = {
 telegram:{title:'Запуск игры',text:'Подключаем Telegram…',step:0},
 subscription:{title:'Подключение',text:'Проверяем доступ к игре…',step:1},
 profile:{title:'Загрузка игры',text:'Загружаем профиль, баланс и гараж…',step:2},
 error:{title:'Не удалось загрузить игру',text:'Проверь подключение к интернету и попробуй снова.',step:2},
 external:{title:'Открой игру в Telegram',text:'Для загрузки твоего профиля нужен запуск через бота.',step:0},
};
export function GameLoadingScreen({stage,error,onRetry}:{stage:Stage;error?:string;onRetry?:()=>void}){
 const current=stages[stage], failed=stage==='error'||stage==='external';
 return <main className="game-loading-screen" aria-label="Загрузка N0MER0K" aria-busy={!failed}>
  <div className="gl-content">
   <div className="gl-brand"><span>N</span><em>0</em><span>MER</span><em>0</em><span>K</span></div>
   <div className="gl-tag">КОЛЛЕКЦИЯ АВТОМОБИЛЬНЫХ НОМЕРОВ</div>
   <div className="gl-plate"><LicensePlate plate="А777АА 77"/></div>
   <h1>{current.title}</h1>
   <p role="status" aria-live="polite">{current.text}</p>
   {!failed&&<><div className="gl-track" role="progressbar" aria-label="Загрузка игры"><i/></div><div className="gl-steps" aria-hidden="true">{['Telegram','Доступ','Профиль'].map((label,i)=><span key={label} className={i===current.step?'gl-current':i<current.step?'gl-done':''}><i/>{label}</span>)}</div></>}
   {stage==='error'&&<><small className="gl-error">{error}</small><button type="button" className="gl-action" onClick={onRetry}>Повторить загрузку</button></>}
   {stage==='external'&&<a className="gl-action" href="https://t.me/n0mer0k2027_bot">Открыть в Telegram</a>}
  </div>
  <div className="gl-footer">N0MER0K <span>·</span> ТВОЯ КОЛЛЕКЦИЯ</div>
 </main>;
}

import './GameLoadingScreen.css';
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
   <div className={'gl-emblem'+(failed?' gl-stopped':'')} aria-hidden="true">
    <div className="gl-orbit"/><div className="gl-orbit gl-orbit-inner"/>
    <svg viewBox="0 0 160 160" fill="none" className="gl-art"><path d="M80 20 132 49v62l-52 29-52-29V49L80 20Z" fill="#211e19" stroke="#ad884b" strokeWidth="2"/><path d="M80 29 123 53v54l-43 24-43-24V53l43-24Z" stroke="#6b5434" strokeWidth="1.5"/><rect x="22" y="58" width="116" height="43" rx="6" fill="#f3f0e7" stroke="#d4ae69" strokeWidth="3"/><rect x="26" y="62" width="108" height="35" rx="3" stroke="#292723" strokeWidth="1.6"/><path d="M108 62v35" stroke="#292723" strokeWidth="1.5"/><text x="66" y="86" textAnchor="middle" fill="#242424" fontFamily="MotorF4Plate,Arial,sans-serif" fontSize="23" fontWeight="700" textLength="72" lengthAdjust="spacingAndGlyphs">А777АА</text><text x="121" y="78" textAnchor="middle" fill="#242424" fontSize="14" fontFamily="Arial,sans-serif" fontWeight="700">77</text><text x="121" y="91" textAnchor="middle" fill="#242424" fontSize="7" fontFamily="Arial,sans-serif">RUS</text></svg>
   </div>
   <h1>{current.title}</h1>
   <p role="status" aria-live="polite">{current.text}</p>
   {!failed&&<><div className="gl-track" role="progressbar" aria-label="Загрузка игры"><i/></div><div className="gl-steps" aria-hidden="true">{['Telegram','Доступ','Профиль'].map((label,i)=><span key={label} className={i===current.step?'gl-current':i<current.step?'gl-done':''}><i/>{label}</span>)}</div></>}
   {stage==='error'&&<><small className="gl-error">{error}</small><button type="button" className="gl-action" onClick={onRetry}>Повторить загрузку</button></>}
   {stage==='external'&&<a className="gl-action" href="https://t.me/n0mer0k2027_bot">Открыть в Telegram</a>}
  </div>
  <div className="gl-footer">N0MER0K <span>·</span> ТВОЯ КОЛЛЕКЦИЯ</div>
 </main>;
}

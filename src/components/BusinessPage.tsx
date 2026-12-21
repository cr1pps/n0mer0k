import {useState} from 'react';
import {BUSINESSES,businessPlan,MAX_BUSINESS_LEVEL,type BusinessId} from '../lib/businessPresentation';
import './BusinessPage.css';
const money=(n:number)=>n.toLocaleString('ru-RU')+' ₽';
const icons:Record<BusinessId,string>={wash:'M4 16h16v5H4zM6 16l2-5h8l2 5M8 3l-2 4m6-4-2 4m6-4-2 4',tires:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',service:'M14 4a5 5 0 0 0-6 6L3 15v6h6l5-5a5 5 0 0 0 6-6l-4 4-4-4Z',dealer:'M3 21V6l9-3 9 3v15M5 16h14M7 16l2-5h6l2 5M7 16v3m10-3v3'};
export function BusinessPage({onBack}:{onBack:()=>void}){
 const [id,setId]=useState<BusinessId>('wash'),[level,setLevel]=useState(1),[hours,setHours]=useState(8);
 const plan=businessPlan(id,level,hours)!;
 return <section className="n0-business" aria-label="Бизнесы — симулятор">
  <header className="journey-head">
   <button type="button" onClick={onBack} aria-label="Назад">‹</button>
   <h2>Бизнесы</h2><span className="mode-tag">Симулятор</span>
  </header>
  <p className="mode-copy">Сравни предприятия при разных условиях. Расчёты не влияют на игровой баланс.</p>
  <div className="nb-grid" role="group" aria-label="Предприятие">{BUSINESSES.map(b=><button type="button" key={b.id} aria-pressed={id===b.id} onClick={()=>{setId(b.id);}}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[b.id]}/></svg><b>{b.name}</b><small>{money(b.cost)}</small></button>)}</div>
  <div className="profit-panel" role="status">
   <div><small>Прибыль в сутки</small><strong>{money(plan.net)}</strong></div>
   <div><small>Окупаемость</small><strong>{plan.paybackDays} дн.</strong></div>
  </div>
  <div className="nb-card"><h3>{plan.business.name}</h3><p>{plan.business.description}</p><div className="nb-label"><span>Уровень предприятия</span><b>{level} / {MAX_BUSINESS_LEVEL}</b></div><div className="nb-levels" role="group" aria-label="Уровень предприятия">{Array.from({length:MAX_BUSINESS_LEVEL},(_,i)=>i+1).map(l=><button type="button" key={l} aria-pressed={level===l} onClick={()=>setLevel(l)}>{l}</button>)}</div><label className="nb-label" htmlFor="nb-hours">Работа в сутки <b>{hours} ч.</b></label><input id="nb-hours" type="range" min={1} max={8} step={1} value={hours} onChange={e=>setHours(Number(e.target.value))}/><div className="nb-label"><small>1 ч.</small><small>8 ч.</small></div></div>
  <details className="nb-card"><summary>Подробный расчёт</summary><dl><div><dt>Стартовая стоимость</dt><dd>{money(plan.business.cost)}</dd></div><div><dt>Все улучшения</dt><dd>{money(plan.upgradeCost)}</dd></div><div><dt>Вложения всего</dt><dd>{money(plan.totalCost)}</dd></div><div><dt>Выручка за сутки</dt><dd>{money(plan.gross)}</dd></div><div><dt>Расходы за сутки</dt><dd>−{money(plan.expenses)}</dd></div><div className="nb-profit"><dt>Чистая прибыль</dt><dd>{money(plan.net)}</dd></div><div><dt>Окупаемость</dt><dd>{plan.paybackDays} дн.</dd></div></dl><small>Расчёт при одинаковом количестве часов работы каждый день, без дополнительных налогов и случайных событий.</small></details>
  <button type="button" className="nb-reset" onClick={()=>{setId('wash');setLevel(1);setHours(8);}}>Сбросить расчёт</button>
 </section>;
}

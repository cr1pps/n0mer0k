import {useState,type CSSProperties} from 'react';
import {LicensePlate} from './LicensePlate';
import {CarVisual} from './CarVisual';
import {previewAppearance} from '../lib/carTuningPreview';
import {MATERIALS,RECIPES,newPractice,requirements,craftPractice,type RecipeId} from '../lib/craftPresentation';
import './CraftPage.css';
export function CraftPage({onBack}:{onBack:()=>void}){
 const [state,setState]=useState(newPractice),[id,setId]=useState<RecipeId>('silver_frame');
 const recipe=RECIPES.find(r=>r.id===id)??RECIPES[0];
 const needs=requirements(state.stock,recipe),ready=needs.every(m=>m.missing===0);
 const appearance=previewAppearance({body:id==='graphite'?'graphite':'original',neon:id==='blue_neon'?'blue':'none',original:false});
 return <section className="n0-craft" aria-label="Мастерская — пробный крафт">
  <header className="journey-head">
   <button type="button" onClick={onBack} aria-label="Назад">‹</button>
   <h2>Мастерская</h2><span className="mode-tag">Пробный режим</span>
  </header>
  <p className="mode-copy">Используй учебные материалы. Баланс и гараж останутся без изменений.</p>
  <div className="nc-card"><div className="nc-recipes" role="group" aria-label="Чертежи">{RECIPES.map(r=><button type="button" key={r.id} aria-pressed={id===r.id} onClick={()=>setId(r.id)}><i style={{background:r.tone}}/><span>{r.name}</span></button>)}</div></div>
  <div className="nc-card"><div className="material-heading"><h3>{recipe.name}</h3><small role="status">Создано · {state.made.filter(x=>x===id).length}</small></div><div className="nc-art" style={{'--craft-tone':recipe.tone,'--craft-neon':appearance.neon||'transparent'} as CSSProperties}>{recipe.kind==='plate'?<div className="nc-frame"><LicensePlate plate="А777АА 77"/></div>:<CarVisual id="bmw_e30" name="BMW E30 — пример" previewFilter={appearance.filter}/>}</div><div className="material-heading"><b>Материалы</b><small>Есть / нужно</small></div><div className="nc-needs">{needs.map(m=><div key={m.id}><span>{m.name}</span><b data-missing={m.missing>0}>{m.have} / {m.need}{m.missing>0?' · не хватает '+m.missing:''}</b></div>)}</div><button type="button" className="nc-action" disabled={!ready} onClick={()=>setState(previous=>craftPractice(previous,id))}>{ready?'Создать образец':'Не хватает материалов'}</button></div>
  <details className="nc-card"><summary>Запас материалов</summary><div className="nc-materials">{MATERIALS.map(m=><div key={m.id}><small>{m.name}</small><b>{state.stock[m.id]}</b></div>)}</div></details>
  <div className="nc-card">
   <div className="material-heading"><h3>Образцы</h3><b aria-live="polite">{state.made.length}</b></div>
   {RECIPES.filter(r=>state.made.includes(r.id)).map(r=><p key={r.id}>{r.name} · ×{state.made.filter(x=>x===r.id).length}</p>)}
   <small>При выходе образцы исчезнут, а материалы восстановятся.</small>
   <button type="button" disabled={!state.made.length} onClick={()=>{setState(newPractice());setId('silver_frame');}}>Начать заново</button>
  </div>
 </section>;
}

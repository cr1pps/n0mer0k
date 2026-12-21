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
  <header className="nc-head"><div><small>N0MEROK / CRAFT</small><h2>Мастерская</h2></div><button type="button" onClick={onBack}>‹ Ещё</button></header>
  <div className="nc-card"><strong>Пробная мастерская</strong><p>Учебные материалы и предметы действуют только на этом экране. Не используются монеты, Stars или имущество из гаража.</p></div>
  <div className="nc-card"><h3>Материалы</h3><div className="nc-materials">{MATERIALS.map(m=><div key={m.id}><small>{m.name}</small><b>{state.stock[m.id]}</b></div>)}</div></div>
  <div className="nc-card"><h3>Чертежи</h3><div className="nc-recipes">{RECIPES.map(r=><button type="button" key={r.id} aria-pressed={id===r.id} onClick={()=>setId(r.id)}><i style={{background:r.tone}}/><span>{r.name}</span></button>)}</div></div>
  <div className="nc-card"><h3>{recipe.name}</h3><div className="nc-art" style={{'--craft-tone':recipe.tone,'--craft-neon':appearance.neon||'transparent'} as CSSProperties}>{recipe.kind==='plate'?<div className="nc-frame"><LicensePlate plate="А777АА 77"/></div>:<CarVisual id="bmw_e30" name="BMW E30 — пример" previewFilter={appearance.filter}/>}</div><small>Предпросмотр на условном номере или автомобиле.</small><h3>Нужные материалы</h3><div className="nc-needs">{needs.map(m=><div key={m.id}><span>{m.name}</span><b data-missing={m.missing>0}>{m.have} / {m.need}{m.missing>0?' · не хватает '+m.missing:''}</b></div>)}</div><button type="button" className="nc-action" disabled={!ready} onClick={()=>setState(previous=>craftPractice(previous,id))}>{ready?'Создать пробный предмет':'Не хватает материалов'}</button></div>
  <div className="nc-card"><h3>Создано в этой сессии: {state.made.length}</h3><div aria-live="polite">{state.made.length?RECIPES.filter(r=>state.made.includes(r.id)).map(r=><p key={r.id}>{r.name} · ×{state.made.filter(x=>x===r.id).length}</p>):<p>Пока нет созданных предметов.</p>}</div><button type="button" onClick={()=>{setState(newPractice());setId('silver_frame');}}>Сбросить пробную мастерскую</button></div>
  <small>Настоящие чертежи, выдача материалов и сохранение предметов требуют серверной системы крафта.</small>
 </section>;
}

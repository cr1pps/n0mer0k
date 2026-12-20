import {useEffect,useState} from 'react';
import {gameApi} from '../lib/gameApi';
import './SeasonPage.css';
export type DailyTheme={day:string;kind:string;pattern:string;title:string};
export function DailyThemeButton({initData,selected,disabled,onSelect}:{initData:string;selected:DailyTheme|null;disabled:boolean;onSelect:(t:DailyTheme|null)=>void}){
 const [theme,setTheme]=useState<DailyTheme|null>(null);
 useEffect(()=>{let alive=true;const load=()=>gameApi<DailyTheme>(initData,'daily_theme_state').then(t=>{if(alive)setTheme(t)}).catch(()=>{});void load();const timer=window.setInterval(()=>{if(document.visibilityState==='visible')void load()},60000);return()=>{alive=false;window.clearInterval(timer)};},[initData]);
 const active=!!selected&&selected.day===theme?.day;
 return <button type="button" className={'se-banner se-theme'+(active?' se-theme-active':'')} disabled={disabled||!theme} aria-pressed={active} onClick={()=>onSelect(active?null:theme)}><b>🎲 Тематические</b><span>{theme?.title??'Загрузка темы'}</span><strong>{active?'✓':'›'}</strong></button>;
}

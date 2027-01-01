import {useEffect,useState} from 'react';
import {gameApi} from '../lib/gameApi';
import './DailyThemeButton.css';

export type DailyTheme={day:string;kind:string;pattern:string;title:string};
export function DailyThemeButton({initData,selected,disabled,onSelect}:{initData:string;selected:DailyTheme|null;disabled:boolean;onSelect:(t:DailyTheme|null)=>void}){
 const [theme,setTheme]=useState<DailyTheme|null>(null);
 const [failed,setFailed]=useState(false);
 const [retry,setRetry]=useState(0);
 useEffect(()=>{
   let alive=true,loading=false;
   async function load(){
     if(loading)return;
     loading=true;
     try {
       const next=await gameApi<DailyTheme>(initData,'daily_theme_state');
       if(!next?.title||!next.day||!next.kind)throw new Error();
       if(alive){setTheme(next);setFailed(false);}
     } catch {
       if(alive){setTheme(null);setFailed(true);}
     } finally {loading=false;}
   }
   function refresh(){if(document.visibilityState==='visible')void load();}
   void load();
   const timer=window.setInterval(refresh,60000);
   document.addEventListener('visibilitychange',refresh);
   return ()=>{alive=false;window.clearInterval(timer);document.removeEventListener('visibilitychange',refresh);};
 },[initData,retry]);
 const active=!!theme&&selected?.day===theme.day;
 return <button type="button" className="se-theme" disabled={disabled||(!theme&&!failed)} aria-pressed={active}
   onClick={()=>{
     if(failed){setFailed(false);setRetry(n=>n+1);return;}
     if(theme)onSelect(active?null:theme);
   }}>
   <b>Тематические</b>
   <span>{active?'✓ ':''}{theme?.title??(failed?'Повторить загрузку':'Загрузка…')}</span>
 </button>;
}

import {useState} from 'react';
import {gameApi} from '../lib/gameApi';
import './DailyMission.css';
export type StreakState={day:string;claimed:boolean;streak:number;reward:number};
export function LoginStreak({initData,initial,onBalance,onClose}:{initData:string;initial:StreakState;onBalance:(n:number)=>void;onClose:()=>void}){
 const [state,setState]=useState(initial),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function claim(){if(busy||state.claimed)return;setBusy(true);setError('');try{const r=await gameApi<{state:StreakState;coins:number}>(initData,'login_streak_claim',{day:state.day});setState(r.state);onBalance(Number(r.coins));}catch(e){setError(e instanceof Error?e.message:'Ошибка');}finally{setBusy(false);}}
 return <div className="dm-backdrop"><section className="dm-window" role="dialog" aria-modal="true" aria-label="Ежедневная серия входов"><button className="dm-close" disabled={busy} onClick={onClose}>×</button><div className="dm-kicker">DAILY STREAK</div><h2>🔥 Ежедневная серия входов</h2><div className="dm-reward"><span>{state.streak}-й день</span><b>+{Number(state.reward).toLocaleString('ru-RU')} ₽</b></div><details className="rules-tip"><summary>ⓘ Как растёт награда</summary>Получай награду каждый день. За каждый следующий день +2 000 ₽, максимум 27 000 ₽. Пропущенный день сбрасывает серию.</details><button className="dm-action" disabled={busy} onClick={state.claimed?onClose:()=>void claim()}>{state.claimed?'Продолжить':busy?'Получаем…':'Забрать награду'}</button>{error&&<p className="dm-error">{error}</p>}</section></div>;
}

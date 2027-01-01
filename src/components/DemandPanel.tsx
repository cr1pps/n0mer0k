import {useEffect,useState} from 'react';
import {gameApi} from '../lib/gameApi';
import type {DemandBoard} from '../lib/garageDemand';
import './DemandPanel.css';

export function useDemand(initData:string,orders:boolean,vaultIds:string){
  const [board,setBoard]=useState<DemandBoard|null>(null);
  const [failed,setFailed]=useState(false);
  const [version,change]=useState(0);
  function reload(){change(n=>n+1);}
  useEffect(()=>{
    let live=true;
    let timer:number|undefined;
    if(orders||!initData){setBoard(null);return;}
    setFailed(false);
    gameApi<DemandBoard>(initData,'demand_state').then(next=>{
      if(!live)return;
      if(!next?.offers||!next.day||!Number.isFinite(next.ttl))throw Error();
      setBoard(next);
      timer=window.setTimeout(()=>{setBoard(null);reload();},Math.max(1500,next.ttl*1000+300));
    }).catch(()=>{if(live){setBoard(null);setFailed(true);}});
    const resume=()=>{if(!document.hidden)reload();};
    document.addEventListener('visibilitychange',resume);
    return ()=>{live=false;window.clearTimeout(timer);document.removeEventListener('visibilitychange',resume);};
  },[initData,orders,version,vaultIds]);
  return {board,failed,reload};
}

export function DemandPanel({board,failed,reload,only,toggle,count}:ReturnType<typeof useDemand>&{
 only:boolean;toggle:()=>void;count:number;
}){
  if(!board)return <div className="gd-panel" role="status">{failed?
    <button type="button" onClick={reload}>Цены недоступны · Повторить</button>:'Проверяем цены…'}</div>;
  return <section className="gd-panel" aria-label="Спрос дня">
    <header><strong>Спрос дня</strong><small>до 00:00 МСК</small>
      <button type="button" aria-pressed={only} onClick={toggle}>{only?'Показать все':'В спросе · '+count}</button>
    </header>
    <div><b>+20%</b> {board.series.join(' · ')} <b>+10%</b> {board.regions.join(' · ')}</div>
    <small>Гражданские номера · до +50 000 ₽ за номер. Доплата уже в цене продажи из гаража. На заказы и рынок не действует.</small>
  </section>;
}

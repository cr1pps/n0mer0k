import {useLayoutEffect, useState} from 'react';

const rubles = new Intl.NumberFormat('ru-RU');

// Interpolate only the label. The game always uses the server reward.
export function RewardLabel({amount,animate}:{amount:number|null;animate:boolean}) {
  const [shown,setShown]=useState(amount);
  useLayoutEffect(()=>{
    if(!animate || amount===null || shown===null || amount===shown){
      setShown(amount);
      return;
    }
    const start=performance.now(), from=shown;
    let frame=0;
    const step=(time:number)=>{
      const t=Math.min(1,Math.max(0,(time-start)/160));
      setShown(Math.round(amount+(from-amount)*(1-t)**3));
      if(t<1)frame=requestAnimationFrame(step);
    };
    frame=requestAnimationFrame(step);
    return ()=>cancelAnimationFrame(frame);
    // Each new target starts from the current frame, not the last target.
  },[amount,animate]);
  const value=animate?shown:amount;
  return <b>{value===null?'—':rubles.format(value)+' ₽'}</b>;
}

export function DropLight({rarity}:{rarity:string}) {
  return <span className="drop-flash" data-rarity={rarity} aria-hidden="true"/>;
}

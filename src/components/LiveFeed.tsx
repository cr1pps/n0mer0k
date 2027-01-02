import {useEffect,useRef} from 'react';
import {gameApi} from '../lib/gameApi';
import {newWin,type WinEvent} from '../lib/newWin';

// Keep the cursor across tabs. Opening or resuming the app is a silent baseline.
export function useWinNotices(initData:string,notify:(text:string,type:'success')=>void,quiet:boolean){
 const muted=useRef(quiet);
 useEffect(()=>{muted.current=quiet;},[quiet]);
 useEffect(()=>{
  if(!initData)return;
  let stopped=false,baseline=true,busy=false,last=0,epoch=0;
  async function poll(){
   if(stopped||document.hidden||busy)return;
   busy=true;
   const revision=epoch;
   try{
    const {items}=await gameApi<{items:WinEvent[]}>(initData,'live_feed');
    if(stopped||revision!==epoch||document.hidden||!Array.isArray(items))return;
    const {cursor,message}=newWin(items,last);
    last=cursor;
    if(!baseline&&!muted.current&&message)notify(message,'success');
    baseline=false;
   }catch{baseline=true;}
   finally{busy=false;}
  }
  function visibility(){
   epoch++;baseline=true;
   if(!document.hidden)void poll();
  }
  void poll();
  const timer=window.setInterval(poll,30000);
  document.addEventListener('visibilitychange',visibility);
  return ()=>{stopped=true;window.clearInterval(timer);document.removeEventListener('visibilitychange',visibility);};
 },[initData,notify]);
}

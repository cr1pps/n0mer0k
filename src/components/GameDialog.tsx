import {useEffect,useRef,type ReactNode} from 'react';

export function GameDialog({title,children,onClose,locked=false,variant=''}:{
 title:string;children:ReactNode;onClose:()=>void;locked?:boolean;variant?:string
}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
  const el=ref.current;
  if(!el)return;
  const previous=document.activeElement;
  el.showModal();
  el.scrollTop=0;
  return ()=>{
   el.close();
   if(previous instanceof HTMLElement&&previous.isConnected)previous.focus({preventScroll:true});
  };
 },[]);
 return <dialog ref={ref} className={'game-dialog '+variant} aria-label={title}
  onCancel={e=>{e.preventDefault();if(!locked)onClose();}}
  onClick={e=>{if(e.target===e.currentTarget&&!locked)onClose();}}>
  <div className="game-dialog-body">
   <header><h2>{title}</h2><button type="button" aria-label="Закрыть" disabled={locked} onClick={onClose}>×</button></header>
   {children}
  </div>
 </dialog>;
}

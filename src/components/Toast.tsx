import type { ToastMessage } from '../types';

export function Toast({toasts,onDismiss}:{toasts:ToastMessage[];onDismiss:(id:string)=>void}){
  const message=toasts[0];
  if(!message)return null;
  return <div key={message.id} className="game-notice" data-tone={message.type}>
    <span aria-hidden="true">{message.type==='error'?'!':message.type==='success'?'✓':'i'}</span>
    <div role={message.type==='error'?'alert':'status'}>{message.text}</div>
    <button type="button" aria-label="Скрыть уведомление" onClick={()=>onDismiss(message.id)}>×</button>
  </div>;
}

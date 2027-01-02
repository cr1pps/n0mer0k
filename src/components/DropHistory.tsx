import {useState} from 'react';
import {GameDialog} from './GameDialog';
import type {Entry} from '../lib/dropHistory';
import {PLATE_RARITIES as tiers,PLATE_RARITY_ORDER} from '../config/plateRarities';
export function DropHistory({rows,saved,close}:{rows:Entry[];saved:boolean;close:()=>void}){
 const [tier,filter]=useState('');
 const visible=rows.filter(item=>!tier||item.rarity===tier);
 return <GameDialog title="История выпадений" variant="drops-log" onClose={close}>
  <small>{saved?'Последние 100 номеров на этом устройстве':'Хранилище недоступно · только этот сеанс'}</small>
  <select aria-label="Редкость" value={tier} onChange={e=>filter(e.target.value)}>
   <option value="">Все редкости · {rows.length}</option>
   {PLATE_RARITY_ORDER.map(k=><option value={k} key={k}>{tiers[k].plural} · {rows.filter(r=>r.rarity===k).length}</option>)}
  </select>
  {!visible.length&&<p>{rows.length?'Пока нет таких номеров':'Открой номер, и он появится здесь.'}</p>}
  {visible.map((r,i)=><article key={i} style={{borderLeftColor:tiers[r.rarity].color}}>
   <div><b>{r.plate}</b><small style={{color:tiers[r.rarity].color}}>{tiers[r.rarity].name}{r.status==='sold'?' · Автопродажа':''}</small></div>
   <div><b>{r.reward.toLocaleString('ru-RU')} ₽</b><small>{new Date(r.at).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</small></div>
  </article>)}
 </GameDialog>
}

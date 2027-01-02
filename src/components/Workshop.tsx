import {useId,useState} from 'react';
import type {Build} from './PerformanceShop';
import {gameApi} from '../lib/gameApi';
import {NEON_TONES} from '../lib/carTuningPreview';

const paint=['','#eb3047','#298afa','#13b78c','#ffac21','#9e61fc','#aabaca','#434e60'];
const paintNames=['Заводской','Рубин','Лазурь','Мята','Янтарь','Ирис','Серебро','Графит'];
const rims=['Штатные','Спорт','Турбо','Классика'];
const tint=[0,.28,.55,.8];
export type Style={paint:number;glass:number;rim:number;light:number;spoiler:number;kit:number;lamps:number;vinyl:number;stance:number};
export const stock:Style={paint:0,glass:0,rim:0,light:0,spoiler:0,kit:0,lamps:0,vinyl:0,stance:0};
export const glow=(s:Style)=>NEON_TONES[s.light].color;
// Windscreen bounds in a 120-unit square, measured on each front sprite.
// Top, bottom and half widths of upper/lower edges.
const glass:Record<string,number[]>={
 audi_r8:[28,45,27,38],
 audi_rs2:[25,44,27,38],
 audi_rs6_c8:[25,44,27,38],
 bmw_e30:[23,43,32,40],
 bmw_e34:[24,44,31,40],
 bmw_m3_e46:[24,43,28,38],
 bmw_m5_f90:[23,43,26,39],
 bugatti_chiron:[27,43,24,35],
 chevrolet_corvette_c8:[31,46,23,36],
 chevrolet_impala_1967:[26,42,29,38],
 dodge_challenger:[26,43,28,40],
 ferrari_f40:[31,45,22,33],
 ferrari_laferrari:[30,47,21,31],
 ford_mustang_gt:[25,42,29,38],
 honda_civic_ek9:[24,46,28,41],
 honda_nsx_na1:[28,47,26,38],
 hyundai_solaris:[26,46,25,38],
 kia_rio:[25,45,28,38],
 koenigsegg_jesko:[34,49,22,32],
 lada_2107:[23,45,33,39],
 lada_granta:[28,47,26,37],
 lada_kalina:[30,51,27,36],
 lada_niva:[25,44,29,33],
 lada_vesta:[27,46,25,36],
 lamborghini_countach:[30,46,25,40],
 lamborghini_huracan:[32,46,23,36],
 lamborghini_miura:[30,44,25,36],
 mazda_mx5_na:[26,46,26,38],
 mazda_rx_7_fd:[27,46,26,37],
 mclaren_f1:[30,51,20,36],
 mclaren_p1:[32,50,21,32],
 mercedes_amg_g63:[25,46,30,33],
 mercedes_benz_300_sl:[25,42,25,34],
 mercedes_benz_w140:[25,45,29,39],
 mercedes_w124:[24,46,29,39],
 mitsubishi_lancer_evo_ix:[24,46,27,39],
 nissan_gt_r_r35:[26,44,26,37],
 nissan_skyline_r34:[23,43,29,38],
 pagani_zonda:[29,46,21,29],
 porsche_911_gt3_rs:[25,43,24,35],
 porsche_918:[28,43,21,32],
 porsche_carrera_gt:[29,46,22,34],
 renault_duster:[26,44,27,35],
 renault_logan:[26,46,27,38],
 skoda_octavia:[23,43,27,38],
 subaru_impreza_wrx:[23,44,27,37],
 tesla_cybertruck:[22,42,29,40],
 toyota_camry_xv70:[25,43,27,38],
 toyota_corolla:[24,44,26,38],
 toyota_land_cruiser_100:[24,46,30,38],
 toyota_mark_ii_jzx90:[25,44,30,40],
 toyota_supra_mk4:[27,43,26,36],
 uaz_bukhanka:[26,47,31,33],
 volkswagen_polo:[23,44,28,39],
 vw_golf:[24,44,27,37],
 vw_transporter_t1:[29,45,27,29],
};
export const hoodTop=(model:string)=>glass[model]?.[1]??45;
// Bias the paint towards existing coloured panels on saturated sprites.
// Neutral highlights, headlamps and tyres retain their original finish.
const pigment:Record<string,string>={};
for(const [row,models] of [
 ['2.5 -1 -1.5','audi_r8 bmw_e30 ferrari_f40 ferrari_laferrari honda_nsx_na1 lada_kalina lada_vesta mazda_mx5_na mazda_rx_7_fd mclaren_f1 mclaren_p1 toyota_supra_mk4 lamborghini_miura vw_transporter_t1'],
 ['-1.5 -1 2.5','audi_rs2 bmw_m3_e46 bugatti_chiron ford_mustang_gt hyundai_solaris skoda_octavia subaru_impreza_wrx vw_golf dodge_challenger'],
 ['0 2.5 -2.5','chevrolet_corvette_c8 lamborghini_huracan mitsubishi_lancer_evo_ix lada_2107 pagani_zonda']
])for(const model of models.split(' '))pigment[model]=row;
export function Finish({model,src,look}:{model:string;src:string;look:Style}){
 const uid='finish'+useId().replace(/:/g,'');
 if(!glass[model]||(!look.paint&&!look.glass))return null;
 const [y,b,w,z]=glass[model];
 const d=`M${60-w} ${y} Q60 ${y-2} ${60+w} ${y} L${60+z} ${b} Q60 ${b-1} ${60-z} ${b}Z`;
 const channel=(i:number)=>{
  const n=parseInt(paint[look.paint].slice(i,i+2),16)/255;
  return [0,.05,n*.48,n*.78,n,n+(1-n)*.13,n+(1-n)*.36,n+(1-n)*.72,1].join(' ');
 };
 return <g transform="scale(8.333333)" pointerEvents="none">
  <defs>
   <clipPath id={uid+'glass'}><path d={d}/></clipPath>
   {look.paint>0&&<filter id={uid} colorInterpolationFilters="sRGB">
    <feColorMatrix type="matrix" values="0.33 0.34 0.33 0 0  0.33 0.34 0.33 0 0  0.33 0.34 0.33 0 0  0 0 0 1 0"/>
    <feComponentTransfer result="coat">
     <feFuncR type="table" tableValues={channel(1)}/><feFuncG type="table" tableValues={channel(3)}/><feFuncB type="table" tableValues={channel(5)}/>
    </feComponentTransfer>
    {pigment[model]&&<>
     <feColorMatrix in="SourceGraphic" result="panels" values={`0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${pigment[model]} 0 0`}/>
     <feComposite in="coat" in2="panels" operator="in"/>
    </>}
   </filter>}
  </defs>
  {look.paint>0&&<image href={src} width="120" height="120" filter={`url(#${uid})`}/>}
  {look.paint>0&&<image href={src} width="120" height="120" clipPath={`url(#${uid}glass)`}/>}
  {look.glass>0&&<path d={d} fill="#01050c" opacity={tint[look.glass]}/>}
 </g>;
}
export function Wheel({index}:{index:number}){
 const n=[6,5,10,14][index];
 return <svg width="44" height="44" viewBox="-25 -25 50 50" aria-label={rims[index]} role="img">
  <circle r="24" fill="#090b10" stroke="#454953"/><circle r="18" fill="#151921" stroke="#afbac7" strokeWidth="2"/>
  <circle r="12" fill="#393e48"/><path d="M8 -8Q17 -3 11 6L8 5Z" fill="#ec4239"/>
  {Array.from({length:n},(_,i)=><path key={i} transform={`rotate(${360*i/n})`} fill={['#8e9cae','#e7ecf4','#7d99b4','#e2b573'][index]} d={['M-2 0L-3 -17H3L2 0Z','M-2 0L-4 -17H-1L0 -9L2 -17H4L2 0Z','M-2 0Q-4 -9 4 -17H7Q1 -9 1 0Z','M-1 0L-1 -17H1L1 0Z'][index]}/>)}
  <circle r="4" stroke="#afb5be" fill="#111723"/><circle r="1.5" fill="#fbd17a"/>
 </svg>;
}
const tabs=['Кузов','Стёкла','Диски','Неон','Спойлер','Обвес','Винил','Фары','Посадка'];
const fields=['paint','glass','rim','light','spoiler','kit','vinyl','lamps','stance'] as const;
export function Workshop({id,draft,change,close,initData,owned,sync}:{initData:string;owned:string[];sync:(b:Build)=>void;id?:string;draft:Style;change:(v:Style)=>void;close:(ok:boolean)=>void}){
 const [tab,setTab]=useState(0),[error,setError]=useState(''),[busy,setBusy]=useState(false),[confirm,setConfirm]=useState(false);
 const labels=[paintNames,['Без плёнки','Светлая','Средняя','Тёмная'],rims,NEON_TONES.map(t=>t.label),
  ['Без крыла','Спорт','Гран-при','Эво'],['Заводской','Карбон','Красный','Трек'],
  ['Без винила','Полосы','Шеврон','Гранж','Финиш','Искра','Орбита'],['Штатные','Лёд','Янтарь','Сирень','Мята','Роза'],['Штатная','Низкая','Спорт','Ультра']][tab];
 const field=fields[tab];
 const price=50000*fields.filter(k=>draft[k]&&!owned.includes(k+draft[k])).length;
 async function apply(){
  if(!id||busy)return;
  if(price&&!confirm){setConfirm(true);return;}
  setBusy(true);
  try{const b=await gameApi<Build>(initData,'drag_style',{carId:id,look:draft,price});sync(b);close(true);}
  catch(e){setError(e instanceof Error?e.message:'Не удалось сохранить');setConfirm(false);}
  finally{setBusy(false);}
 }
 return <div className="cp-workshop">
  <div className="tw-row tw-categories">{tabs.map((v,i)=><button type="button" key={v} aria-pressed={tab===i} disabled={busy} onClick={()=>{setTab(i);setConfirm(false);}}>{v}</button>)}</div>
  <div className={'tw-options tw-'+field}>{labels.map((v,i)=><button type="button" aria-label={v} key={v} data-bought={i>0&&owned.includes(field+i)} aria-pressed={(draft[field]??0)===i} disabled={busy} onClick={()=>{setConfirm(false);setError('');change({...draft,[field]:i});}}>
   {tab===2?<Wheel index={i}/>:tab>=4?<i data-opt={i}/>:<i style={{background:tab===1?`linear-gradient(125deg,#9abbda,#071421 ${100-25*i}%)`:tab===0?paint[i]:NEON_TONES[i].color}}/>}<span>{v}</span></button>)}</div>
  <small>{error||(confirm?'Для этой машины · '+fields.filter(k=>draft[k]&&!owned.includes(k+draft[k])).map(k=>tabs[fields.indexOf(k)]).join(', '):labels[draft[field]??0]+(owned.includes(field+draft[field])?' · Куплено':' · 50 000 ₽ за новый вариант'))}</small>
  <div className="tw-row"><button type="button" disabled={busy} onClick={()=>confirm?setConfirm(false):close(false)}>{confirm?'Отмена':'Назад'}</button><button type="button" disabled={busy} onClick={()=>{change(stock);setConfirm(false);}}>Сбросить</button>
   <button type="button" disabled={!id||busy} className="tw-apply" onClick={apply}>{busy?'…':price?(confirm?'Купить ':'')+price.toLocaleString('ru-RU')+' ₽':'Применить'}</button></div>
 </div>;
}

import {memo,useId} from 'react';
import type {Style} from './Workshop';

// Measurements on each 120-unit square sprite: lamp offset, lamp height,
// hood end, splitter half-width, splitter height, roof and tyre contact.
const geometry:Record<string,number[]>={
 audi_r8:[41,63,57,53,89,24,96],
 audi_rs2:[36,63,55,50,93,20,100],
 audi_rs6_c8:[39,61,55,52,92,21,98],
 bmw_e30:[35,65,55,50,90,20,100],
 bmw_e34:[37,66,57,50,92,20,100],
 bmw_m3_e46:[37,63,55,51,92,21,99],
 bmw_m5_f90:[38,60,53,51,92,20,99],
 bugatti_chiron:[40,57,55,54,90,24,96],
 chevrolet_corvette_c8:[41,55,66,53,87,27,93],
 chevrolet_impala_1967:[39,66,54,52,85,22,98],
 dodge_challenger:[39,59,51,51,89,22,98],
 ferrari_f40:[39,67,57,51,91,24,96],
 ferrari_laferrari:[44,60,62,53,89,26,94],
 ford_mustang_gt:[40,60,54,50,89,22,98],
 honda_civic_ek9:[39,64,61,52,93,21,99],
 honda_nsx_na1:[35,60,67,51,91,23,98],
 hyundai_solaris:[36,63,58,48,92,19,101],
 kia_rio:[36,63,58,47,92,19,100],
 koenigsegg_jesko:[43,59,64,52,89,26,94],
 lada_2107:[35,66,56,48,88,20,100],
 lada_granta:[36,64,58,46,91,19,100],
 lada_kalina:[35,68,61,44,92,19,101],
 lada_niva:[31,69,53,42,85,19,101],
 lada_vesta:[35,63,58,45,91,19,101],
 lamborghini_countach:[36,66,66,51,88,26,94],
 lamborghini_huracan:[36,61,65,50,88,27,92],
 lamborghini_miura:[41,60,57,53,86,26,94],
 mazda_mx5_na:[33,55,63,51,89,22,98],
 mazda_rx_7_fd:[39,69,60,49,90,23,97],
 mclaren_f1:[40,60,66,52,89,23,97],
 mclaren_p1:[42,60,65,52,90,26,94],
 mercedes_amg_g63:[31,64,55,45,88,19,101],
 mercedes_benz_300_sl:[41,64,59,52,88,22,98],
 mercedes_benz_w140:[39,64,55,53,90,19,100],
 mercedes_w124:[38,64,55,53,90,20,100],
 mitsubishi_lancer_evo_ix:[39,66,59,52,94,19,100],
 nissan_gt_r_r35:[41,58,60,51,92,21,99],
 nissan_skyline_r34:[37,62,55,52,94,20,100],
 pagani_zonda:[37,61,70,49,88,26,94],
 porsche_911_gt3_rs:[39,55,63,52,92,21,99],
 porsche_918:[40,59,65,52,88,24,96],
 porsche_carrera_gt:[38,59,66,52,88,25,95],
 renault_duster:[30,60,55,45,90,19,101],
 renault_logan:[34,64,59,48,92,19,101],
 skoda_octavia:[37,63,58,49,92,19,100],
 subaru_impreza_wrx:[38,65,59,51,94,20,100],
 tesla_cybertruck:[37,58,56,48,89,19,100],
 toyota_camry_xv70:[40,61,57,51,91,22,98],
 toyota_corolla:[39,62,57,51,91,20,100],
 toyota_land_cruiser_100:[36,61,55,46,88,19,101],
 toyota_mark_ii_jzx90:[39,64,60,52,93,21,99],
 toyota_supra_mk4:[33,62,60,51,90,23,97],
 uaz_bukhanka:[24,62,56,39,87,19,101],
 volkswagen_polo:[42,62,57,47,90,20,100],
 vw_golf:[36,63,57,51,92,20,100],
 vw_transporter_t1:[25,70,60,38,90,19,101],
};
export const unit=1000/120;
export function ride(model:string,stance:number){
 const m=geometry[model];
 return {drop:m?stance*unit*1.15:0,ground:m?m[6]*unit:1000};
}

export const Wing=memo(function Wing({model,variant}:{model:string;variant:number}){
 const m=geometry[model];
 if(!variant||!m)return null;
 const y=Math.max(20,m[5]+[0,5,1,-3][variant]);
 const width=Math.min(56,m[3]+[0,-4,1,4][variant]);
 const trim=['','#a8bbcf','#fc6c48','#6bdcff'][variant];
 return <g transform={`scale(${unit}) translate(60 ${y}) scale(${width/50} 1)`} strokeLinejoin="round">
  {[-1,1].map(side=><g key={side} transform={`scale(${side} 1)`}>
   <path d="M38 1L41 1L33 31H27Z" fill="#1e2530" stroke="#070d14"/>
   <path d="M39 4L33 24" stroke="#8594a9" strokeWidth=".65"/>
   {variant!==1&&<path d="M46 -1L51 -2V7L47 6Z" stroke="#050916" fill="#344151"/>}
  </g>)}
  <path d="M-49 0Q0 -1.5 49 0L47 4H-47Z" stroke="#060910" fill="#222c38"/>
  <path d="M-48 .5Q0 -1 48 .5" stroke={trim} strokeWidth="1.3"/>
  {variant===3&&<path d="M-47 5H47" stroke="#8ab3c5" strokeWidth="1.3"/>}
 </g>;
});

export const FrontParts=memo(function FrontParts({model,look,hood}:{model:string;look:Style;hood:number}){
 const uid='lamp'+useId().replace(/:/g,'');
 if(!geometry[model])return null;
 const [x,y,end,w,lip]=geometry[model];
 const {kit,lamps,vinyl}=look;
 const color=['','#7bdcff','#ffb23d','#c796ff','#52ffcf','#ff6597'][lamps];
 const bar=model==='tesla_cybertruck';
 const round=['lada_niva','bmw_e30','bmw_e34','lamborghini_miura','uaz_bukhanka','vw_transporter_t1','mercedes_amg_g63','mazda_mx5_na','mercedes_benz_300_sl','porsche_911_gt3_rs'].includes(model);
 return <g transform={`scale(${unit}) translate(60 0)`} pointerEvents="none">
  {vinyl>0&&<g transform={`translate(0 ${hood+1}) scale(1 ${Math.max(4,end-hood-1)/12})`} opacity=".9">
   {vinyl===1&&<path fill="#f4f6ff" d="M-7 0H-1V12H-9ZM1 0H7L9 12H1Z"/>}
   {vinyl===2&&<><path fill="#101521" d="M-18 0H18L9 12H-9Z"/><path stroke="#ffb333" strokeWidth="1.6" d="M-14 1L0 10L14 1M-7 0L0 4L7 0" fill="none"/></>}
   {vinyl===4&&<g transform="translate(-6 0) skewX(-10)">
     <rect width="12" height="12" fill="#fff"/>
     {Array.from({length:8},(_,i)=><rect key={i} x={3*(2*(i%2)+Math.floor(i/2)%2)} y={3*Math.floor(i/2)} width="3" height="3" fill="#11151e"/>)}
   </g>}
   {vinyl===5&&<path d="M1 0H10L2 5H8L-8 12L-2 7H-10Z" fill="#ffdf44" stroke="#191924" strokeWidth=".8"/>}
   {vinyl===6&&<g stroke="#73ffe8" fill="#151336"><ellipse rx="9" ry="5.5" cy="6"/><path d="M-17 11L17 1" strokeWidth="1.6"/><circle cx="12" cy="2.5" r="1.8" fill="white"/></g>}
   {vinyl===3&&<><path fill="#101723" d="M6 0H19L24 12H8Z"/><path fill="#ff474f" d="M7 0H13L16 12H9Z"/><path stroke="#fff" strokeWidth="2" d="M16 0L20 12"/></>}
  </g>}
  {kit>0&&<g transform={`translate(0 ${lip-1}) scale(${w/50} 1)`} strokeLinejoin="round">
   <path d="M-51 -2L-32 0H32L51 -2L52 2L30 4H-30L-52 2Z" fill="#10141c" stroke="#030611" strokeWidth=".8"/>
   <path d="M-51 1L-29 3H29L51 1" fill="none" stroke={['','#8b9bab','#fe4848','#63e4ed'][kit]} strokeWidth="1.2"/>
   {kit!==1&&[-1,1].map(s=><g key={s} transform={`scale(${s} 1)`}>
    <path d="M31 0L47 -4L50 -11L53 0Z" fill="#222c39" stroke="#090e18"/>
    <path d="M36 -1L48 -4L50 -9" stroke="#8293a9" strokeWidth=".8" fill="none"/>
    {kit===3&&<path d="M48 -6L53 -12L52 -6L46 -4ZM20 3L23 -4H25L23 3Z" fill="#485565" stroke="#0a111b"/>}
   </g>)}
  </g>}
  {lamps>0&&<>
   <defs><radialGradient id={uid}><stop stopColor="white"/><stop offset=".24" stopColor={color}/><stop offset="1" stopColor={color} stopOpacity="0"/></radialGradient></defs>
   {[-1,1].map(side=><g key={side} transform={`translate(${side*x} ${y}) scale(${side} 1)`}>
    <ellipse rx="15" ry="8" fill={`url(#${uid})`} opacity=".78"/>
    {round?<circle r="4.25" fill="none" stroke={color} strokeWidth="1.5"/>:<path d={bar?'M-37 0H6':'M-7 1L4 0L7 -2'} stroke={color} strokeWidth="2" fill="none"/>}
    <ellipse rx="12" ry=".5" fill={`url(#${uid})`}/>
    <circle r="1.7" fill="#fff"/>
   </g>)}
  </>}
 </g>;
});

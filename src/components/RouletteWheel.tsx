import {forwardRef,useEffect,useImperativeHandle,useRef} from 'react';

export const wheel=[0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26];
export type WheelHandle={start:()=>void;land:(n:number)=>Promise<void>;cancel:()=>void};
const pitch=360/wheel.length;
const reduced=()=>document.documentElement.classList.contains('n0merok-reduce-motion')||matchMedia('(prefers-reduced-motion: reduce)').matches;
const smooth=(x:number)=>x<=0?0:x>=1?1:x*x*(3-2*x);
// Reach an exact pocket with continuous speed at the transition from free rotation.
function brake(x:number,travel:number,speed:number){
 return travel*(1-Math.pow(1-x,speed/travel));
}
const rim=(id:string)=>'url(#rw-'+id+')';
export const RouletteWheel=forwardRef<WheelHandle>(function RouletteWheel(_,ref){
 const rotor=useRef<SVGGElement>(null),ball=useRef<SVGGElement>(null);
 const angle=useRef(0),frame=useRef(0),started=useRef(0);
 const resolve=useRef<(()=>void)|null>(null);
 function paint(disc:number,orb:number,r:number){
  rotor.current?.setAttribute('transform','rotate('+disc+')');
  ball.current?.setAttribute('transform','rotate('+orb+') translate(0 '+(-r)+') rotate('+(-orb)+')');
 }
 function cancel(){
  cancelAnimationFrame(frame.current);
  resolve.current?.();resolve.current=null;
  paint(angle.current,0,166);
 }
 useEffect(()=>()=>{cancelAnimationFrame(frame.current);resolve.current?.();},[]);
 useImperativeHandle(ref,()=>({
  cancel,
  start(){
   cancel();started.current=performance.now();
   if(reduced())return;
   function free(now:number){
    const t=Math.max(0,now-started.current)/1000;
    paint(angle.current+185*t,-825*t,166);
    frame.current=requestAnimationFrame(free);
   }
   frame.current=requestAnimationFrame(free);
  },
  land(n){
   cancelAnimationFrame(frame.current);
   const now=performance.now(),elapsed=(now-started.current)/1000;
   const from=angle.current+185*elapsed,orb=-825*elapsed,sector=wheel.indexOf(n)*pitch;
   const end=Math.round((from+410+sector)/360)*360-sector;
   const relative=orb-from;
   const travel=relative-sector+360*Math.round((1460-relative+sector)/360);
   const duration=3.65;
   return new Promise<void>(done=>{
    resolve.current=done;
    function settle(time:number){
     const t=Math.max(0,(time-now)/1000/duration);
     if(t>=1||reduced()){
      angle.current=-sector;paint(-sector,0,104);resolve.current=null;done();return;
     }
     const disc=from+brake(t,end-from,185*duration);
     const u=Math.min(1,t/.91);
     const bounce=Math.max(0,(t-.72)/.28);
     const hop=Math.abs(Math.sin(bounce*Math.PI*3))*(1-bounce);
     const r=166-62*smooth((t-.51)/.25)+16*hop;
     const rel=relative-brake(u,travel,1010*duration*.91)+4*hop*Math.sin(bounce*14);
     paint(disc,disc+rel,r);
     frame.current=requestAnimationFrame(settle);
    }
    settle(now);
   });
  }
 }),[]);
 return <svg className="cs-wheel" viewBox="-195 -195 390 390" aria-hidden="true">
  <defs>
   <linearGradient id="rw-gold" x2="1" y2="1">{['#8f5422','#ffe8a8','#b87a2e','#fff2be','#a36124'].map((c,i)=><stop key={i} offset={i/4} stopColor={c}/>)}</linearGradient>
   <radialGradient id="rw-track">{['#160e0c','#603329','#955238','#49221b','#240f10','#70351c','#2c1714'].map((c,i)=><stop key={i} offset={[0,.73,.77,.84,.9,.94,1][i]} stopColor={c}/>)}</radialGradient>
   <radialGradient id="rw-hub"><stop stopColor="#241817"/><stop offset=".74" stopColor="#834228"/><stop offset="1" stopColor="#311612"/></radialGradient>
   <radialGradient id="rw-ivory" cx=".32" cy=".26" r=".78"><stop stopColor="white"/><stop offset=".55" stopColor="#fffbe8"/><stop offset=".84" stopColor="#d6cbb1"/><stop offset="1" stopColor="#91806d"/></radialGradient>
  </defs>
  <circle r="191" fill={rim('track')} stroke={rim('gold')} strokeWidth="6"/>
  <circle r="178" fill="none" stroke={rim('gold')} strokeWidth="3"/>
  {Array.from({length:12},(_,i)=><path key={i} transform={'rotate('+i*30+')'} d="M0 -161l7 5-7 4-7-4Z" fill={rim('gold')}/>)}
  <g ref={rotor} className="rw-rotor">
   <circle r="146" fill="#15151a" stroke={rim('gold')} strokeWidth="4"/>
   {wheel.map((v,i)=><g key={v} transform={'rotate('+i*pitch+')'}>
    <path d="M-12.2 -144H12.2L9.7 -115H-9.7Z" fill={!i?'#078552':i%2?'#c22832':'#11151b'}/>
    <path d="M-9.7 -115H9.7L7.9 -93H-7.9Z" fill={!i?'#075438':i%2?'#75171b':'#06090c'}/>
    <path d="M-12.2 -144L-7.9 -93" stroke="#e2bf7c" strokeWidth="1.3"/>
    <text y="-124" textAnchor="middle" fill="#fff" fontWeight="700" fontSize="15">{v}</text>
   </g>)}
   <circle r="115" fill="none" stroke="#dfbc75" strokeWidth="1.5"/>
   <circle r="91" fill={rim('hub')} stroke={rim('gold')} strokeWidth="5"/>
   <circle r="80" fill="none" stroke="#cf9861" strokeWidth="1.5"/>
   <circle r="61" fill="#281819" stroke="#b2763b" strokeWidth="2"/>
   {[0,90,180,270].map(a=><g key={a} transform={'rotate('+a+')'}><path d="M-7 0L-4 -46H4L7 0Z" fill={rim('gold')}/><circle cy="-47" r="8" fill={rim('gold')}/></g>)}
   <circle r="23" fill={rim('gold')}/><circle r="15" fill="#57341a"/><circle r="11" fill={rim('gold')}/>
  </g>
  <g ref={ball} className="rw-ball" transform="translate(0 -166)">
   <ellipse cx="2" cy="3" rx="9" ry="8" fill="#0009"/>
   <circle r="8" fill={rim('ivory')} stroke="#fff9dc" strokeWidth=".7"/>
   <circle cx="-2" cy="-3" r="2.3" fill="white"/>
  </g>
 </svg>;
});

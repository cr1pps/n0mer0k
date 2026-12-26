import {memo} from 'react';

// A rear-facing tracking camera keeps the leading car fixed. Road markings
// and lights recede towards the horizon at the speed of the leader.
const Skyline=memo(function Skyline(){
 return <>
  <defs>
   <linearGradient id="ns-sky" x2="0" y2="1">
    <stop stopColor="#090f2a"/><stop offset=".55" stopColor="#423181"/><stop offset="1" stopColor="#ff7191"/>
   </linearGradient>
   <linearGradient id="ns-asphalt" x2="0" y2="1">
    <stop stopColor="#726193"/><stop offset=".21" stopColor="#242943"/><stop offset="1" stopColor="#090e1d"/>
   </linearGradient>
   <pattern id="ns-windows" width="17" height="15" patternUnits="userSpaceOnUse">
    <path stroke="#86baff" strokeWidth="1.4" d="M1 2h3m2 0h2M5 6h3m2 0h5M0 10h2m8 0h2"/>
    <path stroke="#ffa780" d="M10 2h4M3 10h3M7 14h4"/>
   </pattern>
   <radialGradient id="ns-glint"><stop stopColor="#d3eaff"/><stop offset="1" stopColor="#5cadff" stopOpacity="0"/></radialGradient>
  </defs>
  <path fill="url(#ns-sky)" d="M0 0H360V78H0Z"/>
  <circle cx="265" cy="25" r="30" fill="url(#ns-glint)" opacity=".45"/>
  <circle cx="265" cy="25" r="11" fill="#ffdfcd"/>
  {Array.from({length:44},(_,i)=><circle key={i} fill="#fff" opacity=".65" cx={(i*79)%360} cy={(i*i*3)%47} r={i%3===0?.7:.35}/>)}
  {[0,1].map(layer=><g key={layer}>
   {Array.from({length:22},(_,i)=>{
    const x=i*17-layer*7;
    const y=12+layer*13+(i*37+i*i*7+layer*19)%29+Math.round(19*Math.sin(i*.15));
    return <g key={i} transform={`translate(${x} ${y})`}>
     <rect width="18" height={78-y} fill={layer?'#10142e':'#302657'}/>
     <rect x="1" y="1" width="14" height={77-y} opacity={layer?.7:.36} fill="url(#ns-windows)"/>
     {i%3===1&&<path stroke={i%2?'#fc6299':'#70eaff'} fill="none" d="M1 17V0H15M8 0V-7"/>}
    </g>;
   })}
  </g>)}
  <path d="M0 78H360V160H0Z" fill="url(#ns-asphalt)"/>
  <path fill="#0d1227" d="M0 63L180 78L0 115ZM360 63L180 78L360 115Z"/>
  {[-1,1].map(side=><g key={side} transform={`translate(180 78) scale(${side} 1)`}>
   <path stroke={side===1?'#49cfff':'#fb6792'} strokeWidth="2" d="M0 0L180 -11M0 0L180 28"/>
   <path fill={side===1?'#319eff':'#f64577'} opacity=".26" d="M0 0L180 37V75Z"/>
   <path fill="#c7d4ff" d="M0 0L180 42V46Z"/>
  </g>)}
 </>;
});

export function NightStrip({metres,speed}:{metres:number;speed:number}){
 const intensity=Math.min(1,speed/49);
 return <svg className="dr402-night" aria-hidden="true" viewBox="0 0 360 160" preserveAspectRatio="none">
  <Skyline/>
  {Array.from({length:8},(_,i)=>{
   const z=1/(1+((metres/10+i)%8)*1.3);
   return <g key={i} transform={`translate(180 78) scale(${z})`}>
    <path fill="#d2dcff" d="M-3 62H3L5 96H-5Z"/>
    {[-1,1].map(side=><g key={side} transform={`scale(${side} 1)`}>
     <path d="M315 52V-136H250" stroke="#0a1025" strokeWidth="6" fill="none"/>
     <path d="M305 -134H250" stroke="#d6f8ff" strokeWidth="5"/>
     <ellipse cx="275" cy="-132" rx="75" ry="27" fill="url(#ns-glint)"/>
     <path d="M315 -14L285 -10" stroke={side===1?'#6df6ff':'#ff96a8'} strokeWidth="5"/>
    </g>)}
   </g>;
  })}
  <g opacity={intensity*.65} transform="translate(180 78)">
   {Array.from({length:16},(_,i)=>{
    const sign=i%2?1:-1;
    const x=sign*(115+((i*23-metres*3)%100+100)%100);
    const slope=(i*17%61-28)/100;
    return <path key={i} stroke={sign===1?'#8cf4ff':'#ffadca'} d={`M${x} ${Math.abs(x)*slope}l${sign*intensity*46} ${intensity*46*slope}`}/>;
   })}
  </g>
 </svg>;
}

const Scale=memo(function Scale(){
 return <div className="dr402-scale">{Array.from({length:9},(_,n)=><span key={n}>{n}</span>)}</div>;
});
export function Tachometer({ratio,zone}:{ratio:number;zone:boolean}){
 return <div className="dr402-tach" data-zone={zone}>
  <Scale/>
  <div className="dr402-revs">
   <div className="dr402-fill" style={{width:ratio*100+'%'}}/>
   <i style={{left:ratio*100+'%'}}/>
  </div>
 </div>;
}

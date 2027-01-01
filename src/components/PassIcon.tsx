import { useId } from 'react';
const tones = {
  silver:['#f8ffff','#9dcafb','#4869ae'], gold:['#fff4af','#ffbf36','#a74616'],
  final:['#f9dbff','#bd78ff','#5830da'], ticket:['#caffff','#38e3ee','#2466c8'],
  coins:['#fff8be','#ffc84a','#aa5614'],
  premium:['#fffac4','#ffca55','#d35522']
};
export type PassArt=keyof typeof tones;
export function PassIcon({art}:{art:PassArt}){
 const id=useId(),[hi,mid,lo]=tones[art];
 return <svg aria-hidden="true" viewBox="0 0 48 48" width="42" height="42" style={{display:'block',filter:'drop-shadow(0 3px 4px #0006)'}}>
  <defs><linearGradient id={id} x2=".3" y2="1"><stop stopColor={hi}/><stop offset=".48" stopColor={mid}/><stop offset="1" stopColor={lo}/></linearGradient></defs>
  <g fill={'url(#'+id+')'} strokeLinejoin="round" strokeWidth="1.4" stroke={hi}>
  {art==='coins'?<>
   <circle cx="24" cy="25" r="19" stroke={lo} strokeWidth="3"/>
   <circle cx="24" cy="24" r="15" fill={mid} stroke={hi}/>
   <path d="M20 35V14h7a6 6 0 0 1 0 12H16m0 4h12" stroke={lo} strokeWidth="3" fill="none" strokeLinecap="round"/>
  </>:art==='ticket'?<g transform="rotate(-20 24 24)">
   <rect x="6" y="10" width="35" height="23" rx="4" fill={lo} stroke={mid}/>
   <path d="M5 15h38v8a4 4 0 0 0 0 8v7H5v-7a4 4 0 0 0 0-8Z"/>
   <path d="M32 16v21" strokeDasharray="3 2" stroke={lo}/>
   <path fill="#14365c" stroke="none" d="m20 18 2.5 5 6 .9-4.3 4.1 1 6-5.2-2.9-5.2 2.9 1-6-4.3-4.1 6-.9Z"/>
  </g>:art==='premium'?<>
   <circle cx="24" cy="25" r="18" stroke={lo} strokeWidth="3"/>
   <circle cx="24" cy="24" r="15" fill={lo}/>
   <path d="m12 18 7 5 5-10 5 10 7-5-3 13H15Z"/><path d="M16 34h16"/>
  </>:<>
   <path d="M5 19 11 9h26l6 10v18l-4 4H9l-4-4Z" fill={lo} stroke={mid}/>
   <path d="m4 18 7-10h26l7 10v6H4Z"/>
   <path d="M5 25h38v12l-4 3H9l-4-3Z" stroke={lo}/>
   <path d="M13 12v28m22-28v28M4 24h40" stroke="#191637" strokeWidth="3.5"/>
   <path d="M5 18h38M6 36h36" stroke={hi} opacity=".7"/>
   <path d="m24 16 9 9-9 10-9-10Z" fill="#171b38"/><path d="m24 21 4 4-4 5-4-5Z"/>
  </>}
  </g><path d="m39 3 1 5 5 1-5 1-1 5-1-5-5-1 5-1Z" fill="#fff"/>
 </svg>
}

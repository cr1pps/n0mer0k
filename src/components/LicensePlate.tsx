import {useLayoutEffect, useRef} from 'react';
import './LicensePlate.css';

export type PlateDisplay = {body:string;region:string|null};
export type PlateReveal = {symbols:readonly string[];visibleCount:number};

export function getPlateDisplay(plateValue:string,kind='civilian'):PlateDisplay {
  const trimmed=plateValue.trim();
  if(kind==='scooter'||kind==='courier'||/^[🛴🎒]/u.test(trimmed))return {body:trimmed,region:null};
  const parts=trimmed.split(/\s+/);
  const last=parts[parts.length-1];
  if(parts.length>1&&/^\d{2,3}$/.test(last))return {body:parts.slice(0,-1).join(' '),region:last};
  // Compatibility with old marketplace records that omit the space.
  if(kind==='civilian'){
    const match=/^([АВЕКМНОРСТУХABEKMHOPCTYX]\d{3}[АВЕКМНОРСТУХABEKMHOPCTYX]{2})(\d{2,3})$/iu.exec(trimmed);
    if(match)return {body:match[1],region:match[2]};
  }
  return {body:trimmed,region:null};
}

// Keep textLength tied to the final lettering. Only the active reel is
// painted separately, so a wide random letter cannot rescale locked glyphs.
function ReelText({body,reveal,center,width,size}:{
  body:string;reveal:PlateReveal;center:number;width:number;size:number
}){
  const line=useRef<SVGTextElement>(null);
  const reel=useRef<SVGTextElement>(null);
  const letters=Array.from(body);
  const index=reveal.visibleCount-1;
  const symbol=reveal.symbols[index];
  const spinning=!!symbol && /[А-ЯЁ0-9]/.test(symbol);
  const locked=Math.max(0,spinning?index:index+1);
  // SVG character indices use UTF-16 offsets, including emoji prefixes.
  const offset=letters.slice(0,locked).join('').length;
  useLayoutEffect(()=>{
    const text=line.current, active=reel.current;
    if(!text||!active||offset>=text.getNumberOfChars())return;
    const box=text.getExtentOfChar(offset);
    if(box.width<=0)return;
    active.setAttribute('x',String(box.x+box.width/2));
    active.setAttribute('textLength',String(box.width));
    active.setAttribute('visibility','visible');
  },[body,offset,spinning,center,width,size]);
  return <>
    <text ref={line} className="n0-license-glyph" x={center} y="81" fontSize={size} textAnchor="middle" textLength={width} lengthAdjust="spacingAndGlyphs" fill="#111" xmlSpace="preserve">
      {body.slice(0,offset)}<tspan opacity="0">{body.slice(offset)}</tspan>
    </text>
    {spinning&&<text key={index} ref={reel} visibility="hidden" className="n0-license-glyph reel-active" y="81" fontSize={size} textAnchor="middle" lengthAdjust="spacingAndGlyphs" fill="#111">{symbol}</text>}
  </>;
}

// Keep the existing 460x111 vehicle overlay coordinate system. All callers
// scale this single face uniformly, including the mounted plate <g>.
export function LicensePlateFace({display,reveal}:{display:PlateDisplay;reveal?:PlateReveal}){
  const {body,region}=display;
  const w=region?352:460;
  const count=Array.from(body).length;
  const width=Math.min(w-32,Math.max(58,count*49));
  const size=count>8?72:83;
  const showRegion=!reveal||reveal.symbols.length>0;
  return <g className="n0-license-face">
    <rect x="3" y="3" width="454" height="105" rx="8" fill="#fafafa" stroke={reveal?"none":"#181818"} strokeWidth="4"/>
    {!reveal&&<rect x="8" y="8" width="444" height="95" rx="4" fill="none" stroke="#222" strokeWidth="1.5"/>}
    {reveal ? <ReelText body={body} reveal={reveal} center={w/2} width={width} size={size}/> :
      <text className="n0-license-glyph" x={w/2} y="81" fontSize={size} textAnchor="middle" textLength={width} lengthAdjust="spacingAndGlyphs" fill="#111" xmlSpace="preserve">{body}</text>}
    {region&&<g>
      <path d="M352 8V103" stroke="#181818" strokeWidth="3"/>
      {showRegion&&<>
        <text className="n0-license-glyph" x="405" y="64" textAnchor="middle" fontSize={region.length===3?59:64} textLength={region.length===3?82:65} lengthAdjust="spacingAndGlyphs" fill="#111">{region}</text>
        <text className="n0-license-glyph" x="376" y="87" textAnchor="middle" fontSize="21" textLength="32" lengthAdjust="spacingAndGlyphs" fill="#111">RUS</text>
        <rect x="399" y="71" width="34" height="18" rx="2.5" fill="#fff" stroke="#171717" strokeWidth="1.4"/>
        <path d="M400 77H432V83H400Z" fill="#0039a6"/>
        <path d="M400 83H432V85.5Q432 88 429.5 88H402.5Q400 88 400 85.5Z" fill="#d52b1e"/>
      </>}
    </g>}
  </g>;
}
export function LicensePlate({plate,kind='civilian',display,reveal,className=''}:{plate:string;kind?:string;display?:PlateDisplay;reveal?:PlateReveal;className?:string}){
  return <svg className={'n0-license-plate '+className} viewBox="0 0 460 111" role="img" aria-label={reveal?'Генерация номерного знака':plate} preserveAspectRatio="xMidYMid meet" width="460" height="111">
    <LicensePlateFace display={display??getPlateDisplay(plate,kind)} reveal={reveal}/>
  </svg>;
}

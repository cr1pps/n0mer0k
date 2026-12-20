export function getPlateDisplay(plateValue: string, kind: string = 'civilian'): { body: string; region: string | null } {
  const trimmed = plateValue.trim();
  if (kind === 'scooter' || kind === 'courier') return { body: trimmed, region: null };
  const parts = trimmed.split(/\s+/);
  const last = parts[parts.length - 1];
  if (/^\d{2,3}$/.test(last) && parts.length > 1) {
    return { body: parts.slice(0, -1).join(' '), region: last };
  }
  return { body: trimmed, region: null };
}

export function GaragePlate({plate,kind='civilian'}:{plate:string;kind?:string}){
 const {body,region}=getPlateDisplay(plate,kind);
 return <div className="main-plate garage-main-plate" aria-label={plate}>
  <div className="main-plate-letters"><span className="plate-full-text">{body}</span></div>
  {region&&<div className="main-plate-region"><b>{region}</b><span className="main-plate-flag"><i/><i/><i/></span><small>RUS</small></div>}
 </div>;
}

/** A proportional, isolated plate face for narrow selection cards.
 *  No main-plate classes: those include legacy fixed-size rules. */
export function CompactPlateFace({plate,kind='civilian'}:{plate:string;kind?:string}){
 const {body,region}=getPlateDisplay(plate,kind);
 const w=region?352:460;
 const count=Array.from(body).length;
 return <g>
  <rect x="3" y="3" width="454" height="105" rx="8" fill="#fafafa" stroke="#181818" strokeWidth="4"/>
  <rect x="8" y="8" width="444" height="95" rx="4" fill="none" stroke="#222" strokeWidth="1.5"/>
  <text className="iu-compact-glyph" x={w/2} y="81" fontSize={count>8?72:83} textAnchor="middle" textLength={Math.min(w-32,Math.max(58,count*49))} lengthAdjust="spacingAndGlyphs" fill="#111">{body}</text>
  {region&&<g>
   <path d="M352 8V103" stroke="#181818" strokeWidth="3"/>
   <text className="iu-compact-glyph" x="405" y="68" textAnchor="middle" fontSize={region.length===3?59:64} textLength={region.length===3?82:65} lengthAdjust="spacingAndGlyphs" fill="#111">{region}</text>
   <text className="iu-compact-glyph" x="376" y="92" textAnchor="middle" fontSize="21" textLength="32" lengthAdjust="spacingAndGlyphs" fill="#111">RUS</text>
   <rect x="399" y="76" width="34" height="18" rx="1" fill="#fff" stroke="#171717" strokeWidth="1.4"/>
   <path d="M400 82H432V88H400Z" fill="#0039a6"/>
   <path d="M400 88H432V93H400Z" fill="#d52b1e"/>
  </g>}
 </g>;
}

export function CompactGaragePlate({plate,kind='civilian'}:{plate:string;kind?:string}){return <svg className="iu-compact-plate" viewBox="0 0 460 111" role="img" aria-label={plate} preserveAspectRatio="xMidYMid meet" width="460" height="111"><CompactPlateFace plate={plate} kind={kind}/></svg>;}

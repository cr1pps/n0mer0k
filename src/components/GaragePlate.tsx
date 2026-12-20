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

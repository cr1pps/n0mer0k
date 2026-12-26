import {FrontParts,Wing,ride} from './BodyParts';
import {Finish,glow,hoodTop,type Style} from './Workshop';
import { useId,useState } from 'react';
import { carImageAnchor, carImageUrl } from '../lib/carImages';
import { carMountGeometry } from '../lib/carMountGeometry';
import { CompactPlateFace } from './GaragePlate';
import './CarPlate.css';

// A failed asset must not hide a different model when a card is reused.
export function CarThumbnail({id,name,eager=false,width=512,height=512,market=false}:{id:string;name:string;eager?:boolean;width?:number;height?:number;market?:boolean}){
 const src=carImageUrl(id);
 const [failedSource,setFailedSource]=useState<string|null>(null);
 if(failedSource===src)return <span className={market?'mk-car-fallback':'cc-fallback'} role={name?'img':undefined} aria-label={name||undefined} aria-hidden={!name||undefined} style={market?{display:'grid',placeItems:'center',width:'100%',maxWidth:width,height,fontSize:25}:undefined}>🚘</span>;
 return <img key={src} src={src} alt={name} width={width} height={height} loading={eager?'eager':'lazy'} decoding="async" onError={()=>setFailedSource(src)}/>;
}

// Preserve the existing model-specific crop and bumper coordinates. A plate
// change only updates the SVG overlay, never the canvas or image transform.
export function CarVisual({id,name,plate,kind,previewFilter,look}:{id:string;name:string;plate?:string|null;kind?:string|null;previewFilter?:string;look?:Style}){
 const src=carImageUrl(id);
 const [failedSource,setFailedSource]=useState<string|null>(null);
 const clip='ground'+useId().replace(/:/g,'');
 const {drop,ground}=ride(id,look?.stance??0);
 const {cropY,transform}=carMountGeometry(carImageAnchor(id));
 return <div className="cp-vehicle-art" style={look&&glow(look)?{background:`radial-gradient(ellipse 51% 17% at 50% 84%, ${glow(look)}, transparent)`}:undefined}>
  {failedSource===src?<span className="cp-vehicle-fallback" role="img" aria-label={name}>🚘</span>:<svg className="cp-vehicle-svg" viewBox={`0 ${cropY} 1000 700`} width="1000" height="700" preserveAspectRatio="xMidYMid meet" role="img" aria-label={plate&&transform?name+', номер '+plate:name}>
   {!!drop&&<defs><clipPath id={clip}><rect width="1000" height={ground-drop}/></clipPath></defs>}
   <g transform={drop?`translate(0 ${drop})`:undefined}><g clipPath={drop?`url(#${clip})`:undefined}>
   {!!look?.spoiler&&<Wing model={id} variant={look.spoiler}/>}
   <image key={src} className="cp-vehicle-image" style={previewFilter?{filter:previewFilter}:undefined} href={src} x="0" y="0" width="1000" height="1000" preserveAspectRatio="xMidYMid meet" onError={()=>setFailedSource(src)}/>
   {look&&<Finish model={id} src={src} look={look}/>}</g>
   {look&&!!(look.vinyl||look.kit||look.lamps)&&<FrontParts model={id} look={look} hood={hoodTop(id)}/>}
   {plate&&transform&&<g className="cp-vehicle-mounted" transform={transform}><CompactPlateFace plate={plate} kind={kind??undefined}/></g>}
   </g>
  </svg>}
 </div>;
}

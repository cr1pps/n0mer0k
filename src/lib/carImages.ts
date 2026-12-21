/// <reference types="vite/client" />
import {carPlateAnchors} from './carPlateAnchors';
import {validCarMount, type CarMountAnchor} from './carMountGeometry';

// Front-facing artwork is optional and is picked up at build time.
// The original assets and bumper geometry remain the fallback.
const frontImages=import.meta.glob<string>('../assets/cars-front/*.png',{eager:true,query:'?url',import:'default'});
type Anchor=CarMountAnchor;
const frontAnchors:Record<string,Anchor>={
  "lada_granta": [
    50,
    51.169,
    63.146,
    29.055,
    0
  ],
  "lada_vesta": [
    50,
    50.146,
    62.708,
    30.266,
    0
  ],
  "hyundai_solaris": [
    50,
    49.318,
    63.292,
    30.266,
    0
  ],
  "kia_rio": [
    50,
    50.341,
    63.292,
    30.266,
    0
  ],
  "volkswagen_polo": [
    50,
    50.292,
    63.584,
    30.266,
    0
  ],
  "toyota_camry_xv70": [
    50,
    49.759,
    65.079,
    29.757,
    0
  ],
  "mercedes_amg_g63": [
    50,
    50.896,
    64.594,
    26.525,
    0
  ],
  "bmw_m5_f90": [
    50,
    50.168,
    63.065,
    31.183,
    0
  ]
};
function frontImage(id:string):string|undefined{
 return Object.prototype.hasOwnProperty.call(frontAnchors,id)?frontImages['../assets/cars-front/'+id+'.png']:undefined;
}
export function carImageUrl(id:string):string{
 return frontImage(id)??import.meta.env.BASE_URL+'assets/cars/'+encodeURIComponent(id)+'.png';
}
export function carImageAnchor(id:string):Anchor|undefined{
 const catalogue=frontImage(id)?frontAnchors:carPlateAnchors;
 const anchor=Object.prototype.hasOwnProperty.call(catalogue,id)?catalogue[id]:undefined;
 return validCarMount(anchor)?anchor:undefined;
}

/// <reference types="vite/client" />
import {carPlateAnchors} from './carPlateAnchors';
import {validCarMount, type CarMountAnchor} from './carMountGeometry';

// Front view assets share a centered 512px canvas. Holder positions are
// measured per model; fall back to the matching legacy geometry if absent.
const frontImages=import.meta.glob<string>('../assets/cars-front-v2/*.webp',{eager:true,query:'?url',import:'default'});
const frontAnchors:Record<string,CarMountAnchor>={
  onyx_gt: [50, 50, 68.25, 28, 0],
  aurora_21: [50, 50, 66.1, 24.5, 0],
  lada_niva: [50, 50.184, 68.508, 19.89, 0],
  uaz_bukhanka: [50, 49.823, 68.816, 16.784, 0],
  vw_transporter_t1: [50, 50.089, 74.018, 17.857, 0],
  bmw_e30: [50, 50.293, 68.652, 23.828, 0],
  ford_mustang_gt: [50, 50.195, 66.406, 20.508, 0],
  toyota_supra_mk4: [50, 51.074, 67.48, 20.313, 0],
  tesla_cybertruck: [50, 50.481, 69.135, 18.846, 0],
  chevrolet_impala_1967: [50, 50.195, 68.359, 17.773, 0],
  toyota_corolla: [50, 50.388, 67.087, 20.971, 0],
  vw_golf: [50, 50.488, 68.359, 21.875, 0],
  lada_granta: [50, 50.183, 69.45, 21.284, 0],
  mercedes_w124: [50, 50.098, 68.457, 23.438, 0],
  mazda_mx5_na: [50, 50.098, 68.066, 21.094, 0],
  audi_rs2: [50, 50.192, 66.092, 21.264, 0],
  nissan_skyline_r34: [50, 50.293, 65.625, 19.531, 0],
  porsche_911_gt3_rs: [50, 50.391, 66.504, 19.336, 0],
  honda_nsx_na1: [50, 50.293, 71.973, 20.313, 0],
  ferrari_f40: [50, 50.098, 72.363, 19.922, 0],
  mclaren_f1: [50, 50, 71.582, 21.289, 0],
  porsche_918: [50, 50.098, 71.777, 20.703, 0],
  lada_vesta: [50, 50.182, 66.758, 21.858, 0],
  kia_rio: [50, 49.908, 65.596, 23.303, 0],
  hyundai_solaris: [50, 50.182, 65.693, 22.81, 0],
  renault_logan: [50, 50.182, 67.395, 22.951, 0],
  lada_2107: [50, 50, 70.64, 23.837, 0],
  lada_kalina: [50, 49.825, 69.737, 21.228, 0],
  volkswagen_polo: [50, 49.713, 66.379, 22.222, 0],
  skoda_octavia: [50, 49.81, 66.381, 23.238, 0],
  renault_duster: [50, 50.182, 64.091, 20.909, 0],
  toyota_camry_xv70: [50, 49.805, 65.234, 20.898, 0],
  bmw_e34: [50, 50.098, 67.773, 24.609, 0],
  mercedes_benz_w140: [50, 49.807, 68.147, 24.903, 0],
  toyota_mark_ii_jzx90: [50, 50.195, 70.313, 18.945, 0],
  honda_civic_ek9: [50, 49.902, 67.09, 19.141, 0],
  subaru_impreza_wrx: [50, 49.903, 69.38, 18.605, 0],
  mitsubishi_lancer_evo_ix: [50, 49.807, 71.139, 18.726, 0],
  toyota_land_cruiser_100: [50, 50, 66.606, 16.606, 0],
  mazda_rx_7_fd: [50, 50, 62.793, 18.945, 0],
  nissan_gt_r_r35: [50, 50.098, 66.602, 18.359, 0],
  bmw_m3_e46: [50, 50, 66.406, 18.164, 0],
  bmw_m5_f90: [50, 50.098, 66.504, 21.094, 0],
  mercedes_amg_g63: [50, 50.261, 67.913, 19.304, 0],
  audi_rs6_c8: [50, 50.195, 68.164, 21.289, 0],
  dodge_challenger: [50, 50.293, 67.09, 20.703, 0],
  lamborghini_huracan: [50, 50.195, 68.457, 20.898, 0],
  chevrolet_corvette_c8: [50, 50.098, 65.43, 19.922, 0],
  audi_r8: [50, 50.195, 69.922, 19.336, 0],
  bugatti_chiron: [50, 50, 70.898, 17.383, 0],
  ferrari_laferrari: [50, 50.195, 71.484, 19.727, 0],
  mclaren_p1: [50, 50, 71.484, 19.727, 0],
  koenigsegg_jesko: [50, 50.195, 70.508, 19.336, 0],
  mercedes_benz_300_sl: [50, 49.902, 73.242, 21.094, 0],
  lamborghini_countach: [50, 50.195, 72.07, 19.336, 0],
  pagani_zonda: [50, 49.902, 73.242, 19.531, 0],
  porsche_carrera_gt: [50, 50.293, 71.875, 19.141, 0],
  lamborghini_miura: [50, 50.195, 69.336, 20.508, 0],
};
function frontImage(id:string):string|undefined{
 return Object.prototype.hasOwnProperty.call(frontAnchors,id)?frontImages['../assets/cars-front-v2/'+id+'.webp']:undefined;
}
export function carImageUrl(id:string):string{
 return frontImage(id)??import.meta.env.BASE_URL+'assets/cars/'+encodeURIComponent(id)+'.png';
}
export function carImageAnchor(id:string):CarMountAnchor|undefined{
 const catalogue=frontImage(id)?frontAnchors:carPlateAnchors;
 const anchor=Object.prototype.hasOwnProperty.call(catalogue,id)?catalogue[id]:undefined;
 return validCarMount(anchor)?anchor:undefined;
}

// Local preview presets only. No inventory, currency or ownership changes.
export const BODY_TONES = [
 {id:'original',label:'Оригинал',filter:'none'},
 {id:'silver',label:'Серебристый',filter:'grayscale(1) brightness(1.15)'},
 {id:'graphite',label:'Графит',filter:'grayscale(1) brightness(.75)'},
 {id:'warm',label:'Тёплый',filter:'sepia(.45) saturate(1.4)'},
 {id:'cool',label:'Холодный',filter:'sepia(.25) hue-rotate(160deg) saturate(1.35)'},
 {id:'vivid',label:'Насыщенный',filter:'saturate(1.65) contrast(1.08)'},
] as const;
export const NEON_TONES = [
 {id:'none',label:'Без неона',color:''},
 {id:'red',label:'Красный',color:'#ff4545'},
 {id:'blue',label:'Синий',color:'#45aaff'},
 {id:'purple',label:'Фиолетовый',color:'#a855ff'},
 {id:'green',label:'Зелёный',color:'#35e58b'},
 {id:'gold',label:'Золотой',color:'#ffd166'},
 {id:'pink',label:'Розовый',color:'#ff65b5'},
 {id:'white',label:'Белый',color:'#ffffff'},
 {id:'cyan',label:'Бирюзовый',color:'#42e8e0'},
] as const;
export type TuningPreview={body:string;neon:string;original:boolean};
export const DEFAULT_TUNING: TuningPreview={body:'original',neon:'none',original:false};
export function previewAppearance(preview:TuningPreview){
 if(preview.original)return {filter:'none',neon:''};
 return {filter:BODY_TONES.find(t=>t.id===preview.body)?.filter??'none',neon:NEON_TONES.find(t=>t.id===preview.neon)?.color??''};
}

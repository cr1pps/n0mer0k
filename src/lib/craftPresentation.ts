// Isolated practice inventory. No server currency, items or entitlements.
export const MATERIALS=[{id:'metal',name:'Металл'},{id:'paint',name:'Краска'},{id:'glass',name:'Стекло'},{id:'electronics',name:'Электроника'}] as const;
export type MaterialId=typeof MATERIALS[number]['id'];
export type Stock=Record<MaterialId,number>;
export const RECIPES=[
 {id:'silver_frame',name:'Серебряная рамка',kind:'plate',tone:'#a5afbe',needs:{metal:3,paint:1,glass:0,electronics:0}},
 {id:'gold_frame',name:'Золотая рамка',kind:'plate',tone:'#d4af37',needs:{metal:5,paint:3,glass:0,electronics:0}},
 {id:'graphite',name:'Графитовый стиль',kind:'car',tone:'#8b95a5',needs:{metal:2,paint:4,glass:1,electronics:0}},
 {id:'blue_neon',name:'Синяя подсветка',kind:'car',tone:'#45aaff',needs:{metal:1,paint:0,glass:2,electronics:3}},
] as const;
export type Recipe=typeof RECIPES[number];
export type RecipeId=Recipe['id'];
export type Practice={stock:Stock;made:RecipeId[]};
export function newPractice():Practice{return {stock:{metal:12,paint:8,glass:5,electronics:4},made:[]};}
export function requirements(stock:Stock,recipe:Recipe){return MATERIALS.map(m=>({...m,have:stock[m.id],need:recipe.needs[m.id],missing:Math.max(0,recipe.needs[m.id]-stock[m.id])})).filter(m=>m.need>0);}
export function craftPractice(state:Practice,id:string):Practice{
 const recipe=RECIPES.find(r=>r.id===id);
 if(!recipe||MATERIALS.some(m=>!Number.isSafeInteger(state.stock[m.id])||state.stock[m.id]<recipe.needs[m.id]))return state;
 const stock={...state.stock};for(const m of MATERIALS)stock[m.id]-=recipe.needs[m.id];
 return {stock,made:[...state.made,recipe.id]};
}

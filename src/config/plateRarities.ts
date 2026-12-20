// Active server-backed plate rarities. This is presentation metadata, not
// a source of generation weights, prices or rewards. The server owns those.
export const PLATE_RARITY_ORDER = ['common','uncommon','rare','superrare','epic','legendary','mythic'] as const;
export type PlateRarity = typeof PLATE_RARITY_ORDER[number];
export type PlateSpinPrices = Record<PlateRarity,{cost:number;base:number}>;
export const PLATE_RARITIES: Record<PlateRarity,{name:string;plural:string;color:string;reward:number}> = {
  // reward is the historical UI/import fallback, not an actual server price.
  common: {name:'Обычный',plural:'Обычные',color:'#9CA3AF',reward:500},
  uncommon: {name:'Необычный',plural:'Необычные',color:'#4ADE80',reward:1500},
  rare: {name:'Редкий',plural:'Редкие',color:'#60A5FA',reward:5000},
  superrare: {name:'Сверхредкий',plural:'Сверхредкие',color:'#22D3EE',reward:15000},
  epic: {name:'Эпический',plural:'Эпические',color:'#C084FC',reward:50000},
  legendary: {name:'Легендарный',plural:'Легендарные',color:'#D4AF37',reward:250000},
  mythic: {name:'Мифический',plural:'Мифические',color:'#EF4444',reward:1000000},
};
export const PLATE_RARITY_NAMES = Object.fromEntries(PLATE_RARITY_ORDER.map(id=>[id,PLATE_RARITIES[id].name])) as Record<PlateRarity,string>;
export const PLATE_RARITY_COLORS = Object.fromEntries(PLATE_RARITY_ORDER.map(id=>[id,PLATE_RARITIES[id].color])) as Record<PlateRarity,string>;
export const PLATE_RARITY_PLURALS = Object.fromEntries(PLATE_RARITY_ORDER.map(id=>[id,PLATE_RARITIES[id].plural])) as Record<PlateRarity,string>;
// Exclusive is a marketplace presentation label, not a paid plate stake.
export const MARKET_RARITY_NAMES: Record<string,string> = {...PLATE_RARITY_NAMES,exclusive:'Эксклюзивный'};
export const MARKET_RARITY_COLORS: Record<string,string> = {...PLATE_RARITY_COLORS,exclusive:'#ff9e22'};

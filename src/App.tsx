import { useCallback, useEffect, useRef, useState } from 'react';
import { PLATE_CONFIG, type PlateMode } from './config/plateConfig';
import type { ToastMessage } from './types';
import { useTelegram } from './hooks/useTelegram';
import { Toast } from './components/Toast';
import { generatePlates } from './lib/generator';
import { hapticImpact, hapticNotify } from './lib/telegram';
import { gameApi, type GamePlayer, type SavedPlate } from './lib/gameApi';

type Rarity = 'common' | 'uncommon' | 'rare' | 'superrare' | 'epic' | 'legendary' | 'mythic';
type BetTier = { rarity: Rarity; title: string; subtitle: string; cost: number; multiplier: string };
const RARITY_WEIGHTS: Array<{ rarity: Rarity; weight: number; chance: string }> = [
  { rarity: 'common', weight: 70, chance: '70%' }, { rarity: 'uncommon', weight: 18, chance: '18%' },
  { rarity: 'rare', weight: 7, chance: '7%' }, { rarity: 'superrare', weight: 3, chance: '3%' },
  { rarity: 'epic', weight: 1.5, chance: '1,5%' }, { rarity: 'legendary', weight: 0.45, chance: '0,45%' }, { rarity: 'mythic', weight: 0.05, chance: '0,05%' },
];
function rollWeightedRarity(minRarity: Rarity = 'common'): Rarity {
  const minIndex = RARITY_WEIGHTS.findIndex((item) => item.rarity === minRarity);
  const eligible = RARITY_WEIGHTS.filter((_, index) => index >= Math.max(0, minIndex));
  const totalWeight = eligible.reduce((sum, item) => sum + item.weight, 0);
  let value = Math.random() * totalWeight;
  for (const item of eligible) {
    value -= item.weight;
    if (value < 0) return item.rarity;
  }
  return eligible[eligible.length - 1]?.rarity ?? 'common';
}
const BET_TIERS: BetTier[] = [
  { rarity: 'common', title: 'Обычная крутка', subtitle: 'Любой номер', cost: 1000, multiplier: '×1' },
  { rarity: 'uncommon', title: 'Необычный и выше', subtitle: 'Гарантия редкости', cost: 8000, multiplier: '×8' },
  { rarity: 'rare', title: 'Редкий и выше', subtitle: 'Гарантия редкости', cost: 35000, multiplier: '×35' },
  { rarity: 'superrare', title: 'Сверхредкий и выше', subtitle: 'Гарантия редкости', cost: 75000, multiplier: '×75' },
  { rarity: 'epic', title: 'Эпический и выше', subtitle: 'Гарантия редкости', cost: 110000, multiplier: '×110' },
  { rarity: 'legendary', title: 'Легендарный и выше', subtitle: 'Гарантия редкости', cost: 650000, multiplier: '×650' },
  { rarity: 'mythic', title: 'Мифический и выше', subtitle: 'Максимальная редкость', cost: 2000000, multiplier: '×200' },
];

const RARITIES: Record<Rarity, { name: string; reward: number }> = {
  common: { name: 'Обычный', reward: 500 },
  uncommon: { name: 'Необычный', reward: 1500 },
  rare: { name: 'Редкий', reward: 5000 },
  superrare: { name: 'Сверхредкий', reward: 15000 },
  epic: { name: 'Эпический', reward: 50000 },
  legendary: { name: 'Легендарный', reward: 250000 },
  mythic: { name: 'Мифический', reward: 1000000 },
};

function getRegionValueMultiplier(region: string): number {
  if (/^(77|97|99|177|197|199|777|797|799|977|997)$/.test(region)) return 2.5;
  if (/^(78|98|178|198|778)$/.test(region)) return 2.2;
  if (/^(50|90|150|190|750|790)$/.test(region)) return 1.8;
  if (/^(23|93|123)$/.test(region)) return 1.5;
  return 1;
}

function getKindValueMultiplier(kind: PlateKind): number {
  switch (kind) {
    case 'diplomatic': return 3.5;
    case 'police': return 2;
    case 'military': return 1.8;
    case 'soviet': return 2.5;
    case 'tractor': return 1.3;
    case 'motorcycle':
    case 'trailer':
    case 'taxi':
    case 'transit': return 1.2;
    case 'scooter':
    case 'courier': return 0.8;
    default: return 1;
  }
}

type PlateBonus = { label: string; multiplier: number };
function getPlateBonuses(plateValue: string): PlateBonus[] {
  const symbols = plateValue.replace(/\s/g, "").slice(0, 6).split("");
  if (symbols.length < 6) return [];
  const letters = [symbols[0], symbols[4], symbols[5]];
  const digits = [symbols[1], symbols[2], symbols[3]];
  const counts = (values: string[]) => values.reduce((map, value) => map.set(value, (map.get(value) ?? 0) + 1), new Map<string, number>());
  const maxLetters = Math.max(...counts(letters).values());
  const maxDigits = Math.max(...counts(digits).values());
  const bonuses: PlateBonus[] = [];
  if (maxLetters >= 3) bonuses.push({ label: "Три одинаковые буквы", multiplier: 4 });
  else if (maxLetters === 2) bonuses.push({ label: "2 одинаковые буквы", multiplier: 1.8 });
  if (maxDigits >= 3) bonuses.push({ label: "Три одинаковые цифры", multiplier: 3 });
  else if (maxDigits === 2) bonuses.push({ label: "2 одинаковые цифры", multiplier: 1.5 });
  const numeric = digits.map(Number);
  if (numeric[1] === numeric[0] + 1 && numeric[2] === numeric[1] + 1) bonuses.push({ label: "Цифры по порядку", multiplier: 2.5 });
  else if (numeric[1] === numeric[0] - 1 && numeric[2] === numeric[1] - 1) bonuses.push({ label: "Цифры в обратном порядке", multiplier: 2.5 });
  if (numeric[0] === 0) bonuses.push({ label: "Ноль в начале", multiplier: 2 });
  return bonuses;
}

function guaranteedPlate(rarity: Rarity): string {
  const letters = PLATE_CONFIG.letters;
  const pickLetter = () => letters[Math.floor(Math.random() * letters.length)];
  const a = pickLetter();
  const b = pickLetter();
  const c = pickLetter();
  const randomDigit = () => String(Math.floor(Math.random() * 10));
  if (rarity === 'mythic') return 'А 000 АА';
  if (rarity === 'legendary') return `${a} 777 ${b}${b}`;
  if (rarity === 'epic') return `${a} 777 ${b}${c}`;
  if (rarity === 'superrare') return `${a} 077 ${b}${c}`;
  if (rarity === 'rare') return `${a} ${randomDigit()}22 ${b}${c}`;
  if (rarity === 'uncommon') return `${a} ${randomDigit()}${randomDigit()}${randomDigit()} ${b}${b}`;
  const digits = ['0','1','2','3','4','5','6','7','8','9'].sort(() => Math.random() - 0.5);
  const uniqueLetters = [...letters].sort(() => Math.random() - 0.5);
  return `${uniqueLetters[0]} ${digits[0]}${digits[1]}${digits[2]} ${uniqueLetters[1]}${uniqueLetters[2]}`;
}

type PlateKind='civilian'|'taxi'|'police'|'military'|'diplomatic'|'motorcycle'|'trailer'|'transit'|'scooter'|'courier'|'tractor'|'soviet';
const PLATE_KINDS:Array<{id:PlateKind;name:string;sample:string}>=[
{id:'civilian',name:'Гражданский',sample:'А123АА 77'},{id:'taxi',name:'Такси',sample:'АА 123 77'},{id:'police',name:'Полиция',sample:'А 1234 77'},{id:'military',name:'Военный',sample:'1234 АА 77'},{id:'diplomatic',name:'Дипломатический',sample:'222 CD 0 77'},{id:'motorcycle',name:'Мотоцикл',sample:'1234 АА 77'},{id:'trailer',name:'Прицеп',sample:'АА 1234 77'},{id:'transit',name:'Транзитный',sample:'Т 123 АА 77'},{id:'scooter',name:'Самокат курьера',sample:'🛴 • 123АА'},{id:'courier',name:'Рюкзак курьера',sample:'🎒 • 123АА'},{id:'tractor',name:'Тракторный',sample:'1234 АА 77'},{id:'soviet',name:'Советский',sample:'А 001 АА 77'}];
const COUNTRIES=[{flag:'🇷🇺',name:'Россия',code:'RU',enabled:true},{flag:'🇧🇾',name:'Беларусь',code:'BY'},{flag:'🇰🇿',name:'Казахстан',code:'KZ'},{flag:'🇦🇪',name:'ОАЭ',code:'AE'},{flag:'🇦🇧',name:'Абхазия',code:'AB'},{flag:'🇺🇦',name:'Украина',code:'UA'},{flag:'🇩🇪',name:'Германия',code:'DE'},{flag:'🇦🇿',name:'Азербайджан',code:'AZ'},{flag:'🇦🇲',name:'Армения',code:'AM'},{flag:'🇬🇪',name:'Грузия',code:'GE'},{flag:'🇺🇸',name:'США',code:'US'},{flag:'🇺🇿',name:'Узбекистан',code:'UZ'},{flag:'🇬🇧',name:'Великобритания',code:'GB'},{flag:'🇨🇳',name:'Китай',code:'CN'},{flag:'🇹🇷',name:'Турция',code:'TR'},{flag:'🇰🇬',name:'Киргизия',code:'KG'}];
const REGIONS:Array<{code:string;name:string;multiplier:number}>=[{code:'01',name:'Республика Адыгея',multiplier:1.3},{code:'02',name:'Республика Башкортостан',multiplier:1.2},{code:'03',name:'Республика Бурятия',multiplier:1},{code:'04',name:'Республика Алтай',multiplier:1},{code:'05',name:'Республика Дагестан',multiplier:1},{code:'06',name:'Республика Ингушетия',multiplier:1},{code:'07',name:'Кабардино-Балкарская Республика',multiplier:1},{code:'08',name:'Республика Калмыкия',multiplier:1},{code:'09',name:'Карачаево-Черкесская Республика',multiplier:1},{code:'10',name:'Республика Карелия',multiplier:1},{code:'11',name:'Республика Коми',multiplier:1},{code:'12',name:'Республика Марий Эл',multiplier:1},{code:'13',name:'Республика Мордовия',multiplier:1},{code:'14',name:'Республика Саха (Якутия)',multiplier:1},{code:'15',name:'Республика Северная Осетия — Алания',multiplier:1},{code:'16',name:'Республика Татарстан',multiplier:1.2},{code:'17',name:'Республика Тыва',multiplier:1},{code:'18',name:'Удмуртская Республика',multiplier:1},{code:'19',name:'Республика Хакасия',multiplier:1},{code:'21',name:'Чувашская Республика',multiplier:1},{code:'22',name:'Алтайский край',multiplier:1},{code:'23',name:'Краснодарский край',multiplier:1.2},{code:'24',name:'Красноярский край',multiplier:1.2},{code:'25',name:'Приморский край',multiplier:1},{code:'26',name:'Ставропольский край',multiplier:1},{code:'27',name:'Хабаровский край',multiplier:1},{code:'28',name:'Амурская область',multiplier:1},{code:'29',name:'Архангельская область',multiplier:1},{code:'30',name:'Астраханская область',multiplier:1},{code:'31',name:'Белгородская область',multiplier:1},{code:'32',name:'Брянская область',multiplier:1},{code:'33',name:'Владимирская область',multiplier:1},{code:'34',name:'Волгоградская область',multiplier:1},{code:'35',name:'Вологодская область',multiplier:1},{code:'36',name:'Воронежская область',multiplier:1},{code:'37',name:'Ивановская область',multiplier:1},{code:'38',name:'Иркутская область',multiplier:1},{code:'39',name:'Калининградская область',multiplier:1},{code:'40',name:'Калужская область',multiplier:1},{code:'41',name:'Камчатский край',multiplier:1},{code:'42',name:'Кемеровская область — Кузбасс',multiplier:1},{code:'43',name:'Кировская область',multiplier:1},{code:'44',name:'Костромская область',multiplier:1},{code:'45',name:'Курганская область',multiplier:1},{code:'46',name:'Курская область',multiplier:1},{code:'47',name:'Ленинградская область',multiplier:1},{code:'48',name:'Липецкая область',multiplier:1},{code:'49',name:'Магаданская область',multiplier:1},{code:'50',name:'Московская область',multiplier:1.2},{code:'51',name:'Мурманская область',multiplier:1},{code:'52',name:'Нижегородская область',multiplier:1.2},{code:'53',name:'Новгородская область',multiplier:1},{code:'54',name:'Новосибирская область',multiplier:3},{code:'55',name:'Омская область',multiplier:1},{code:'56',name:'Оренбургская область',multiplier:1},{code:'57',name:'Орловская область',multiplier:1},{code:'58',name:'Пензенская область',multiplier:1},{code:'59',name:'Пермский край',multiplier:1},{code:'60',name:'Псковская область',multiplier:1},{code:'61',name:'Ростовская область',multiplier:1.2},{code:'62',name:'Рязанская область',multiplier:1},{code:'63',name:'Самарская область',multiplier:1},{code:'64',name:'Саратовская область',multiplier:1},{code:'65',name:'Сахалинская область',multiplier:1},{code:'66',name:'Свердловская область',multiplier:1.3},{code:'67',name:'Смоленская область',multiplier:1},{code:'68',name:'Тамбовская область',multiplier:1},{code:'69',name:'Тверская область',multiplier:1},{code:'70',name:'Томская область',multiplier:1},{code:'71',name:'Тульская область',multiplier:1},{code:'72',name:'Тюменская область',multiplier:1},{code:'73',name:'Ульяновская область',multiplier:1},{code:'74',name:'Челябинская область',multiplier:1},{code:'75',name:'Забайкальский край',multiplier:1},{code:'76',name:'Ярославская область',multiplier:1},{code:'77',name:'Москва',multiplier:2.3},{code:'78',name:'Санкт-Петербург',multiplier:1.4},{code:'79',name:'Еврейская автономная область',multiplier:1},{code:'80',name:'Донецкая Народная Республика',multiplier:1},{code:'81',name:'Луганская Народная Республика',multiplier:1},{code:'82',name:'Республика Крым',multiplier:1},{code:'83',name:'Ненецкий автономный округ',multiplier:1},{code:'84',name:'Херсонская область',multiplier:1},{code:'85',name:'Запорожская область',multiplier:1},{code:'86',name:'Ханты-Мансийский автономный округ — Югра',multiplier:1.4},{code:'87',name:'Чукотский автономный округ',multiplier:1},{code:'89',name:'Ямало-Ненецкий автономный округ',multiplier:1.5},{code:'90',name:'Московская область',multiplier:1},{code:'92',name:'Севастополь',multiplier:1},{code:'93',name:'Краснодарский край',multiplier:1},{code:'94',name:'Байконур',multiplier:1},{code:'95',name:'Чеченская Республика',multiplier:1},{code:'96',name:'Свердловская область',multiplier:1},{code:'97',name:'Москва',multiplier:1.6},{code:'98',name:'Санкт-Петербург',multiplier:1},{code:'99',name:'Москва',multiplier:1.8},{code:'101',name:'Республика Адыгея',multiplier:1},{code:'102',name:'Республика Башкортостан',multiplier:1},{code:'105',name:'Республика Дагестан',multiplier:1},{code:'113',name:'Республика Мордовия',multiplier:1},{code:'116',name:'Республика Татарстан',multiplier:1},{code:'121',name:'Чувашская Республика',multiplier:1},{code:'122',name:'Алтайский край',multiplier:1},{code:'123',name:'Краснодарский край',multiplier:1},{code:'124',name:'Красноярский край',multiplier:1},{code:'125',name:'Приморский край',multiplier:1},{code:'126',name:'Ставропольский край',multiplier:1},{code:'131',name:'Белгородская область',multiplier:1},{code:'133',name:'Владимирская область',multiplier:1},{code:'134',name:'Волгоградская область',multiplier:1},{code:'136',name:'Воронежская область',multiplier:1},{code:'138',name:'Иркутская область',multiplier:1},{code:'142',name:'Кемеровская область — Кузбасс',multiplier:1},{code:'147',name:'Ленинградская область',multiplier:1},{code:'150',name:'Московская область',multiplier:1},{code:'152',name:'Нижегородская область',multiplier:1},{code:'154',name:'Новосибирская область',multiplier:1},{code:'155',name:'Омская область',multiplier:1},{code:'156',name:'Оренбургская область',multiplier:1},{code:'159',name:'Пермский край',multiplier:1},{code:'161',name:'Ростовская область',multiplier:1},{code:'163',name:'Самарская область',multiplier:1},{code:'164',name:'Саратовская область',multiplier:1},{code:'166',name:'Свердловская область',multiplier:1},{code:'172',name:'Тюменская область',multiplier:1},{code:'173',name:'Ульяновская область',multiplier:1},{code:'174',name:'Челябинская область',multiplier:1},{code:'177',name:'Москва',multiplier:1.6},{code:'178',name:'Санкт-Петербург',multiplier:1},{code:'180',name:'Донецкая Народная Республика',multiplier:1},{code:'181',name:'Луганская Народная Республика',multiplier:1},{code:'184',name:'Херсонская область',multiplier:1},{code:'185',name:'Запорожская область',multiplier:1},{code:'186',name:'Ханты-Мансийский автономный округ — Югра',multiplier:1},{code:'190',name:'Московская область',multiplier:1},{code:'193',name:'Краснодарский край',multiplier:1},{code:'196',name:'Свердловская область',multiplier:1},{code:'197',name:'Москва',multiplier:1},{code:'198',name:'Санкт-Петербург',multiplier:1},{code:'199',name:'Москва',multiplier:1},{code:'224',name:'Красноярский край',multiplier:1},{code:'250',name:'Московская область',multiplier:1},{code:'252',name:'Нижегородская область',multiplier:1},{code:'323',name:'Краснодарский край',multiplier:1},{code:'550',name:'Московская область',multiplier:1},{code:'702',name:'Республика Башкортостан',multiplier:1},{code:'716',name:'Республика Татарстан',multiplier:1},{code:'750',name:'Московская область',multiplier:1},{code:'761',name:'Ростовская область',multiplier:1},{code:'763',name:'Самарская область',multiplier:1},{code:'774',name:'Челябинская область',multiplier:1},{code:'777',name:'Москва',multiplier:2.3},{code:'778',name:'Санкт-Петербург',multiplier:1},{code:'790',name:'Московская область',multiplier:1},{code:'797',name:'Москва',multiplier:1},{code:'799',name:'Москва',multiplier:1},{code:'977',name:'Москва',multiplier:1},{code:'997',name:'Москва',multiplier:1}];
function formatByKind(value:string,kind:PlateKind,region:string):string{
  const s=value.replace(/\\s/g,'');
  const letters: readonly string[] = PLATE_CONFIG.letters;
  const pickLetter=()=>letters[Math.floor(Math.random()*letters.length)];
  const digits=Array.from({length:4},(_,i)=>/^[0-9]$/.test(s[i+1]||'')?s[i+1]:String(Math.floor(Math.random()*10)));
  const a=letters.includes(s[0])?s[0]:'А';
  const b=letters.includes(s[4])?s[4]:pickLetter();
  const c=letters.includes(s[5])?s[5]:pickLetter();
  const d3=digits.slice(0,3).join('');
  const d4=digits.join('');
  switch(kind){
    case'taxi': return `${a}${b} ${d3} ${region}`;
    case'police': return `${a} ${d4} ${region}`;
    case'military': return `${d4} ${a}${b} ${region}`;
    case'diplomatic': return `${String(Math.floor(Math.random()*900)+100)} CD ${Math.floor(Math.random()*10)} ${region}`;
    case'motorcycle': return `${d4} ${a}${b} ${region}`;
    case'trailer': return `${a}${b} ${d4} ${region}`;
    case'transit': return `Т ${d3} ${a}${b} ${region}`;
    case'scooter': return `🛴 • ${d3}${a}${b}`;
    case'courier': return `🎒 • ${d3}${a}${b}`;
    case'tractor': return `${d4} ${a}${b} ${region}`;
    case'soviet': return `${a} ${String(Number(d3)%1000).padStart(3,'0')} ${b}${c} ${region}`;
    default: return `${a}${d3}${b}${c} ${region}`;
  }
}

type BottomTab = 'play' | 'garage' | 'market' | 'friends' | 'more';
type TopTab = 'numbers' | 'cars' | 'shop' | 'season';

function formatBonusCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const clock = [hours, minutes, seconds].map((value) => String(value).padStart(2, '0')).join(':');
  return days > 0 ? `${days}д ${clock}` : clock;
}

export default function App() {
  const { tg, ready } = useTelegram();
  const [bottomTab, setBottomTab] = useState<BottomTab>('play');
  const [topTab, setTopTab] = useState<TopTab>('numbers');
  const mode: PlateMode = PLATE_CONFIG.defaultParams.mode;
  const [plates, setPlates] = useState<string[]>([]);
  const [isRolling, setIsRolling] = useState(false);
  const [dropRarity, setDropRarity] = useState<Rarity>('common');
  const [dropReward, setDropReward] = useState(50);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [betModalOpen, setBetModalOpen] = useState(false);
  const [countryModalOpen,setCountryModalOpen]=useState(false);
  const [kindModalOpen,setKindModalOpen]=useState(false);
  const [regionModalOpen,setRegionModalOpen]=useState(false);
  const [selectedCountry,setSelectedCountry]=useState('RU');
  const [selectedKind,setSelectedKind]=useState<PlateKind>('civilian');
  const [selectedRegion,setSelectedRegion]=useState('77');
  const [regionSearch,setRegionSearch]=useState('');
  const regions = selectedRegion === '*' ? REGIONS.map((item)=>item.code) : [selectedRegion];

  const [selectedTier, setSelectedTier] = useState<Rarity>('common');
  const [batch, setBatch] = useState(1);
  type ResultStatus = 'sold' | 'pending' | 'garage';
  type PlateItem = { plate: string; rarity: Rarity; reward: number; status: ResultStatus; id?: number; kind?: PlateKind };
  const [batchResults, setBatchResults] = useState<PlateItem[]>([]);
  const [garagePlates, setGaragePlates] = useState<PlateItem[]>([]);
  const [batchSummaryOpen, setBatchSummaryOpen] = useState(false);
  const [balance, setBalance] = useState(100000);
  const [claimingBonus, setClaimingBonus] = useState<'daily_bonus' | 'four_hour_bonus' | null>(null);
  const [bonusCooldowns, setBonusCooldowns] = useState<{ daily_bonus: string | null; four_hour_bonus: string | null }>({ daily_bonus: null, four_hour_bonus: null });
  const [bonusClock, setBonusClock] = useState(Date.now());
  const [luckUntil, setLuckUntil] = useState<number | null>(null);
  const [xp, setXp] = useState(0);
  const [level, setLevel] = useState(1);
  const [achievements, setAchievements] = useState<Record<string, boolean>>({});
  const [profileReady, setProfileReady] = useState(false);
  const [saleNotice, setSaleNotice] = useState('');
  const saleNoticeTimer = useRef<number | null>(null);
  const luckActive = luckUntil !== null && luckUntil > bonusClock;
  const [eventInfo, setEventInfo] = useState('Событие дня');
  const generatingRef = useRef(false);
  const rollIntervalRef = useRef<number | null>(null);
  const [rollingSymbols, setRollingSymbols] = useState<string[]>(['А', '7', '7', '7', 'А', 'А']);

  const pushToast = useCallback((text: string, type: ToastMessage['type'] = 'info') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, text, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 2200);
  }, []);

  const persistProgress = useCallback(async (payload: { coinsDelta?: number; xpDelta?: number; platesDelta?: number; foundRarities?: string[] }) => {
    if (!tg?.initData) return null;
    const response = await gameApi<{ player: GamePlayer }>(tg.initData, 'apply_progress', payload);
    setBalance(Number(response.player.coins));
    setXp(Number(response.player.xp));
    setLevel(Number(response.player.level));
    setAchievements(response.player.achievements || {});
    return response.player;
  }, [tg]);

  const claimBonus = useCallback(async (action: 'daily_bonus' | 'four_hour_bonus') => {
    if (!tg?.initData) { pushToast('Открой приложение через Telegram', 'error'); return; }
    if (claimingBonus) return;
    setClaimingBonus(action);
    try {
      const result = await gameApi<{ claimed: boolean; reward: number; next_available_at: string; player?: GamePlayer }>(
        tg.initData, action,
      );
      // Fetch the authoritative profile after the RPC so the wallet always reflects the database.
      const { player } = await gameApi<{ player: GamePlayer; garage: SavedPlate[] }>(tg.initData, 'profile');
      setBalance(Number(player.coins));
      setXp(Number(player.xp));
      setLevel(Number(player.level));
      setAchievements(player.achievements || {});
      setBonusCooldowns((current) => ({ ...current, [action]: result.next_available_at }));
      const next = new Date(result.next_available_at);
      const remainingMs = Math.max(0, next.getTime() - Date.now());
      const hours = Math.floor(remainingMs / 3600000);
      const minutes = Math.floor((remainingMs % 3600000) / 60000);
      const remainingText = hours >= 24
        ? `${Math.floor(hours / 24)} д. ${hours % 24} ч.`
        : hours > 0 ? `${hours} ч. ${minutes} мин.` : `${minutes} мин.`;
      if (result.claimed) pushToast(`+ ${Number(result.reward).toLocaleString('ru-RU')} монет! Следующая награда через ${remainingText}.`, 'success');
      else pushToast(`До следующей награды: ${remainingText}.`, 'info');
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Не удалось получить бонус. Проверь подключение к серверу.', 'error');
    } finally {
      setClaimingBonus(null);
    }
  }, [tg, pushToast, claimingBonus]);

  const showSaleNotice = useCallback((plate: string, count = 1) => {
    setSaleNotice(count > 1 ? '✓ Продано: ' + plate + ' и ещё ' + (count - 1) : '✓ Продан номер ' + plate);
    if (saleNoticeTimer.current !== null) window.clearTimeout(saleNoticeTimer.current);
    saleNoticeTimer.current = window.setTimeout(() => setSaleNotice(''), 1000);
  }, []);

  const sellResult = useCallback((plate: string) => {
    setBatchResults((rows) => rows.map((row) => row.plate === plate && row.status === 'pending' ? { ...row, status: 'sold' } : row));
    const item = batchResults.find((row) => row.plate === plate && row.status === 'pending');
    if (!item) return;
    setBalance((value) => value + item.reward);
    if (tg?.initData) void persistProgress({ coinsDelta: item.reward }).catch(() => pushToast('Не удалось сохранить баланс', 'error'));
    showSaleNotice(item.plate);
    pushToast(`Номер продан за ${item.reward.toLocaleString('ru-RU')} ₽`, 'success');
  }, [batchResults, pushToast, showSaleNotice, tg, persistProgress]);

  const keepResult = useCallback(async (plate: string) => {
    const item = batchResults.find((row) => row.plate === plate && row.status === 'pending');
    if (!item) return;
    try {
      if (!tg?.initData) throw new Error('Открой приложение через Telegram');
      const response = await gameApi<{ saved: SavedPlate; player?: GamePlayer }>(tg.initData, 'save_plate', { plate: item.plate, rarity: item.rarity, reward: item.reward, plateKind: selectedKind });
      if (!response?.saved?.id) throw new Error('Сервер не подтвердил сохранение номера');
      if (response?.player) {
        setBalance(Number(response.player.coins));
        setXp(Number(response.player.xp));
        setLevel(Number(response.player.level));
        setAchievements(response.player.achievements || {});
      }
      setGaragePlates((rows) => [...rows, { ...item, status: 'garage', id: response?.saved.id, kind: selectedKind }]);
      if (garagePlates.length + 1 >= 10) setAchievements((current) => ({ ...current, garage_10: true }));
      setBatchResults((rows) => rows.map((row) => row.plate === plate && row.status === 'pending' ? { ...row, status: 'garage' } : row));
      pushToast('Номер сохранён во вкладке «Номера»', 'success');
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Не удалось сохранить номер', 'error');
    }
  }, [batchResults, pushToast, tg, selectedKind, garagePlates]);

  const handleGenerate = useCallback((count = batch, rarityOverride: Rarity = selectedTier) => {
    if (generatingRef.current) return;
    if (!profileReady) { pushToast('Профиль ещё загружается', 'info'); return; }
    if (selectedCountry !== 'RU') { pushToast('Генерация для этой страны пока не подключена. Выбери Россию.', 'error'); return; }
    const activeStake = BET_TIERS.find((tier) => tier.rarity === rarityOverride) ?? BET_TIERS[0];
    const totalCost = activeStake.cost * count;
    if (balance < totalCost) { pushToast("Недостаточно средств для выбранной ставки", "error"); return; }
    setBalance((value) => value - totalCost);
    setBatchSummaryOpen(false);
    setBatchResults([]);
    generatingRef.current = true;
    setIsRolling(true);
    const randomSymbol = (index: number) => index === 0 || index >= 4
      ? PLATE_CONFIG.letters[Math.floor(Math.random() * PLATE_CONFIG.letters.length)]
      : PLATE_CONFIG.digits[Math.floor(Math.random() * PLATE_CONFIG.digits.length)];
    setRollingSymbols(Array.from({ length: 6 }, (_, index) => randomSymbol(index)));
    rollIntervalRef.current = window.setInterval(() => {
      setRollingSymbols(Array.from({ length: 6 }, (_, index) => randomSymbol(index)));
    }, 65);
    hapticImpact('medium');
    window.setTimeout(async () => {
      if (rollIntervalRef.current !== null) window.clearInterval(rollIntervalRef.current);
      rollIntervalRef.current = null;
      try {
        const result = generatePlates({ mode, count, mask: PLATE_CONFIG.defaultParams.mask, crypto: PLATE_CONFIG.defaultParams.cryptoRandom, unique: PLATE_CONFIG.defaultParams.unique, regionCodes: regions });
        if (!result.ok) {
          hapticNotify('error');
          setIsRolling(false);
          return;
        }
        const unitCost = activeStake.cost;
        const generatedRows = result.plates.map((generatedPlate) => {
          const rarity = rollWeightedRarity(rarityOverride);
          const generatedParts = generatedPlate.trim().split(/\s+/);
          const actualRegion = selectedRegion === '*' ? (generatedParts[generatedParts.length - 1] || REGIONS[0].code) : selectedRegion;
          const finalPlate = formatByKind(guaranteedPlate(rarity), selectedKind, actualRegion);
          const bonuses = getPlateBonuses(finalPlate);
          const bonusMultiplier = bonuses.reduce((total, bonus) => total * bonus.multiplier, 1);
          const regionValueMultiplier = getRegionValueMultiplier(actualRegion);
          const kindValueMultiplier = getKindValueMultiplier(selectedKind);
          const totalValueMultiplier = bonusMultiplier * regionValueMultiplier * kindValueMultiplier;
          return { plate: finalPlate || generatedPlate, rarity, reward: Math.round(RARITIES[rarity].reward * totalValueMultiplier) };
        });
        // Valuable drops are saved to the player's cloud collection immediately.
        // They must not remain pending where a later tap/generation could replace them.
        const resultRows: PlateItem[] = generatedRows.map((row) => {
          if (['epic', 'legendary', 'mythic'].includes(row.rarity)) return { ...row, status: 'garage' };
          if (row.reward < unitCost) return { ...row, status: 'sold' };
          return { ...row, status: 'garage' };
        });
        const autoSold = resultRows.filter((row) => row.status === 'sold');
        const autoGarage = resultRows.filter((row) => row.status === 'garage');
        const autoSaleTotal = autoSold.reduce((sum, row) => sum + row.reward, 0);
        if (autoSaleTotal > 0) setBalance((value) => value + autoSaleTotal);
        const xpByRarity: Record<Rarity, number> = { common: 5, uncommon: 10, rare: 20, superrare: 35, epic: 60, legendary: 120, mythic: 250 };
        const earnedXp = generatedRows.reduce((sum, row) => sum + xpByRarity[row.rarity], 0);
        if (tg?.initData) {
          try {
            await persistProgress({ coinsDelta: -totalCost + autoSaleTotal, xpDelta: earnedXp, platesDelta: generatedRows.length, foundRarities: generatedRows.map((row) => row.rarity) });
          } catch (error) {
            pushToast(error instanceof Error ? error.message : 'Не удалось сохранить прогресс', 'error');
          }
        } else {
          setXp((value) => value + earnedXp);
          setLevel(Math.floor((xp + earnedXp) / 100) + 1);
        }
        if (autoGarage.length > 0) {
          const savedRows: PlateItem[] = [];
          for (const row of autoGarage) {
            try {
              if (!tg?.initData) throw new Error('Открой приложение через Telegram');
              const response = await gameApi<{ saved: SavedPlate; player?: GamePlayer }>(tg.initData, 'save_plate', { plate: row.plate, rarity: row.rarity, reward: row.reward, plateKind: selectedKind });
              if (!response?.saved?.id) throw new Error('Сервер не подтвердил сохранение номера');
              if (response?.player) {
                setBalance(Number(response.player.coins));
                setXp(Number(response.player.xp));
                setLevel(Number(response.player.level));
                setAchievements(response.player.achievements || {});
              }
              savedRows.push({ ...row, id: response?.saved.id, kind: selectedKind });
            } catch (error) {
              const reason = error instanceof Error ? error.message : 'Неизвестная ошибка сервера';
              pushToast('Не удалось сохранить ' + row.plate + ': ' + reason, 'error');
            }
          }
          if (garagePlates.length + savedRows.length >= 10) setAchievements((current) => ({ ...current, garage_10: true }));
          setGaragePlates((rows) => [...rows, ...savedRows]);
        }
        setBatchResults(resultRows);
        setPlates(resultRows.map((row) => row.plate));
        setDropRarity(resultRows[0]?.rarity ?? 'common');
        setDropReward(resultRows[0]?.reward ?? 50);
        setBatchSummaryOpen(count > 1 || resultRows.some((row) => row.status === 'pending'));
        if (autoSold.length > 0) {
          showSaleNotice(autoSold[0].plate, autoSold.length);
          pushToast(`Автопродажа: +${autoSaleTotal.toLocaleString('ru-RU')} ₽`, 'success');
        }
        setIsRolling(false);
        hapticNotify('success');
      } catch (e) {
        if (rollIntervalRef.current !== null) window.clearInterval(rollIntervalRef.current);
        rollIntervalRef.current = null;
        console.error(e instanceof Error ? e.message : 'Неизвестная ошибка');
        setIsRolling(false);
        hapticNotify('error');
      } finally {
        generatingRef.current = false;
      }
    }, 1750);
  }, [mode, batch, selectedTier, balance, pushToast, showSaleNotice, selectedKind, selectedRegion, selectedCountry, profileReady, tg, persistProgress, xp, garagePlates]);

  useEffect(() => {
    if (!ready) return;
    if (!tg?.initData) { setProfileReady(true); return; }
    let cancelled = false;
    gameApi<{ player: GamePlayer; garage: SavedPlate[] }>(tg.initData, 'profile').then(async ({ player, garage }) => {
      if (cancelled) return;
      setBalance(Number(player.coins));
      setXp(Number(player.xp));
      setLevel(Number(player.level));
      setAchievements(player.achievements || {});
      setBonusCooldowns({ daily_bonus: player.daily_bonus_at ? new Date(new Date(player.daily_bonus_at).getTime() + 24 * 60 * 60 * 1000).toISOString() : null, four_hour_bonus: player.four_hour_bonus_at ? new Date(new Date(player.four_hour_bonus_at).getTime() + 4 * 60 * 60 * 1000).toISOString() : null });
      let savedRows: PlateItem[] = (garage || []).map((item) => ({ id: Number(item.id), plate: item.plate, rarity: item.rarity as Rarity, reward: Number(item.reward || RARITIES[item.rarity as Rarity]?.reward || 0), status: 'garage' as const, kind: item.plate_kind as PlateKind }));

      // Import the old device-only garage once, for this Telegram account, if the cloud garage is empty.
      if (savedRows.length === 0) {
        try {
          const migrationKey = 'n0merok-garage-migrated-' + player.telegram_id;
          const legacyRaw = window.localStorage.getItem('n0merok-garage');
          if (legacyRaw && !window.localStorage.getItem(migrationKey)) {
            const legacyRows = JSON.parse(legacyRaw) as Array<{ plate?: string; rarity?: string; reward?: number; kind?: string }>;
            const imported: PlateItem[] = [];
            for (const oldItem of legacyRows) {
              if (!oldItem.plate || !RARITIES[oldItem.rarity as Rarity]) continue;
              const kind = PLATE_KINDS.some((entry) => entry.id === oldItem.kind) ? oldItem.kind as PlateKind : 'civilian';
              const response = await gameApi<{ saved: SavedPlate }>(tg.initData, 'save_plate', {
                plate: oldItem.plate,
                rarity: oldItem.rarity,
                reward: Number(oldItem.reward || RARITIES[oldItem.rarity as Rarity].reward),
                plateKind: kind,
              });
              imported.push({ id: response.saved.id, plate: response.saved.plate, rarity: response.saved.rarity as Rarity, reward: Number(response.saved.reward), status: 'garage', kind });
            }
            if (imported.length > 0) {
              savedRows = imported;
              window.localStorage.setItem(migrationKey, '1');
              window.localStorage.removeItem('n0merok-garage');
            }
          }
        } catch (error) {
          pushToast(error instanceof Error ? 'Не удалось перенести старые номера: ' + error.message : 'Не удалось перенести старые номера', 'error');
        }
      }
      if (cancelled) return;
      setGaragePlates(savedRows);
      setProfileReady(true);
    }).catch((error) => {
      if (!cancelled) {
        pushToast(error instanceof Error ? error.message : 'Не удалось загрузить профиль', 'error');
        setProfileReady(true);
      }
    });
    return () => { cancelled = true; };
  }, [ready, tg, pushToast]);

  useEffect(() => {
    const timer = window.setInterval(() => setBonusClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => () => {
    if (rollIntervalRef.current !== null) window.clearInterval(rollIntervalRef.current);
  }, []);

  useEffect(() => {
    if (!ready || !tg) return;
    tg.MainButton.hide();
  }, [tg, ready]);

  useEffect(() => { if (ready && tg) tg.BackButton.hide(); }, [tg, ready]);

  const sellSavedPlate = useCallback(async (item: PlateItem) => {
    try {
      if (tg?.initData) {
        if (!item.id) throw new Error('Этот номер ещё не сохранён на сервере. Перезагрузи приложение.');
        const response = await gameApi<{ player: GamePlayer }>(tg.initData, 'sell_plate', { id: item.id });
        setBalance(Number(response.player.coins));
        setXp(Number(response.player.xp));
        setLevel(Number(response.player.level));
        setAchievements(response.player.achievements || {});
      } else setBalance((value) => value + item.reward);
      setGaragePlates((rows) => rows.filter((row) => row.id !== item.id || row.plate !== item.plate));
      showSaleNotice(item.plate);
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Не удалось продать номер', 'error');
    }
  }, [tg, persistProgress, showSaleNotice, pushToast]);

  const plate = plates[0] ?? 'А777АА 77';
  const plateSymbols = isRolling ? rollingSymbols : plate.replace(/\s/g, '').slice(0, 6).split('');
  const plateBonuses = isRolling ? [] : getPlateBonuses(plate);
  const plateMultiplier = plateBonuses.reduce((total, bonus) => total * bonus.multiplier, 1);
  // dropReward already includes plate, region and kind multipliers.
  // Keep the multiplier for its separate UI label, but never multiply the price twice.
  const finalReward = dropReward;
  const rarityInfo = RARITIES[dropRarity];
  const region = selectedRegion === '*' ? (plates[0]?.trim().split(/\s+/).pop() || '—') : selectedRegion;

  const topItems: {id:TopTab;label:string;icon:string}[] = [
    {id:'numbers',label:'Номера',icon:'▤'}, {id:'cars',label:'Машины',icon:'🚘'},
    {id:'shop',label:'Магазин',icon:'⭐'}, {id:'season',label:'Достижения',icon:'🏆'}
  ];
  const bottomItems: {id:BottomTab;label:string;icon:string}[] = [
    {id:'play',label:'Играть',icon:'▷'}, {id:'garage',label:'Гараж',icon:'⌂'},
    {id:'market',label:'Рынок',icon:'▣'}, {id:'friends',label:'Друзья',icon:'♧'},
    {id:'more',label:'Ещё',icon:'•••'}
  ];

  const renderTopPage = () => {
    if (topTab === 'numbers') return (
      <>
        <button className="daily-lottery" disabled={claimingBonus !== null || (bonusCooldowns.daily_bonus !== null && new Date(bonusCooldowns.daily_bonus).getTime() > bonusClock)} onClick={() => void claimBonus('daily_bonus')}>🎁 <span><b>Ежедневный вход · +50 000 монет</b><small>{bonusCooldowns.daily_bonus && new Date(bonusCooldowns.daily_bonus).getTime() > bonusClock ? 'До следующей награды: ' + formatBonusCountdown(new Date(bonusCooldowns.daily_bonus).getTime() - bonusClock) : 'Награда доступна — забирай!'}</small></span><strong className="bonus-claim-label">{claimingBonus === 'daily_bonus' ? 'ЗАГРУЗКА…' : bonusCooldowns.daily_bonus && new Date(bonusCooldowns.daily_bonus).getTime() > bonusClock ? formatBonusCountdown(new Date(bonusCooldowns.daily_bonus).getTime() - bonusClock) : 'ЗАБРАТЬ'}</strong></button>
        <button className="luck-banner" disabled={claimingBonus !== null || (bonusCooldowns.four_hour_bonus !== null && new Date(bonusCooldowns.four_hour_bonus).getTime() > bonusClock)} onClick={() => void claimBonus('four_hour_bonus')}>🪙 <span><b>Бонус каждые 4 часа · +150 000 монет</b><small>{bonusCooldowns.four_hour_bonus && new Date(bonusCooldowns.four_hour_bonus).getTime() > bonusClock ? 'До следующей награды: ' + formatBonusCountdown(new Date(bonusCooldowns.four_hour_bonus).getTime() - bonusClock) : 'Награда доступна — забирай!'}</small></span><strong className="bonus-claim-label">{claimingBonus === 'four_hour_bonus' ? 'ЗАГРУЗКА…' : bonusCooldowns.four_hour_bonus && new Date(bonusCooldowns.four_hour_bonus).getTime() > bonusClock ? formatBonusCountdown(new Date(bonusCooldowns.four_hour_bonus).getTime() - bonusClock) : 'ЗАБРАТЬ'}</strong></button>
                <button className="daily-lottery" onClick={() => pushToast('Лотерея дня скоро начнётся!')}>🎟️ <span><b>Лотерея дня · <em>идёт сейчас</em></b><small>Банк 0 ⭐ · до розыгрыша 08:37:37 · билет 29 ⭐</small></span><strong>›</strong></button>
        <button className={`luck-banner luck-x5-banner ${luckActive ? 'is-active' : ''}`} onClick={() => { if (luckActive) { setLuckUntil(null); pushToast('Удача ×5 отключена'); } else { setLuckUntil(Date.now() + 3600000); pushToast('Удача ×5 активирована на 1 час'); } }}>🎁 <span><b>🍀 Удача x5 БЕСПЛАТНО</b><small>{luckActive ? 'Осталось: ' + formatBonusCountdown((luckUntil ?? bonusClock) - bonusClock) : 'Нажми, чтобы активировать на 1 час'}</small></span><strong>{luckActive ? formatBonusCountdown((luckUntil ?? bonusClock) - bonusClock) : 'ЗАБРАТЬ'}</strong></button>
        <button className="hunt-banner" onClick={() => pushToast('Розыск — специальное игровое событие')}>🚨 <b>РОЗЫСК</b><span>{plate.replace(/\s/g,'')} {region}</span><strong>ПОЙМАТЬ ▸</strong></button>
        <div className={`rarity-progress rarity-${dropRarity} ${isRolling ? 'is-rolling' : 'is-revealed'}`}><span>{isRolling ? 'Номер определяется…' : rarityInfo.name}</span><b>{isRolling ? '•••' : `${finalReward.toLocaleString('ru-RU')} ₽`}</b><div><i/></div></div>
        <div className={`main-plate-card rarity-${dropRarity} ${isRolling ? 'is-rolling' : 'is-revealed'}`} role="button" tabIndex={0} aria-label="Открыть следующий номер" onClick={() => !isRolling && handleGenerate(1)} onKeyDown={(event) => { if (!isRolling && (event.key === 'Enter' || event.key === ' ')) handleGenerate(1); }}>
          <div className="main-plate">
            <div className={`main-plate-letters ${isRolling ? 'rolling' : ''}`}>{plateSymbols.map((symbol, index) => <span key={index} className={`plate-symbol ${isRolling ? 'is-spinning' : ''}`} style={{ animationDelay: `${index * 35}ms` }}>{symbol}</span>)}</div>
            <div className="main-plate-region"><b>{region}</b><small>RUS 🇷🇺</small></div>
          </div>
        </div>
        <div className="plate-bonus-list">
          {isRolling ? <div className="plate-bonus muted">Ищем комбинации…</div> : plateBonuses.length > 0 ? plateBonuses.map((bonus) => (
            <div className="plate-bonus" key={bonus.label}><span>{bonus.label}</span><b>×{bonus.multiplier.toLocaleString('ru-RU')}</b></div>
          )) : <div className="plate-bonus muted"><span>Особых комбинаций нет</span><b>×1</b></div>}
          <div className="plate-total-multiplier"><span>Общий множитель</span><b>×{plateMultiplier.toLocaleString('ru-RU', { maximumFractionDigits: 2 })}</b><small>Награда за номер: {finalReward.toLocaleString('ru-RU')} ₽</small></div>
        </div>
        <div className="plate-meta">Регион {region} · {region === '77' ? 'Москва' : 'Выбранный регион'}</div>
      </>
    );
    if (topTab === 'cars') return <div className="feature-page"><div className="feature-icon">🚘</div><h2>Машины</h2><p>Собирай автомобили и подбирай к ним красивые номера.</p><button className="gold-action" onClick={() => setBottomTab('garage')}>Открыть гараж</button></div>;
    if (topTab === 'shop') return <div className="feature-page"><div className="feature-icon">⭐</div><h2>Магазин</h2><p>Игровые предметы, оформление и бонусы.</p><div className="coming-soon">Раздел магазина подключается</div></div>;
    const achievementItems = [
      { id: 'first_roll', icon: '🎲', title: 'Первый номер', description: 'Открой первый номер · награда 10 000 монет' },
      { id: 'collector_10', icon: '🔟', title: 'Коллекционер', description: 'Сгенерируй 10 номеров · награда 25 000 монет' },
      { id: 'collector_100', icon: '💯', title: 'Фанат номеров', description: 'Сгенерируй 100 номеров · награда 100 000 монет' },
      { id: 'rare_find', icon: '💎', title: 'Редкая находка', description: 'Найди редкий номер или выше · награда 15 000 монет' },
      { id: 'epic_find', icon: '🌟', title: 'Эпическая удача', description: 'Найди эпический номер или выше · награда 50 000 монет' },
      { id: 'legendary_find', icon: '👑', title: 'Легенда', description: 'Найди легендарный номер или выше · награда 150 000 монет' },
      { id: 'mythic_find', icon: '🔥', title: 'Миф', description: 'Найди мифический номер · награда 500 000 монет' },
      { id: 'millionaire', icon: '💰', title: 'Миллионер', description: 'Накопи 1 000 000 ₽ · награда 100 000 монет' },
      { id: 'level_5', icon: '🏅', title: 'Пятый уровень', description: 'Достигни 5 уровня · награда 50 000 монет' },
      { id: 'garage_10', icon: '🚘', title: 'Своя коллекция', description: 'Сохрани 10 номеров · награда 30 000 монет' },
    ];
    return <div className="feature-page season-page"><div className="feature-icon">🏆</div><h2>Достижения</h2><p>Твой прогресс: уровень {level}, {xp} XP · за каждый новый уровень +25 000 монет</p><div className="xp-progress"><div><span>Опыт до следующего уровня</span><b>{xp % 100}/100 XP</b></div><i><span style={{ width: (xp % 100) + '%' }} /></i></div><div className="achievement-grid">{achievementItems.map((item) => <div key={item.id} className={achievements[item.id] ? 'achievement-card unlocked' : 'achievement-card'}><span>{item.icon}</span><div><b>{item.title}</b><small>{item.description}</small></div><strong>{achievements[item.id] ? '✓' : '🔒'}</strong></div>)}</div></div>;
  };

  return (
    <div className="app reference-app">
      <header className="game-topbar">
        <button className="menu-circle" onClick={() => setBottomTab('more')}>☰<i/></button>
        <div className="level-pill" title={xp + ' XP'}><b>Ур. {level}</b><span><i style={{ width: (xp % 100) + '%' }}/></span></div>
        <div className="clover-pill">🍀 <b>99</b></div>
        <div className="balance"><small>Баланс ›</small><b>{balance.toLocaleString('ru-RU')} ₽</b>{saleNotice && <span className="sale-notice">{saleNotice}</span>}</div>
      </header>
      <nav className="top-game-tabs">
        {topItems.map(item => <button key={item.id} className={topTab===item.id?'selected '+item.id:''} onClick={() => {setTopTab(item.id);setBottomTab('play')}}><span>{item.icon}</span>{item.label}</button>)}
      </nav>
      <div className="event-pills">
        <button onClick={() => setEventInfo('Итоги 2026')}>🎁 Итоги 2026</button>
        <button onClick={() => setEventInfo('До Нового года — 14 дней')}>🎄 14 дней до НГ</button>
      </div>
      <div className="event-caption">{eventInfo}</div>

      {bottomTab === 'play' ? renderTopPage() : (
        <section className="bottom-page">
          {bottomTab === 'garage' ? <><h2>🚗 Гараж</h2><section className="saved-numbers-section garage-saved-numbers"><div className="saved-numbers-heading"><h3>Мои номера</h3><b>{garagePlates.length}</b></div>{garagePlates.length === 0 ? <div className="saved-numbers-empty">Сохраняй редкие номера после генерации — они появятся здесь.</div> : <div className="saved-numbers-list">{garagePlates.map((item, index) => <div className="saved-number-row" key={(item.id ?? item.plate) + '-' + index}><div className="saved-number-copy"><strong>{item.plate}</strong><small>{RARITIES[item.rarity].name}</small></div><b>{item.reward.toLocaleString('ru-RU')} ₽</b><button onClick={() => void sellSavedPlate(item)}>Продать</button></div>)}</div>}</section><div className="coming-soon">Раздел автомобилей скоро появится.</div></> :
          bottomTab === 'market' ? <><h2>▣ Рынок</h2><p>Обменивайся и следи за предложениями игроков.</p><div className="coming-soon">Рынок скоро откроется</div></> :
          bottomTab === 'friends' ? <><h2>♧ Друзья</h2><p>Приглашай друзей и получай игровые бонусы.</p><button className="gold-action" onClick={() => pushToast('Приглашение друзей скоро станет доступно')}>Пригласить друзей</button></> :
          <><h2>••• Ещё</h2><button className="more-row" onClick={() => {setBottomTab('play');setTopTab('numbers')}}>🎰 Играть</button><button className="more-row" onClick={() => setBottomTab('garage')}>🚗 Гараж</button><button className="more-row" onClick={() => setBottomTab('market')}>▣ Рынок</button><button className="more-row" onClick={() => setBottomTab('friends')}>♧ Друзья</button><button className="more-row" onClick={() => pushToast('Настройки скоро появятся')}>⚙️ Настройки</button></>}
        </section>
      )}

      {bottomTab === 'play' && topTab === 'numbers' && (
        <div className="bottom-roll-dock">
          <div className="game-controls">
            <button onClick={() => setCountryModalOpen(true)}>{COUNTRIES.find((x)=>x.code===selectedCountry)?.flag} {COUNTRIES.find((x)=>x.code===selectedCountry)?.name} <span>{PLATE_KINDS.find((x)=>x.id===selectedKind)?.name}⌄</span></button>
            <button onClick={() => setBetModalOpen(true)}>Ставка {BET_TIERS.find((tier) => tier.rarity === selectedTier)?.multiplier ?? '×1'}⌄</button>
            <button onClick={() => setBatch(batch === 1 ? 5 : batch === 5 ? 10 : 1)}>{batch}×</button>
          </div>
          <button className="roll-now-button" disabled={isRolling} onClick={() => handleGenerate(batch)}>
            {isRolling ? `Открываем ${batch}…` : `Открыть ${batch}× · ${(BET_TIERS.find((tier) => tier.rarity === selectedTier)?.cost ?? 0).toLocaleString('ru-RU')} ₽/шт.`}
            <span>{((BET_TIERS.find((tier) => tier.rarity === selectedTier)?.cost ?? 0) * batch).toLocaleString('ru-RU')} ₽ всего</span>
          </button>
        </div>
      )}
      <nav className="bottom-game-nav">
        {bottomItems.map(item=><button key={item.id} className={bottomTab===item.id?'active':''} onClick={()=>setBottomTab(item.id)}><span>{item.icon}</span><b>{item.label}</b></button>)}
      </nav>
      {batchSummaryOpen && batchResults.length > 0 && (
        <div className="batch-summary-backdrop">
          <section className="batch-summary" role="dialog" aria-modal="true">
            <h2>{batchResults.length} бросков</h2>
            <p>Лучший: <b>{batchResults.reduce((best,row)=>row.reward>best.reward?row:best,batchResults[0]).rarity === 'common' ? 'Обычный' : RARITIES[batchResults.reduce((best,row)=>row.reward>best.reward?row:best,batchResults[0]).rarity].name}</b> · {Math.max(...batchResults.map((row)=>row.reward)).toLocaleString('ru-RU')} ₽</p>
            <div className="batch-summary-list">
              {batchResults.map((row,index)=>(
                <div className="batch-summary-row" key={index}>
                  <strong className="batch-summary-plate">{row.plate.replace(/\s/g,'')} {region}</strong>
                  <span><b>{RARITIES[row.rarity].name}</b><small>{row.status === 'sold' ? 'автоматически продан' : row.status === 'garage' ? 'в гараже' : 'выбери действие'}</small></span>
                  <div className="batch-result-actions"><strong>{row.reward.toLocaleString('ru-RU')} ₽</strong>{row.status === 'pending' && <><button onClick={()=>sellResult(row.plate)}>Продать</button><button onClick={()=>keepResult(row.plate)}>В гараж</button></>}</div>
                </div>
              ))}
            </div>
            <div className="batch-summary-total">Автопродажа <b>{batchResults.filter((row)=>row.status==='sold').reduce((sum,row)=>sum+row.reward,0).toLocaleString('ru-RU')} ₽</b></div>
            <button className="batch-summary-close" onClick={()=>setBatchSummaryOpen(false)}>Отлично</button>
          </section>
        </div>
      )}
      {countryModalOpen && <div className="selector-backdrop" onClick={()=>setCountryModalOpen(false)}><section className="selector-sheet country-sheet" onClick={e=>e.stopPropagation()}><div className="sheet-handle"/><h2>Какие номера крутить</h2><p>У каждой страны свой кошелёк</p><div className="country-grid">{COUNTRIES.map(x=><button key={x.code} disabled={!x.enabled} className={selectedCountry===x.code?'chosen':''} onClick={()=>{setSelectedCountry(x.code);setCountryModalOpen(false);setKindModalOpen(true);}}>{x.flag} {x.name}{!x.enabled&&<small>Скоро</small>}</button>)}</div><p className="selector-note">Иностранные форматы подключаются отдельно. Сейчас доступна генерация российских номеров.</p></section></div>}
      {kindModalOpen && <div className="selector-backdrop" onClick={()=>setKindModalOpen(false)}><section className="selector-sheet" onClick={e=>e.stopPropagation()}><div className="sheet-handle"/><h2>Тип номера</h2><div className="kind-list">{PLATE_KINDS.map(x=><button key={x.id} className={selectedKind===x.id?'chosen':''} onClick={()=>{setSelectedKind(x.id);setKindModalOpen(false);}}><span className="kind-plate-preview">{x.sample}</span><span><b>{x.name}</b><small>{x.sample}</small></span>{selectedKind===x.id&&<i>✓</i>}</button>)}</div><button className="region-entry" onClick={()=>{setKindModalOpen(false);setRegionModalOpen(true);}}>📍 Регион: {selectedRegion} <span>›</span></button></section></div>}
      {regionModalOpen && <div className="selector-backdrop" onClick={()=>setRegionModalOpen(false)}><section className="selector-sheet region-sheet" onClick={e=>e.stopPropagation()}><div className="sheet-handle"/><h2>Регион</h2><p>Номера выпадут только выбранного региона. Цена зависит от коэффициента.</p><input className="region-search" value={regionSearch} onChange={e=>setRegionSearch(e.target.value)} placeholder="Код или название: 77, Татарстан…"/><div className="region-options"><button className={selectedRegion==='*'?'chosen':''} onClick={()=>{setSelectedRegion('*');setRegionModalOpen(false);}}><b>🎲</b><span><strong>Любой регион</strong><small>Обычная цена</small></span><em>×1</em></button>{REGIONS.filter(x=>(x.code+' '+x.name).toLowerCase().includes(regionSearch.toLowerCase())).map(x=><button key={x.code} className={selectedRegion===x.code?'chosen':''} onClick={()=>{setSelectedRegion(x.code);setRegionModalOpen(false);}}><b>{x.code}</b><span><strong>{x.name}</strong></span><em>×{x.multiplier.toLocaleString('ru-RU')}</em></button>)}</div><small className="wallet-note">Кошелёк: {balance.toLocaleString('ru-RU')} ₽</small></section></div>}
      {betModalOpen && (
        <div className="bet-modal-backdrop" onClick={() => setBetModalOpen(false)}>
          <section className="bet-modal" role="dialog" aria-modal="true" aria-labelledby="bet-modal-title" onClick={(event) => event.stopPropagation()}>
            <button className="bet-modal-close" onClick={() => setBetModalOpen(false)} aria-label="Закрыть">×</button>
            <h2 id="bet-modal-title">Ставка</h2>
            <p className="bet-modal-intro">Чем дороже крутка — тем выше гарантированная редкость. Выбери уровень, чтобы открыть номер не ниже указанной редкости.</p>
            <div className="bet-tier-list">
              {BET_TIERS.map((tier) => (
                <button key={tier.rarity} className={`bet-tier rarity-${tier.rarity} ${selectedTier === tier.rarity ? 'selected' : ''}`} onClick={() => { setSelectedTier(tier.rarity); setBetModalOpen(false); pushToast(`Выбрана ставка: ${tier.title}`, "success"); }}>
                  <span className="bet-tier-copy"><b>{tier.title}</b><small>{tier.subtitle} · шанс {RARITY_WEIGHTS.find((item) => item.rarity === tier.rarity)?.chance} · {tier.multiplier} к цене</small></span>
                  <strong>{tier.cost.toLocaleString('ru-RU')} ₽</strong>
                  {selectedTier === tier.rarity && <i>✓</i>}
                </button>
              ))}
            </div>
            <div className="bet-modal-footer">
              <span>Баланс: <b>{balance.toLocaleString('ru-RU')} ₽</b></span>
              <p>Выбери уровень — окно закроется, а ставка сохранится. Стоимость будет списываться при каждом открытии номера.</p>
              <small className="bet-selected-note">Сейчас выбрано: {BET_TIERS.find((tier) => tier.rarity === selectedTier)?.title}</small>
            </div>
          </section>
        </div>
      )}
      <Toast toasts={toasts}/>
    </div>
  );
}

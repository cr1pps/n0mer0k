import { useCallback, useEffect, useRef, useState } from 'react';
import type { ToastMessage } from './types';
import { useTelegram } from './hooks/useTelegram';
import { GameLoadingScreen } from './components/GameLoadingScreen';
import { Toast } from './components/Toast';
import { specialPlateBonuses, specialPlateExamples } from './lib/specialPlateBonuses';
import { StarsShop, equippedItem, shopStyles, vipActive, type ShopState } from './components/StarsShop';
import './styles/home.css';
import { MoreMenu } from './components/MoreMenu';
import { SeasonPage, PrestigePage, SeasonBanner } from './components/SeasonPage';
import { FriendsPage } from './components/Social';
import { BestPlateLeaderboard } from './components/BestPlateLeaderboard';
import { DailyThemeButton, type DailyTheme } from './components/DailyThemeButton';
import { LoginStreak, type StreakState } from './components/LoginStreak';
import { DailyMission } from './components/DailyMission';
import { PlateUpgrade } from './components/PlateUpgrade';
import { GaragePlate, getPlateDisplay } from './components/GaragePlate';
import { BatchResultsDialog } from './components/BatchResultsDialog';
import { AchievementsPage } from './components/AchievementsPage';
import { levelProgress } from './lib/levelProgress';
import { CarCollectionPreview } from './components/CarCollectionPreview';
import { Market, MarketSellButton } from './components/Market';
import './components/Market.css';
import { hapticImpact, hapticNotify } from './lib/telegram';
import { gameApi, type GamePlayer, type SavedPlate, type LuckProgress } from './lib/gameApi';
import { readPendingGeneration, startPendingGeneration, clearPendingGeneration, executePendingGeneration, GenerationRejected, fetchGenerationHistory, acknowledgeGeneration, type GenerationHistoryRow, type PendingGeneration } from './lib/pendingGeneration';
import './components/Market.css';

type Rarity = 'common' | 'uncommon' | 'rare' | 'superrare' | 'epic' | 'legendary' | 'mythic';
type SpinPrices = Record<Rarity, {cost: number; base: number}>;
const spinLabels: Record<Rarity,string> = {
  common: 'Обычные', uncommon: 'Необычные', rare: 'Редкие', superrare: 'Сверхредкие',
  epic: 'Эпические', legendary: 'Легендарные', mythic: 'Мифические',
};
function formatDelta(amount: number) {
  return (amount > 0 ? '+' : amount < 0 ? '−' : '') + Math.abs(amount).toLocaleString('ru-RU') + ' ₽';
}
type PlateBonus = { label: string; multiplier: number };

const RARITIES: Record<Rarity, { name: string; reward: number }> = {
  common: { name: 'Обычный', reward: 500 },
  uncommon: { name: 'Необычный', reward: 1500 },
  rare: { name: 'Редкий', reward: 5000 },
  superrare: { name: 'Сверхредкий', reward: 15000 },
  epic: { name: 'Эпический', reward: 50000 },
  legendary: { name: 'Легендарный', reward: 250000 },
  mythic: { name: 'Мифический', reward: 1000000 },
};

// Regional game catalogue. Multiple registration codes can belong to one region.
const specialByRegion = new Map<string,string[]>();
for (const [codes,series] of [
  ['10', 'ТТТ'],
  ['11', 'ТТТ'],
  ['14', 'ААА ОКО'],
  ['18', 'ААА'],
  ['29', 'РРР'],
  ['35', 'АОО'],
  ['39', 'ААЕ РРР'],
  ['40', 'ААА'],
  ['43', 'АКО'],
  ['45', 'ТТТ'],
  ['53', 'ААА'],
  ['57', 'АОО'],
  ['62', 'АРО'],
  ['69', 'АТВ АТО ССС'],
  ['70', 'АТО ОТО'],
  ['71', 'ЕКХ ООО ТТТ'],
  ['95', 'КРА ААА ЕЕЕ КАР ККР ООО РАМ РЕО УУУ ХОС'],
  ['77 97 99 177 197 199 777 797 799 977 997', 'АММ АМО АМР ЕКХ ЕРЕ МОО СОО ССС ХКХ КМР МММ ООО СКР АКР АОО АРМ АТК ВКР ВМР ВОО ЕКР ЕОО ККК ККР ККХ КММ КОО ММР ОМО ОМР ОСС РМР САС СМЕ ТМР УМР УСУ'],
  ['50 90 150 190 250 550 750 790', 'АММ АМО АМР ЕАН МММ ММР УТО'],
  ['78 98 178 198 778', 'ААА НВВ ОКО ООО ОСА МММ ОКС ВВВ ОВО ОМР ООА ООН ООС ОРР ОСК ОСМ ОТТ'],
  ['47 147', 'ОАО ОМО ООА'],
  ['22 122', 'ООО'],
  ['02 102 702', 'ААА УУУ АММ РКС РОО СКС ССС'],
  ['31 131', 'ААА'],
  ['33 133', 'АВО'],
  ['34 134', 'ААА ААМ РАА УУУ'],
  ['36 136', 'ААА ВОА МММ ХХХ'],
  ['38 138', 'ААА'],
  ['08', 'ААА ООО'],
  ['23 93 123 193 323', 'ААВ ААС АСК КАА ККК МОС РРР ССМ ССС'],
  ['24 124 224', 'КРК МКК АОО ВСР РКК'],
  ['42 142', 'АКО ООО РРР СКК ТТТ'],
  ['52 152 252', 'ААА ННН ООО РРР СНМ ТКА ТТТ ССС'],
  ['54 154', 'АНО ННН ООО ВВВ АСК НСО'],
  ['59 159', 'АМР МММ ООО'],
  ['25 125', 'ААА ЕЕЕ МВК МММ ННН ООО ССС ТТТ МОО'],
  ['04', 'ООО'],
  ['61 161 761', 'АРО РОС ААА ККК ННН'],
  ['63 163 763', 'ААР РАА'],
  ['64 164', 'АСА РРР'],
  ['66 96 166 196', 'ААА ЕАА ОСВ РРР'],
  ['26 126', 'ТТТ'],
  ['16 116 716', 'ВТМ ОАА НРО НРС ТОС ВКМ ВОВ ВРМ МММ МРТ РОА РСК'],
  ['72 172', 'АТО РТО ААА ВСС'],
  ['74 174 774', 'ООО РРР УУУ'],
]) {
  const values = series.split(' ');
  for (const code of codes.split(' ')) specialByRegion.set(code,values);
}
const specialCount = Array.from(specialByRegion.values()).reduce((n,list)=>n+list.length,0);
function regionalSeries(value:string,kind:PlateKind) {
  if(kind!=='civilian') return '';
  const match=/^([АВЕКМНОРСТУХ])\d{3}([АВЕКМНОРСТУХ]{2})\s+(\d{2,3})$/.exec(value.trim());
  if(!match) return '';
  const code=match[1]+match[2];
  return specialByRegion.get(match[3])?.includes(code) ? code+' '+match[3] : '';
}

function getPlateBonuses(plateValue: string, kind: PlateKind = 'civilian'): PlateBonus[] {
  const {body, region} = getPlateDisplay(plateValue,kind);
  if(kind!=='civilian')return specialPlateBonuses(body,kind);
  const d = body.replace(/[^0-9]/g,'');
  const l = body.replace(/[^АВЕКМНОРСТУХ]/g,'');
  const pair = l+d;
  const bonuses: PlateBonus[] = [];
  if (/^([0-9])\1\1\1$/.test(d)) bonuses.push({label:'Четыре одинаковые цифры',multiplier:5});
  else if (/([0-9]).*\1.*\1/.test(d)) bonuses.push({label:'Три одинаковые цифры',multiplier:3});
  else if (/([0-9]).*\1/.test(d)) bonuses.push({label:'Две одинаковые цифры',multiplier:1.5});
  if (/^(.)\1\1$/.test(l)) bonuses.push({label:'Три одинаковые буквы',multiplier:4});
  else if (/(.).*\1/.test(l)) bonuses.push({label:'Две одинаковые буквы',multiplier:1.8});
  if (/^([0-9])([0-9])\2?\1$/.test(d)) bonuses.push({label:'Цифровой палиндром',multiplier:2.5});
  if (/^(.).\1$/.test(l)) bonuses.push({label:'Буквенный палиндром',multiplier:1.8});
  if (/^0[0-9]{2,3}$/.test(d)) bonuses.push({label:'Ведущий ноль',multiplier:2});
  if (/^(123|234|345|456|567|678|789|987|876|765|654|543|432|321)$/.test(d)) bonuses.push({label:'Цифры по порядку',multiplier:6.25});
  if (/^(012|210|0123|1234|2345|3456|4567|5678|6789|9876|8765|7654|6543|5432|4321|3210)$/.test(d)) bonuses.push({label:'Цифры по порядку',multiplier:2.5});
  if (/^(024|135|246|357|468|579|975|864|753|642|531|420)$/.test(d)) bonuses.push({label:'Шаг через цифру',multiplier:1.6});
  if (/^(001|007|010|050|070|[1-9]00|[1-9]000|999)$/.test(d)) bonuses.push({label:'Коллекционное число',multiplier:2.2});
  if (/^(007|[1235789]00)$/.test(d)) bonuses.push({label:'Автомобильный VIP-номер',multiplier:2.5});
  if (/^[1-9]00$/.test(d)) bonuses.push({label:'Круглая сотня',multiplier:1.8});
  if (/^([1-9])0\1$/.test(d)) bonuses.push({label:'Зеркало с нулём',multiplier:2.5});
  if (/^(19[0-9]{2}|20[0-2][0-9])$/.test(d)) bonuses.push({label:'Номер как год',multiplier:2});
  if (/^(АМР|ЕКХ|САС|ССС|ООО|ААА|МММ|ХХХ|ВВВ|ТТТ|ААМ)$/.test(l)) bonuses.push({label:'Особая серия',multiplier:2});
  if (/^(АМР|ЕКХ|ХКХ|СКР)$/.test(l)) bonuses.push({label:'Престижная серия',multiplier:3.5});
  if (/^(АОО|ВОО|МОО|ЕОО|КОО|НОО|ТОО|УОО|ХОО|СОО|РМР|КМР)$/.test(l)) bonuses.push({label:'Редкая серия',multiplier:2.5});
  if (/^(ААА|ВВВ|ЕЕЕ|ККК|МММ|ННН|ООО|РРР|ССС|ТТТ|УУУ|ХХХ|ВОВ|АВА|КОК|ТАТ|ХАХ)$/.test(l)) bonuses.push({label:'Коллекционные буквы',multiplier:2.5});
  if (/^(ВАУ|МУР)$/.test(l)) bonuses.push({label:'Визуальная серия',multiplier:2.5});
  if (/^(ВВВ888|ТТТ777|ООО000|ААА444)$/.test(pair)) bonuses.push({label:'Идеальное совпадение',multiplier:2});
  if (/^[АВЕКМНОРСТУХ]*В[АВЕКМНОРСТУХ]*[0-9]*8|^[АВЕКМНОРСТУХ]*Т[АВЕКМНОРСТУХ]*[0-9]*7|^[АВЕКМНОРСТУХ]*О[АВЕКМНОРСТУХ]*[0-9]*0|^[АВЕКМНОРСТУХ]*А[АВЕКМНОРСТУХ]*[0-9]*4/.test(pair)) bonuses.push({label:'Похожие буквы и цифры',multiplier:1.5});
  if (/^(.)(.)\1\2$/.test(d) && d[0]!==d[1]) bonuses.push({label:'Повтор пары',multiplier:2});
  if (/^(.)\1(.)\2$/.test(d) && d[0]!==d[3]) bonuses.push({label:'Две пары',multiplier:1.8});
  if (/^(.).\1$/.test(d) && /^(.).\1$/.test(l) && l[0]!==l[1] && d[0]!==d[1]) bonuses.push({label:'Двойное зеркало',multiplier:2});
  if (d.length>=3 && !!region && d.slice(-2)===region.slice(-2)) bonuses.push({label:'Концовка как у региона',multiplier:2.5});
  if (/^(АВТ|АВК|АВР|ВЕК|ВЕР|ВЕТ|ЕКР|ЕВК|КАР|КАТ|КЕР|КРТ)$/.test(l)) bonuses.push({label:'Клубная серия',multiplier:1.55});
  if (/^(МАК|МАТ|МЕК|МЕР|МТК|МТР|МХР|РАТ|РЕТ|РКТ|РМК|РТР)$/.test(l)) bonuses.push({label:'Спортивная серия',multiplier:1.7});
  if (/^(СВР|СВТ|СЕК|СЕТ|СКТ|СТА|СТК|СТР|ТВР|ТЕК|ТЕР|ТРК)$/.test(l)) bonuses.push({label:'Городская серия',multiplier:1.5});
  if (/^(АХР|ВХР|ЕХР|КХР|МХК|НХР|ОХР|РХК|СХР|ТХР|УХР|ХРТ)$/.test(l)) bonuses.push({label:'Эксклюзивная игровая серия',multiplier:2});
  if (/^(101|202|303|404|505|606|707|808|909)$/.test(d)) bonuses.push({label:'Чёткий рисунок',multiplier:1.45});
  if (/^(112|223|334|445|556|667|778|889|990|221|332|443|554|665|776|887|998|009)$/.test(d)) bonuses.push({label:'Двойной шаг',multiplier:1.5});
  if (/^(011|022|033|044|055|066|077|088|099|110|220|330|440|550|660|770|880|990)$/.test(d)) bonuses.push({label:'Код коллекционера',multiplier:1.6});
  if (/^(013|014|017|021|025|027|031|042|047|052|069|071|073|081|091)$/.test(d)) bonuses.push({label:'Любимое число',multiplier:1.45});
  return bonuses.sort((a,b)=>b.multiplier-a.multiplier);
}

type PlateKind='civilian'|'taxi'|'police'|'military'|'diplomatic'|'motorcycle'|'trailer'|'transit'|'scooter'|'courier'|'tractor'|'soviet';


const PLATE_KINDS:Array<{id:PlateKind;name:string;sample:string}>=[
{id:'civilian',name:'Гражданский',sample:'А123АА 77'},{id:'taxi',name:'Такси',sample:'АА 123 77'},{id:'police',name:'Полиция',sample:'А 1234 77'},{id:'military',name:'Военный',sample:'1234 АА 77'},{id:'diplomatic',name:'Дипломатический',sample:'222 CD 0 77'},{id:'motorcycle',name:'Мотоцикл',sample:'1234 АА 77'},{id:'trailer',name:'Прицеп',sample:'АА 1234 77'},{id:'transit',name:'Транзитный',sample:'Т 123 АА 77'},{id:'scooter',name:'Самокат курьера',sample:'🛴 • 123АА'},{id:'courier',name:'Рюкзак курьера',sample:'🎒 • 123АА'},{id:'tractor',name:'Тракторный',sample:'1234 АА 77'},{id:'soviet',name:'Советский',sample:'А 001 АА 77'}];
const COUNTRIES=[{flag:'🇷🇺',name:'Россия',code:'RU',enabled:true},{flag:'🇧🇾',name:'Беларусь',code:'BY'},{flag:'🇰🇿',name:'Казахстан',code:'KZ'},{flag:'🇦🇪',name:'ОАЭ',code:'AE'},{flag:'🇦🇧',name:'Абхазия',code:'AB'},{flag:'🇺🇦',name:'Украина',code:'UA'},{flag:'🇩🇪',name:'Германия',code:'DE'},{flag:'🇦🇿',name:'Азербайджан',code:'AZ'},{flag:'🇦🇲',name:'Армения',code:'AM'},{flag:'🇬🇪',name:'Грузия',code:'GE'},{flag:'🇺🇸',name:'США',code:'US'},{flag:'🇺🇿',name:'Узбекистан',code:'UZ'},{flag:'🇬🇧',name:'Великобритания',code:'GB'},{flag:'🇨🇳',name:'Китай',code:'CN'},{flag:'🇹🇷',name:'Турция',code:'TR'},{flag:'🇰🇬',name:'Киргизия',code:'KG'}];
const REGIONS:Array<{code:string;name:string;multiplier:number}>=[{code:'01',name:'Республика Адыгея',multiplier:1.3},{code:'02',name:'Республика Башкортостан',multiplier:1.2},{code:'03',name:'Республика Бурятия',multiplier:1},{code:'04',name:'Республика Алтай',multiplier:1},{code:'05',name:'Республика Дагестан',multiplier:1},{code:'06',name:'Республика Ингушетия',multiplier:1},{code:'07',name:'Кабардино-Балкарская Республика',multiplier:1},{code:'08',name:'Республика Калмыкия',multiplier:1},{code:'09',name:'Карачаево-Черкесская Республика',multiplier:1},{code:'10',name:'Республика Карелия',multiplier:1},{code:'11',name:'Республика Коми',multiplier:1},{code:'12',name:'Республика Марий Эл',multiplier:1},{code:'13',name:'Республика Мордовия',multiplier:1},{code:'14',name:'Республика Саха (Якутия)',multiplier:1},{code:'15',name:'Республика Северная Осетия — Алания',multiplier:1},{code:'16',name:'Республика Татарстан',multiplier:1.2},{code:'17',name:'Республика Тыва',multiplier:1},{code:'18',name:'Удмуртская Республика',multiplier:1},{code:'19',name:'Республика Хакасия',multiplier:1},{code:'21',name:'Чувашская Республика',multiplier:1},{code:'22',name:'Алтайский край',multiplier:1},{code:'23',name:'Краснодарский край',multiplier:1.2},{code:'24',name:'Красноярский край',multiplier:1.2},{code:'25',name:'Приморский край',multiplier:1},{code:'26',name:'Ставропольский край',multiplier:1},{code:'27',name:'Хабаровский край',multiplier:1},{code:'28',name:'Амурская область',multiplier:1},{code:'29',name:'Архангельская область',multiplier:1},{code:'30',name:'Астраханская область',multiplier:1},{code:'31',name:'Белгородская область',multiplier:1},{code:'32',name:'Брянская область',multiplier:1},{code:'33',name:'Владимирская область',multiplier:1},{code:'34',name:'Волгоградская область',multiplier:1},{code:'35',name:'Вологодская область',multiplier:1},{code:'36',name:'Воронежская область',multiplier:1},{code:'37',name:'Ивановская область',multiplier:1},{code:'38',name:'Иркутская область',multiplier:1},{code:'39',name:'Калининградская область',multiplier:1},{code:'40',name:'Калужская область',multiplier:1},{code:'41',name:'Камчатский край',multiplier:1},{code:'42',name:'Кемеровская область — Кузбасс',multiplier:1},{code:'43',name:'Кировская область',multiplier:1},{code:'44',name:'Костромская область',multiplier:1},{code:'45',name:'Курганская область',multiplier:1},{code:'46',name:'Курская область',multiplier:1},{code:'47',name:'Ленинградская область',multiplier:1},{code:'48',name:'Липецкая область',multiplier:1},{code:'49',name:'Магаданская область',multiplier:1},{code:'50',name:'Московская область',multiplier:1.2},{code:'51',name:'Мурманская область',multiplier:1},{code:'52',name:'Нижегородская область',multiplier:1.2},{code:'53',name:'Новгородская область',multiplier:1},{code:'54',name:'Новосибирская область',multiplier:3},{code:'55',name:'Омская область',multiplier:1},{code:'56',name:'Оренбургская область',multiplier:1},{code:'57',name:'Орловская область',multiplier:1},{code:'58',name:'Пензенская область',multiplier:1},{code:'59',name:'Пермский край',multiplier:1},{code:'60',name:'Псковская область',multiplier:1},{code:'61',name:'Ростовская область',multiplier:1.2},{code:'62',name:'Рязанская область',multiplier:1},{code:'63',name:'Самарская область',multiplier:1},{code:'64',name:'Саратовская область',multiplier:1},{code:'65',name:'Сахалинская область',multiplier:1},{code:'66',name:'Свердловская область',multiplier:1.3},{code:'67',name:'Смоленская область',multiplier:1},{code:'68',name:'Тамбовская область',multiplier:1},{code:'69',name:'Тверская область',multiplier:1},{code:'70',name:'Томская область',multiplier:1},{code:'71',name:'Тульская область',multiplier:1},{code:'72',name:'Тюменская область',multiplier:1},{code:'73',name:'Ульяновская область',multiplier:1},{code:'74',name:'Челябинская область',multiplier:1},{code:'75',name:'Забайкальский край',multiplier:1},{code:'76',name:'Ярославская область',multiplier:1},{code:'77',name:'Москва',multiplier:2.3},{code:'78',name:'Санкт-Петербург',multiplier:1.4},{code:'79',name:'Еврейская автономная область',multiplier:1},{code:'80',name:'Донецкая Народная Республика',multiplier:1},{code:'81',name:'Луганская Народная Республика',multiplier:1},{code:'82',name:'Республика Крым',multiplier:1},{code:'83',name:'Ненецкий автономный округ',multiplier:1},{code:'84',name:'Херсонская область',multiplier:1},{code:'85',name:'Запорожская область',multiplier:1},{code:'86',name:'Ханты-Мансийский автономный округ — Югра',multiplier:1.4},{code:'87',name:'Чукотский автономный округ',multiplier:1},{code:'89',name:'Ямало-Ненецкий автономный округ',multiplier:1.5},{code:'90',name:'Московская область',multiplier:1},{code:'92',name:'Севастополь',multiplier:1},{code:'93',name:'Краснодарский край',multiplier:1},{code:'94',name:'Байконур',multiplier:1},{code:'95',name:'Чеченская Республика',multiplier:1},{code:'96',name:'Свердловская область',multiplier:1},{code:'97',name:'Москва',multiplier:1.6},{code:'98',name:'Санкт-Петербург',multiplier:1},{code:'99',name:'Москва',multiplier:1.8},{code:'101',name:'Республика Адыгея',multiplier:1},{code:'102',name:'Республика Башкортостан',multiplier:1},{code:'105',name:'Республика Дагестан',multiplier:1},{code:'113',name:'Республика Мордовия',multiplier:1},{code:'116',name:'Республика Татарстан',multiplier:1},{code:'121',name:'Чувашская Республика',multiplier:1},{code:'122',name:'Алтайский край',multiplier:1},{code:'123',name:'Краснодарский край',multiplier:1},{code:'124',name:'Красноярский край',multiplier:1},{code:'125',name:'Приморский край',multiplier:1},{code:'126',name:'Ставропольский край',multiplier:1},{code:'131',name:'Белгородская область',multiplier:1},{code:'133',name:'Владимирская область',multiplier:1},{code:'134',name:'Волгоградская область',multiplier:1},{code:'136',name:'Воронежская область',multiplier:1},{code:'138',name:'Иркутская область',multiplier:1},{code:'142',name:'Кемеровская область — Кузбасс',multiplier:1},{code:'147',name:'Ленинградская область',multiplier:1},{code:'150',name:'Московская область',multiplier:1},{code:'152',name:'Нижегородская область',multiplier:1},{code:'154',name:'Новосибирская область',multiplier:1},{code:'155',name:'Омская область',multiplier:1},{code:'156',name:'Оренбургская область',multiplier:1},{code:'159',name:'Пермский край',multiplier:1},{code:'161',name:'Ростовская область',multiplier:1},{code:'163',name:'Самарская область',multiplier:1},{code:'164',name:'Саратовская область',multiplier:1},{code:'166',name:'Свердловская область',multiplier:1},{code:'172',name:'Тюменская область',multiplier:1},{code:'173',name:'Ульяновская область',multiplier:1},{code:'174',name:'Челябинская область',multiplier:1},{code:'177',name:'Москва',multiplier:1.6},{code:'178',name:'Санкт-Петербург',multiplier:1},{code:'180',name:'Донецкая Народная Республика',multiplier:1},{code:'181',name:'Луганская Народная Республика',multiplier:1},{code:'184',name:'Херсонская область',multiplier:1},{code:'185',name:'Запорожская область',multiplier:1},{code:'186',name:'Ханты-Мансийский автономный округ — Югра',multiplier:1},{code:'190',name:'Московская область',multiplier:1},{code:'193',name:'Краснодарский край',multiplier:1},{code:'196',name:'Свердловская область',multiplier:1},{code:'197',name:'Москва',multiplier:1},{code:'198',name:'Санкт-Петербург',multiplier:1},{code:'199',name:'Москва',multiplier:1},{code:'224',name:'Красноярский край',multiplier:1},{code:'250',name:'Московская область',multiplier:1},{code:'252',name:'Нижегородская область',multiplier:1},{code:'323',name:'Краснодарский край',multiplier:1},{code:'550',name:'Московская область',multiplier:1},{code:'702',name:'Республика Башкортостан',multiplier:1},{code:'716',name:'Республика Татарстан',multiplier:1},{code:'750',name:'Московская область',multiplier:1},{code:'761',name:'Ростовская область',multiplier:1},{code:'763',name:'Самарская область',multiplier:1},{code:'774',name:'Челябинская область',multiplier:1},{code:'777',name:'Москва',multiplier:2.3},{code:'778',name:'Санкт-Петербург',multiplier:1},{code:'790',name:'Московская область',multiplier:1},{code:'797',name:'Москва',multiplier:1},{code:'799',name:'Москва',multiplier:1},{code:'977',name:'Москва',multiplier:1},{code:'997',name:'Москва',multiplier:1}];
type BottomTab = 'play' | 'garage' | 'market' | 'friends' | 'more' | 'luck' | 'event' | 'settings' | 'shop' | 'achievements' | 'upgrade' | 'season' | 'prestige';
type TopTab = 'numbers' | 'cars';

function formatBonusCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const clock = [hours, minutes, seconds].map((value) => String(value).padStart(2, '0')).join(':');
  return days > 0 ? `${days}д ${clock}` : clock;
}


type NewYearDailyStatus = {
  current_day: string;
  day_index: number;
  event_active: boolean;
  streak: number;
  mini_event_streak: number;
  claimed_today: boolean;
  claimed_days: string[];
  streak_reward_claimed: boolean;
  twelve_day_reward_claimed: boolean;
  claimed_day_count: number;
  thirty_one_day_reward_claimed: boolean;
};

const NEW_YEAR_ADVENT_DAYS = Array.from({ length: 31 }, (_, index) => {
  const date = new Date(Date.UTC(2026, 11, 18 + index)).toISOString().slice(0, 10);
  return {
    date,
    label: String(index + 1),
    dateLabel: new Date(`${date}T00:00:00Z`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', timeZone: 'UTC' }),
    icon: ['❄️','🎁','🧤','🕯️','⭐','🛷','🔔'][index % 7],
    task: 'Зайди в игру и открой подарок',
  };
});

const NEW_YEAR_TWELVE_DAYS = [
  { date: '2027-01-01', title: 'Первый рассвет', task: 'Зайди в игру и забери подарок', icon: '🌅' },
  { date: '2027-01-02', title: 'Снежный след', task: 'Зайди в игру и забери подарок', icon: '🐾' },
  { date: '2027-01-03', title: 'Морозный гараж', task: 'Зайди в игру и забери подарок', icon: '🚘' },
  { date: '2027-01-04', title: 'Звёздная ночь', task: 'Зайди в игру и забери подарок', icon: '🌟' },
  { date: '2027-01-05', title: 'Снежный вихрь', task: 'Зайди в игру и забери подарок', icon: '🌨️' },
  { date: '2027-01-06', title: 'Праздничный маршрут', task: 'Зайди в игру и забери подарок', icon: '🛷' },
  { date: '2027-01-07', title: 'Рождественское чудо', task: 'Зайди в игру и забери подарок', icon: '🕊️' },
  { date: '2027-01-08', title: 'Ледяной блеск', task: 'Зайди в игру и забери подарок', icon: '💎' },
  { date: '2027-01-09', title: 'Северное сияние', task: 'Зайди в игру и забери подарок', icon: '🌌' },
  { date: '2027-01-10', title: 'Тёплый вечер', task: 'Зайди в игру и забери подарок', icon: '🧣' },
  { date: '2027-01-11', title: 'Волшебный финал', task: 'Зайди в игру и забери подарок', icon: '✨' },
  { date: '2027-01-12', title: 'Двенадцатая ночь', task: 'Зайди в игру и забери подарок', icon: '🎆' },
];

function getNewYearDailyReward(dayIndex: number): number {
  if (dayIndex <= 14) return 5000 + dayIndex * 1000;
  if (dayIndex <= 26) return 12000 + (dayIndex - 14) * 2500;
  return 42000 + (dayIndex - 26) * 5000;
}

export default function App() {
  const { tg, ready } = useTelegram();
  const [startupProfile,setStartupProfile]=useState<'loading'|'ready'|'error'>('loading');
  const [startupError,setStartupError]=useState('');
  const [startupRetry,setStartupRetry]=useState(0);
  const [showOnboarding, setShowOnboarding] = useState(true);
  const [onboardingStep, setOnboardingStep] = useState(0);
  const [subscriptionStatus, setSubscriptionStatus] = useState<'checking' | 'required' | 'subscribed' | 'error'>(() => {
    try {
      const verifiedAt = Number(window.localStorage.getItem('n0merok-channel-subscribed-at'));
      return verifiedAt > 0 && Date.now() - verifiedAt < 12 * 60 * 60 * 1000 ? 'subscribed' : 'checking';
    } catch {
      return 'checking';
    }
  });
  const [dailyMissionOpen,setDailyMissionOpen]=useState(false);
  const [loginStreak,setLoginStreak]=useState<StreakState|null>(null);
  const [streakOpen,setStreakOpen]=useState(false);
  useEffect(()=>{
    if(!ready||startupProfile!=='ready'||subscriptionStatus!=='subscribed'||showOnboarding||!tg?.initData)return;
    let active=true;
    const init=tg.initData;
    const referral=new URLSearchParams(init).get('start_param');
    if(referral?.startsWith('ref_'))void gameApi(init,'social_refer',{code:referral.slice(4)}).catch(()=>{});
    Promise.allSettled([gameApi<{progress:number;target:number;claimed:boolean}>(init,'daily_task_state'),gameApi<StreakState>(init,'login_streak_state')]).then(([task,streak])=>{
      if(!active)return;
      if(task.status==='fulfilled'&&!task.value.claimed&&task.value.progress<task.value.target)setDailyMissionOpen(true);
      if(streak.status==='fulfilled'&&!streak.value.claimed){setLoginStreak(streak.value);setStreakOpen(true);}
    });
    return()=>{active=false;};
  },[ready,startupProfile,subscriptionStatus,showOnboarding,tg?.initData]);
  const [subscriptionCheckVersion, setSubscriptionCheckVersion] = useState(0);
  const [subscriptionMessage, setSubscriptionMessage] = useState('');
  const [bottomTab, setBottomTab] = useState<BottomTab>('play');
  const [garageView,setGarageView]=useState<'numbers'|'cars'>('numbers');
  useEffect(()=>{if(bottomTab!=='garage')setGarageView('numbers');},[bottomTab]);
  const [settings, setSettings] = useState(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem('n0merok-settings') || '{}');
      return { sound: saved.sound !== false, haptics: saved.haptics !== false, animations: saved.animations !== false, confirmSpend: saved.confirmSpend === true, defaultBatch: [1, 5, 10].includes(saved.defaultBatch) ? saved.defaultBatch : 1 };
    } catch { return { sound: true, haptics: true, animations: true, confirmSpend: false, defaultBatch: 1 }; }
  });
  const updateSetting = <K extends keyof typeof settings>(key: K, value: (typeof settings)[K]) => setSettings(current => ({ ...current, [key]: value }));
  const [topTab, setTopTab] = useState<TopTab>('numbers');
  const appScrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (appScrollRef.current) appScrollRef.current.scrollTop = 0;
    window.scrollTo(0, 0);
  }, [bottomTab, topTab]);
  const [plates, setPlates] = useState<string[]>([]);
  const [isRolling, setIsRolling] = useState(false);
  const [dropRarity, setDropRarity] = useState<Rarity>('common');
  const [displayedReward, setDisplayedReward] = useState(RARITIES.common.reward);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [countryModalOpen,setCountryModalOpen]=useState(false);
  const [kindModalOpen,setKindModalOpen]=useState(false);
  const [regionModalOpen,setRegionModalOpen]=useState(false);
  const [selectedCountry,setSelectedCountry]=useState('RU');
  const [selectedKind,setSelectedKind]=useState<PlateKind>('civilian');
  const [dailyTheme,setDailyTheme]=useState<DailyTheme|null>(null);
  const [selectedRegion,setSelectedRegion]=useState('77');
  const [regionSearch,setRegionSearch]=useState('');
  const [spinPrices, setSpinPrices] = useState<SpinPrices | null>(null);
  const [minimum, setMinimum] = useState<Rarity>('common');
  const [batchSpent, setBatchSpent] = useState(0);
  const spinUnitCost = spinPrices?.[minimum].cost ?? 4500;
  const regions = REGIONS.map((item)=>item.code);

  const [batch, setBatch] = useState(() => settings.defaultBatch);
  type ResultStatus = 'sold' | 'pending' | 'garage';
  type PlateItem = { collectible?: boolean; plate: string; rarity: Rarity; reward: number; status: ResultStatus; id?: number; kind?: PlateKind; seasonalEventId?: string | null; isVault?: boolean };
  const [batchResults, setBatchResults] = useState<PlateItem[]>([]);
  const [garagePlates, setGaragePlates] = useState<PlateItem[]>([]);
  type GenerationResponse = { items: Array<{ collectible?: boolean; id: number | null; plate: string; rarity: Rarity; reward: number; status: 'sold' | 'pending' | 'garage'; kind: PlateKind; luck_candidates?: number; spin_number?: number }>; player: GamePlayer; spent: number; auto_sale: number; luck_progress: LuckProgress; tickets?:number };
  const [verifiedGenerationAccount,setVerifiedGenerationAccount]=useState<{id:string;session:string}|null>(null);
  const [generationRecovery,setGenerationRecovery]=useState(false);
  const [recoveredPlates,setRecoveredPlates]=useState<string[]|null>(null);
  const [generationHistory,setGenerationHistory]=useState<GenerationHistoryRow[]|null>(null);
  const [historyBusy,setHistoryBusy]=useState(false);
  const [seasonTickets,setSeasonTickets]=useState(0);
  const [ticketSelected,setTicketSelected]=useState(false);
  const refreshUpgradeInventory=useCallback(async()=>{
    if(!tg?.initData)return;
    const {player,garage,luck_progress}=await gameApi<{player:GamePlayer;garage:SavedPlate[];luck_progress:LuckProgress}>(tg.initData,'profile');
    setBalance(Number(player.coins));setXp(Number(player.xp));setLevel(Number(player.level));setAchievements(player.achievements||{});
    setSeasonTickets(Number(player.season_tickets??0));if(luck_progress)setLuckProgress(luck_progress);
    setGaragePlates(garage.map(g=>({id:Number(g.id),plate:g.plate,rarity:g.rarity as Rarity,reward:Number(g.reward),status:'garage' as const,kind:g.plate_kind as PlateKind,seasonalEventId:g.seasonal_event_id??null,isVault:Boolean(g.is_vault)})));
  },[tg?.initData]);
  const [vaultSlots, setVaultSlots] = useState(3);
  const [shopState,setShopState]=useState<ShopState|null>(null);
  const [shopError,setShopError]=useState('');
  const shopInit=tg?.initData??'';
  const refreshShop=useCallback(async()=>{
    try {
      const next=await gameApi<ShopState>(shopInit,'shop_state');
      if(!Array.isArray(next.catalog)||!Array.isArray(next.owned)||!next.equipped)throw new Error('Магазин пока не подключён');
      setShopState(next);setShopError('');setVaultSlots(Number(next.vault_slots||3));return next;
    } catch(e){setShopError(e instanceof Error?e.message:'Ошибка загрузки');throw e;}
  },[shopInit]);
  useEffect(()=>{
    if(subscriptionStatus!=='subscribed'||!shopInit)return;
    void refreshShop().catch(()=>{});
  },[subscriptionStatus,shopInit,refreshShop]);
  useEffect(()=>{
    if(bottomTab==='shop'&&shopInit)void refreshShop().catch(()=>{});
  },[bottomTab,shopInit,refreshShop]);
  const equipShop=useCallback(async(slot:string,id:string|null)=>{
    await gameApi(shopInit,'shop_equip',{slot,itemId:id});await refreshShop();
  },[shopInit,refreshShop]);
  const [vaultBusy, setVaultBusy] = useState(false);
  const [isSellingAll, setIsSellingAll] = useState(false);
  const [batchSummaryOpen, setBatchSummaryOpen] = useState(false);
  const [pendingSpinCount, setPendingSpinCount] = useState<number | null>(null);
  const [balance, setBalance] = useState(50000);
  const [balanceGains, setBalanceGains] = useState<Array<{ id: number; amount: number }>>([]);
  const balanceGainIdRef = useRef(0);
  const [claimingBonus, setClaimingBonus] = useState<'daily_bonus' | 'four_hour_bonus' | null>(null);
  const [bonusCooldowns, setBonusCooldowns] = useState<{ daily_bonus: string | null; four_hour_bonus: string | null }>({ daily_bonus: null, four_hour_bonus: null });
  const [bonusClock, setBonusClock] = useState(Date.now());
  const [luckUntil, setLuckUntil] = useState<number | null>(null);
  const [luckProgress, setLuckProgress] = useState<LuckProgress>({ total_spins: 0, until_100: 100, until_500: 500 });
  const [xp, setXp] = useState(0);
  const [level, setLevel] = useState(1);
  const [, setAchievements] = useState<Record<string, boolean>>({});
  const applyAchievementPlayer=useCallback((p:{coins:number;xp:number;level:number;achievements:Record<string,boolean>})=>{setBalance(Number(p.coins));setXp(Number(p.xp));setLevel(Number(p.level));setAchievements(p.achievements||{});},[]);
  const luckActive = luckUntil !== null && luckUntil > bonusClock;
  const [newYearDailyStatus, setNewYearDailyStatus] = useState<NewYearDailyStatus | null>(null);
  const [claimingNewYearDaily, setClaimingNewYearDaily] = useState(false);
  const generatingRef = useRef(false);
  const skipRollingRef = useRef(false);
  const rollIntervalRef = useRef<number | null>(null);
  const [rollingSymbols, setRollingSymbols] = useState<string[]>(['А', '7', '7', '7', 'А', 'А']);
  const [revealedSymbolCount, setRevealedSymbolCount] = useState(6);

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

  const claimLuck = useCallback(async () => {
    if (!tg?.initData) { pushToast('Открой приложение через Telegram', 'error'); return; }
    if (luckUntil !== null && luckUntil > Date.now()) return;
    try {
      const result = await gameApi<{ activated: boolean; active: boolean; luck_until: string }>(tg.initData, 'activate_luck');
      if (!result.luck_until) throw new Error('Сервер не вернул время окончания удачи');
      setLuckUntil(new Date(result.luck_until).getTime());
      pushToast(result.activated ? 'Удача ×5 активирована на 1 час' : 'Удача ×5 уже активна', 'success');
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Не удалось активировать удачу ×5', 'error');
    }
  }, [tg, luckUntil, pushToast]);

  const claimBonus = useCallback(async (action: 'daily_bonus' | 'four_hour_bonus') => {
    if (!tg?.initData) { pushToast('Открой приложение через Telegram', 'error'); return; }
    if (claimingBonus) return;
    setClaimingBonus(action);
    try {
      const result = await gameApi<{ claimed: boolean; reward: number; next_available_at?: string | null; player?: GamePlayer }>(
        tg.initData, action,
      );
      // The bonus endpoint already returns the refreshed player. Reuse it to avoid
      // a second request that could fail after the reward has been credited.
      const player = result.player ?? (await gameApi<{ player: GamePlayer; garage: SavedPlate[] }>(tg.initData, 'profile')).player;
      setBalance(Number(player.coins));
      setSeasonTickets(Number(player.season_tickets??0));
      setXp(Number(player.xp));
      setLevel(Number(player.level));
      setAchievements(player.achievements || {});
      const claimedAt = action === 'daily_bonus' ? player.daily_bonus_at : player.four_hour_bonus_at;
      const cooldownMs = action === 'daily_bonus' ? 24 * 60 * 60 * 1000 : 4 * 60 * 60 * 1000;
      const nextAvailableAt = result.next_available_at
        ?? (claimedAt ? new Date(new Date(claimedAt).getTime() + cooldownMs).toISOString() : null)
        // If the server confirmed a successful claim but omitted its timestamp,
        // start the matching cooldown locally instead of reporting a false failure.
        ?? (result.claimed ? new Date(Date.now() + cooldownMs).toISOString() : null);
      if (!nextAvailableAt) throw new Error('Не удалось определить время следующей награды. Обнови приложение и попробуй снова.');
      setBonusCooldowns((current) => ({ ...current, [action]: nextAvailableAt }));
      const next = new Date(nextAvailableAt);
      const remainingMs = Math.max(0, next.getTime() - Date.now());
      const hours = Math.floor(remainingMs / 3600000);
      const minutes = Math.floor((remainingMs % 3600000) / 60000);
      const remainingText = hours >= 24
        ? `${Math.floor(hours / 24)} д. ${hours % 24} ч.`
        : hours > 0 ? `${hours} ч. ${minutes} мин.` : `${minutes} мин.`;
      if (result.claimed) pushToast(`+ ${Number(result.reward).toLocaleString('ru-RU')} ₽! Следующая награда через ${remainingText}.`, 'success');
      else pushToast(`До следующей награды: ${remainingText}.`, 'info');
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Не удалось получить бонус. Проверь подключение к серверу.', 'error');
    } finally {
      setClaimingBonus(null);
    }
  }, [tg, pushToast, claimingBonus]);

  const claimNewYearDaily = useCallback(async (eventDay?: string) => {
    if (!tg?.initData) { pushToast('Открой приложение через Telegram', 'error'); return; }
    if (claimingNewYearDaily || (!eventDay && newYearDailyStatus?.claimed_today) || !newYearDailyStatus?.event_active) return;
    setClaimingNewYearDaily(true);
    try {
      const result = await gameApi<{
        claimed: boolean;
        reward: number;
        streak: number;
        mini_event_streak: number;
        streak_reward: boolean;
        twelve_day_reward: boolean;
        player: GamePlayer;
        plates: SavedPlate[];
        status: NewYearDailyStatus;
      }>(tg.initData, 'claim_new_year_daily', eventDay ? { eventDay } : {});
      if (result.player) {
        setBalance(Number(result.player.coins));
        setXp(Number(result.player.xp));
        setLevel(Number(result.player.level));
        setAchievements(result.player.achievements || {});
      }
      if (result.status) setNewYearDailyStatus(result.status);
      if (result.plates?.length) {
        setGaragePlates((current) => {
          const known = new Set(current.map((item) => item.id));
          const added = result.plates.filter((item) => !known.has(Number(item.id))).map((item) => ({
            id: Number(item.id), plate: item.plate, rarity: item.rarity as Rarity,
            reward: Number(item.reward || 0), status: 'garage' as const,
            kind: item.plate_kind as PlateKind, seasonalEventId: item.seasonal_event_id ?? 'new_year_2027_streak',
          }));
          return [...added, ...current];
        });
      }
      if (!result.claimed) pushToast('Подарок за сегодня уже получен.', 'info');
      else if (result.twelve_day_reward) pushToast('12 дней Нового года завершены! Эксклюзивный номер в гараже!', 'success');
      else if (result.streak_reward) pushToast('7 дней подряд! Эксклюзивный номер добавлен в гараж!', 'success');
      else if ((result as typeof result & { thirty_one_day_reward?: boolean }).thirty_one_day_reward) pushToast('🎄 Все 31 подарка собраны! Эксклюзивный зимний номер в гараже!', 'success');
      else pushToast(`Подарок получен: +${Number(result.reward).toLocaleString('ru-RU')} ₽!`, 'success');
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Не удалось получить новогодний подарок', 'error');
    } finally {
      setClaimingNewYearDaily(false);
    }
  }, [tg, pushToast, claimingNewYearDaily, newYearDailyStatus]);

  const sellResult = useCallback(async (id: number) => {
    const item = batchResults.find((row) => row.id === id && row.status === 'pending');
    if (!item) return;
    try {
      if (!tg?.initData || !item.id) throw new Error('Не удалось определить номер для продажи. Обнови приложение.');
      const response = await gameApi<{ player: GamePlayer }>(tg.initData, 'sell_plate', { id: item.id });
      setBalance(Number(response.player.coins));
      setXp(Number(response.player.xp));
      setLevel(Number(response.player.level));
      setAchievements(response.player.achievements || {});
      setGaragePlates((rows) => rows.filter((row) => row.id !== item.id));
      setBatchResults((rows) => rows.map((row) => row.id === id && row.status === 'pending' ? { ...row, status: 'sold' } : row));
      pushToast(`Номер продан за ${item.reward.toLocaleString('ru-RU')} ₽`, 'success');
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Не удалось продать номер', 'error');
    }
  }, [batchResults, tg, pushToast]);

  const keepResult = useCallback((id: number) => {
    const item = batchResults.find((row) => row.id === id && row.status === 'pending');
    if (!item) return;
    // Epic and higher plates are already stored server-side during generation.
    // Keeping one only closes the decision prompt; no duplicate insert is needed.
    setGaragePlates((rows) => rows.map((row) => row.id === item.id ? { ...row, status: 'garage' } : row));
    setBatchResults((rows) => rows.map((row) => row.id === id && row.status === 'pending' ? { ...row, status: 'garage' } : row));
    pushToast('Номер оставлен в гараже', 'success');
  }, [batchResults, pushToast]);

  const recoverGeneration = useCallback(async () => {
    if(generatingRef.current || !tg?.initData || verifiedGenerationAccount?.session!==tg.initData) return;
    const account=verifiedGenerationAccount.id;
    let pending: PendingGeneration | null=null;
    generatingRef.current=true;
    setIsRolling(true);
    try {
      pending=readPendingGeneration(account);
      if(!pending){setGenerationRecovery(false);return;}
      const result=await executePendingGeneration<GenerationResponse>(tg.initData,pending);
      // A replay contains historical values. Reconcile with the current profile
      // before displaying it; never reinsert historical inventory or debit again.
      await refreshUpgradeInventory();
      setRecoveredPlates(result.items.map(item=>item.plate));
      await acknowledgeGeneration(tg.initData,pending.requestId);
      clearPendingGeneration(account,pending.requestId);
      setGenerationRecovery(Boolean(readPendingGeneration(account)));
    } catch(error) {
      if(error instanceof GenerationRejected && pending) {
        try {
          clearPendingGeneration(account,pending.requestId);
          setGenerationRecovery(Boolean(readPendingGeneration(account)));
        } catch {setGenerationRecovery(true);}
        pushToast(error.message,'error');
      } else {
        setGenerationRecovery(true);
        pushToast('Результат не подтверждён. Повтори восстановление после подключения.','error');
      }
    } finally {setIsRolling(false);generatingRef.current=false;}
  },[tg?.initData,verifiedGenerationAccount,refreshUpgradeInventory,pushToast]);

  const openGenerationHistory=async()=>{
    if(generatingRef.current||!tg?.initData||verifiedGenerationAccount?.session!==tg.initData)return;
    generatingRef.current=true;
    setHistoryBusy(true);
    try {setGenerationHistory(await fetchGenerationHistory(tg.initData));}
    catch(error){pushToast(error instanceof Error?error.message:'Не удалось загрузить историю','error');}
    finally{generatingRef.current=false;setHistoryBusy(false);}
  };
  const confirmHistoryResult=async(row:GenerationHistoryRow)=>{
    if(generatingRef.current||!tg?.initData||verifiedGenerationAccount?.session!==tg.initData)return;
    generatingRef.current=true;
    setHistoryBusy(true);
    try{
      // History contains no current balance; reconcile separately.
      await refreshUpgradeInventory();
      await acknowledgeGeneration(tg.initData,row.requestId);
      setGenerationHistory(rows=>rows?.map(r=>r.requestId===row.requestId?{...r,acknowledged:true}:r)??null);
      const account=verifiedGenerationAccount.id;
      clearPendingGeneration(account,row.requestId);
      setGenerationRecovery(Boolean(readPendingGeneration(account)));
    }catch(error){pushToast(error instanceof Error?error.message:'Не удалось подтвердить результат','error');}
    finally{generatingRef.current=false;setHistoryBusy(false);}
  };
  const handleGenerate = useCallback((count = batch,useTicket=false) => {
    if (generatingRef.current) return;
    if (selectedCountry !== 'RU') { pushToast('Генерация для этой страны пока не подключена. Выбери Россию.', 'error'); return; }
    if (!tg?.initData) { pushToast('Открой приложение через Telegram', 'error'); return; }

    if(verifiedGenerationAccount?.session!==tg.initData){pushToast('Профиль ещё не подтверждён','error');return;}
    const account=verifiedGenerationAccount.id;
    let pending: PendingGeneration | null=null;
    try {
      if(readPendingGeneration(account)){setGenerationRecovery(true);return;}
      if(!useTicket){
        pending=startPendingGeneration(account,{count,rarity:minimum,unitCost:spinUnitCost,plateKind:selectedKind,...(dailyTheme?{themeDay:dailyTheme.day}:{}),region:selectedRegion,regions});
        setGenerationRecovery(true);
      }
    } catch(error){setGenerationRecovery(true);pushToast(error instanceof Error?error.message:'Не удалось сохранить запрос','error');return;}

    setBatchSummaryOpen(false);
    setBatchResults([]);
    generatingRef.current = true;
    skipRollingRef.current = false;
    setIsRolling(true);
    // Keep the plate blank while the server chooses the authoritative result.
    // The animation will reveal that exact result instead of showing a fake plate first.
    setRollingSymbols([]);
    setRevealedSymbolCount(0);
    if (settings.sound) {
      try {
        const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioContextClass) {
          const audio = new AudioContextClass(); const oscillator = audio.createOscillator(); const gain = audio.createGain();
          oscillator.type = 'sine'; oscillator.frequency.setValueAtTime(660, audio.currentTime); oscillator.frequency.exponentialRampToValueAtTime(440, audio.currentTime + 0.09);
          gain.gain.setValueAtTime(0.045, audio.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.11);
          oscillator.connect(gain); gain.connect(audio.destination); oscillator.start(); oscillator.stop(audio.currentTime + 0.12); oscillator.onended = () => { void audio.close(); };
        }
      } catch {}
    }
    if (settings.haptics) hapticImpact('medium');

    void (async () => {
      try {
        const response = pending ? await executePendingGeneration<GenerationResponse>(tg.initData,pending) : await gameApi<GenerationResponse>(
          tg.initData, 'generate', {
            count,
            rarity: useTicket?'common':minimum,
            unitCost: useTicket?0:spinUnitCost,
            ...(useTicket?{useTicket:true,requestId:crypto.randomUUID()}:{}),
            plateKind: selectedKind,
            ...(dailyTheme?{themeDay:dailyTheme.day}:{}),
            region: selectedRegion,
            regions,
          },
        );
        if(typeof response.tickets==='number')setSeasonTickets(response.tickets);
        const resultRows: PlateItem[] = response.items.map((item) => ({
          collectible: item.collectible,
          id: item.id ?? undefined,
          plate: item.plate,
          rarity: item.rarity,
          reward: Number(item.reward),
          status: item.status,
          kind: item.kind,
        }));

        if (response.luck_progress) setLuckProgress(response.luck_progress);
        if (response.player) {
          setXp(Number(response.player.xp));
          setLevel(Number(response.player.level));
          setAchievements(response.player.achievements || {});
        }
        setGaragePlates((rows) => [...resultRows.filter((row) => (row.status === 'garage' || row.status === 'pending') && !rows.some(existing=>existing.id!=null&&existing.id===row.id)), ...rows]);

        setBatchSpent(response.spent);
        setBatchResults(resultRows);
        setPlates(resultRows.map((row) => row.plate));
        const finalPlateBody = getPlateDisplay(
          resultRows[0]?.plate ?? 'А777АА 77',
          resultRows[0]?.kind ?? selectedKind,
        ).body;
        const finalPlateSymbols = Array.from(finalPlateBody);
        // The server result is fixed before the reel animation begins.
        // Reveal its actual characters from left to right; never substitute a preview plate.
        const reelCharacters = Array.from('АВЕКМНОРСТУХ0123456789');
        setRollingSymbols(finalPlateSymbols.map(() => reelCharacters[Math.floor(Math.random() * reelCharacters.length)]));
        setRevealedSymbolCount(0);
        setDropRarity(resultRows[0]?.rarity ?? 'common');
        setDisplayedReward(resultRows[0]?.reward ?? RARITIES.common.reward);

        // Show the net result only after the plate is fully revealed.
        for (let index = 0; index < finalPlateSymbols.length; index += 1) {
          if (skipRollingRef.current) break;
          setRevealedSymbolCount(index + 1);
          // Spin this reel through changing letters/digits, then lock the exact server result.
          for (let frame = 0; frame < 5; frame += 1) {
            if (skipRollingRef.current) break;
            await new Promise<void>((resolve) => window.setTimeout(resolve, 40));
            if (skipRollingRef.current) break;
            const spinningCharacter = reelCharacters[Math.floor(Math.random() * reelCharacters.length)];
            setRollingSymbols((current) => current.map((symbol, symbolIndex) => symbolIndex === index ? spinningCharacter : symbol));
          }
          if (skipRollingRef.current) break;
          setRollingSymbols((current) => current.map((symbol, symbolIndex) => symbolIndex === index ? finalPlateSymbols[index] : symbol));
          await new Promise<void>((resolve) => window.setTimeout(resolve, 50));
        }
        // Skipping only ends the visual reveal; the server-generated result stays unchanged.
        if (skipRollingRef.current) {
          setRollingSymbols(finalPlateSymbols);
          setRevealedSymbolCount(finalPlateSymbols.length);
        }
        setIsRolling(false);
        setBatchSummaryOpen(count > 1 || resultRows.some(row => row.status === 'pending'));
        if (response.player) {
          const updatedBalance = Number(response.player.coins);
          // Unsold plates are assets, not cash. Show their potential result in the summary.
          const gained = response.auto_sale - response.spent;
          setBalance(updatedBalance);
          if (resultRows.every(row => row.status === 'sold')) {
            const gainId = ++balanceGainIdRef.current;
            setBalanceGains((current) => [{ id: gainId, amount: gained }, ...current].slice(0, 3));
            window.setTimeout(() => {
              setBalanceGains((current) => current.filter((gain) => gain.id !== gainId));
            }, 1900);
          }
        }
        if (settings.haptics) hapticNotify('success');
        if(pending){
          await acknowledgeGeneration(tg.initData,pending.requestId);
          clearPendingGeneration(account,pending.requestId);
          setGenerationRecovery(Boolean(readPendingGeneration(account)));
        }

        // Refresh profile in the background; it must not delay or alter the displayed result.
        void gameApi<{ player: GamePlayer; garage: SavedPlate[]; luck_progress: LuckProgress }>(tg.initData, 'profile').then((freshProfile) => {
          setBalance(Number(freshProfile.player.coins));
          setSeasonTickets(Number(freshProfile.player.season_tickets??0));
          setXp(Number(freshProfile.player.xp));
          setLevel(Number(freshProfile.player.level));
          setAchievements(freshProfile.player.achievements || {});
          setLuckUntil(freshProfile.player.luck_until ? new Date(freshProfile.player.luck_until).getTime() : null);
          if (freshProfile.luck_progress) setLuckProgress(freshProfile.luck_progress);
          setBonusCooldowns({
            daily_bonus: freshProfile.player.daily_bonus_at
              ? new Date(new Date(freshProfile.player.daily_bonus_at).getTime() + 24 * 60 * 60 * 1000).toISOString()
              : null,
            four_hour_bonus: freshProfile.player.four_hour_bonus_at
              ? new Date(new Date(freshProfile.player.four_hour_bonus_at).getTime() + 4 * 60 * 60 * 1000).toISOString()
              : null,
          });
          setGaragePlates((freshProfile.garage || []).map((item) => ({
            id: Number(item.id),
            plate: item.plate,
            rarity: item.rarity as Rarity,
            reward: Number(item.reward || RARITIES[item.rarity as Rarity]?.reward || 0),
            status: 'garage' as const,
            kind: item.plate_kind as PlateKind,
            seasonalEventId: item.seasonal_event_id ?? null,
            isVault: Boolean(item.is_vault),
          })));
        }).catch(() => {
          // The generation response remains authoritative if profile refresh fails.
        });
      } catch (error) {
        if(pending && error instanceof GenerationRejected){
          try {clearPendingGeneration(account,pending.requestId);setGenerationRecovery(Boolean(readPendingGeneration(account)));}
          catch {setGenerationRecovery(true);}
          pushToast(error.message,'error');
        } else if(pending){
          setGenerationRecovery(true);
          pushToast('Ответ не подтверждён. Восстанови предыдущую генерацию.','error');
        } else pushToast(error instanceof Error ? error.message : 'Не удалось сгенерировать номер', 'error');
        setIsRolling(false);
        if (settings.haptics) hapticNotify('error');
      } finally {
        generatingRef.current = false;
      }
    })();
  }, [batch, minimum, spinUnitCost, selectedCountry, tg, pushToast, selectedKind, selectedRegion, regions, settings.haptics, settings.sound, dailyTheme, verifiedGenerationAccount]);


  useEffect(() => {
    try { window.localStorage.setItem('n0merok-settings', JSON.stringify(settings)); } catch {}
    document.documentElement.classList.toggle('n0merok-reduce-motion', !settings.animations);
  }, [settings]);

  useEffect(() => {
    if (!ready) return;
    try {
      setShowOnboarding(window.localStorage.getItem('n0merok-onboarding-v1') !== 'done');
    } catch {
      setShowOnboarding(true);
    }
  }, [ready]);

  useEffect(() => {
    if (!ready || !tg?.initData) return;
    const initData = tg.initData;
    const cacheKey = 'n0merok-channel-subscribed-at';
    const cacheIsValid = () => {
      try {
        const verifiedAt = Number(window.localStorage.getItem(cacheKey));
        return verifiedAt > 0 && Date.now() - verifiedAt < 12 * 60 * 60 * 1000;
      } catch {
        return false;
      }
    };

    // A successful check is remembered for 12 hours. Category changes and
    // returning to the Mini App do not trigger another visible subscription gate.
    if (subscriptionCheckVersion === 0 && cacheIsValid()) {
      setSubscriptionStatus('subscribed');
      return;
    }

    let active = true;
    let inFlight = false;
    const verify = async () => {
      if (inFlight) return;
      inFlight = true;
      if (active) {
        setSubscriptionStatus('checking');
        setSubscriptionMessage('');
      }
      try {
        const result = await gameApi<{ subscribed: boolean }>(initData, 'check_subscription');
        if (!active) return;
        if (result.subscribed) {
          try { window.localStorage.setItem(cacheKey, String(Date.now())); } catch { /* storage may be unavailable */ }
          setSubscriptionStatus('subscribed');
          setSubscriptionMessage('');
        } else {
          try { window.localStorage.removeItem(cacheKey); } catch { /* storage may be unavailable */ }
          setSubscriptionStatus('required');
          setSubscriptionMessage('Подписка пока не обнаружена. Подпишись на канал и проверь ещё раз.');
        }
      } catch (error) {
        if (!active) return;
        setSubscriptionStatus('error');
        setSubscriptionMessage(error instanceof Error ? error.message : 'Не удалось проверить подписку. Попробуй ещё раз.');
      } finally {
        inFlight = false;
      }
    };
    void verify();
    return () => {
      active = false;
    };
  }, [ready, tg, subscriptionCheckVersion]);

  useEffect(() => {
    if (!ready) return;
    if (!tg?.initData || subscriptionStatus !== 'subscribed') return;
    let cancelled = false;
    setStartupProfile('loading');
    setStartupError('');
    gameApi<{ player: GamePlayer; garage: SavedPlate[]; luck_progress: LuckProgress; new_year_daily_status?: NewYearDailyStatus; spin_prices?: SpinPrices }>(tg.initData, 'profile').then(async ({ player, garage, luck_progress, new_year_daily_status, spin_prices }) => {
      if (cancelled) return;
      const verifiedAccount=String(player.id);
      setVerifiedGenerationAccount({id:verifiedAccount,session:tg.initData});
      try {setGenerationRecovery(Boolean(readPendingGeneration(verifiedAccount)));}
      catch {setGenerationRecovery(true);}
      if (spin_prices) setSpinPrices(spin_prices);
      setBalance(Number(player.coins));
      setSeasonTickets(Number(player.season_tickets??0));
      setXp(Number(player.xp));
      setLevel(Number(player.level));
      setAchievements(player.achievements || {});
      setVaultSlots(Number(player.vault_slots || 3));
      setLuckUntil(player.luck_until ? new Date(player.luck_until).getTime() : null);
      if (luck_progress) setLuckProgress(luck_progress);
      if (new_year_daily_status) setNewYearDailyStatus(new_year_daily_status);
      setBonusCooldowns({ daily_bonus: player.daily_bonus_at ? new Date(new Date(player.daily_bonus_at).getTime() + 24 * 60 * 60 * 1000).toISOString() : null, four_hour_bonus: player.four_hour_bonus_at ? new Date(new Date(player.four_hour_bonus_at).getTime() + 4 * 60 * 60 * 1000).toISOString() : null });
      let savedRows: PlateItem[] = (garage || []).map((item) => ({ id: Number(item.id), plate: item.plate, rarity: item.rarity as Rarity, reward: Number(item.reward || RARITIES[item.rarity as Rarity]?.reward || 0), status: 'garage' as const, kind: item.plate_kind as PlateKind, seasonalEventId: item.seasonal_event_id ?? null, isVault: Boolean(item.is_vault) }));

      // Unlock the game as soon as the server profile is available. Legacy garage import
      // must never keep generation disabled while a long list of old plates is migrated.
      setGaragePlates(savedRows);
      setStartupProfile('ready');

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
    }).catch((error) => {
      if (!cancelled) {
        setStartupError(error instanceof Error ? error.message : 'Не удалось загрузить профиль');
        setStartupProfile('error');
        }
    });
    return () => { cancelled = true; };
  }, [ready, tg, pushToast, subscriptionStatus, startupRetry]);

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
    if (item.isVault) { pushToast('Номер находится в сейфе. Сначала извлеки его.', 'info'); return; }
    if (item.seasonalEventId) { pushToast('Коллекционные номера события нельзя продать — они останутся в гараже навсегда.', 'info'); return; }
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
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Не удалось продать номер', 'error');
    }
  }, [tg, persistProgress, pushToast]);

  const toggleVaultPlate = useCallback(async (item: PlateItem) => {
    if (!tg?.initData || !item.id || vaultBusy) return;
    setVaultBusy(true);
    try {
      await gameApi(tg.initData, item.isVault ? 'vault_remove' : 'vault_add', { id: item.id });
      setGaragePlates((rows) => rows.map((row) => row.id === item.id ? { ...row, isVault: !item.isVault } : row));
      pushToast(item.isVault ? 'Номер извлечён из сейфа' : 'Номер надёжно сохранён в сейфе', 'success');
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Не удалось изменить сейф', 'error');
    } finally { setVaultBusy(false); }
  }, [tg, vaultBusy, pushToast]);

  const buyVaultSlots = useCallback(async () => {
    if (!tg?.initData || !tg.openInvoice || vaultBusy) {
      pushToast('Оплата доступна внутри Telegram', 'error');
      return;
    }
    setVaultBusy(true);
    try {
      const invoice = await gameApi<{ invoice_url: string }>(tg.initData, 'vault_create_invoice');
      tg.openInvoice(invoice.invoice_url, (status) => {
        if (status === 'paid') {
          void gameApi<{ player: GamePlayer; garage: SavedPlate[] }>(tg.initData, 'profile').then((profile) => {
            setVaultSlots(Number(profile.player.vault_slots || 3));
            setGaragePlates((profile.garage || []).map((item) => ({
              id: Number(item.id), plate: item.plate, rarity: item.rarity as Rarity,
              reward: Number(item.reward || 0), status: 'garage' as const,
              kind: item.plate_kind as PlateKind, seasonalEventId: item.seasonal_event_id ?? null,
              isVault: Boolean(item.is_vault),
            })));
            pushToast('Оплата подтверждена! +5 мест в сейфе', 'success');
          }).catch(() => pushToast('Оплата принята. Обнови гараж, чтобы увидеть новые места.', 'success'));
        } else if (status === 'failed') pushToast('Не удалось завершить оплату', 'error');
      });
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Не удалось открыть оплату', 'error');
    } finally { setVaultBusy(false); }
  }, [tg, vaultBusy, pushToast]);

  const sellAllGaragePlates = useCallback(async () => {
    const itemsToSell = garagePlates.filter((item) => !item.seasonalEventId && !item.isVault);
    if (itemsToSell.length === 0 || isSellingAll) return;
    if (!tg?.initData) {
      pushToast('Открой приложение через Telegram', 'error');
      return;
    }
    if (!window.confirm(`Продать все ${itemsToSell.length} номеров из гаража?`)) return;

    setIsSellingAll(true);
    let soldCount = 0;
    let totalReward = 0;
    try {
      for (const item of itemsToSell) {
        if (!item.id) {
          pushToast('У одного из номеров отсутствует серверный ID. Обнови гараж и повтори.', 'error');
          break;
        }
        try {
          const response = await gameApi<{ player: GamePlayer }>(tg.initData, 'sell_plate', { id: item.id });
          setBalance(Number(response.player.coins));
          setXp(Number(response.player.xp));
          setLevel(Number(response.player.level));
          setAchievements(response.player.achievements || {});
          setGaragePlates((rows) => rows.filter((row) => row.id !== item.id));
          soldCount += 1;
          totalReward += item.reward;
        } catch (error) {
          pushToast(error instanceof Error ? `Продано ${soldCount} из ${itemsToSell.length}. ${error.message}` : 'Не удалось продать оставшиеся номера', 'error');
          break;
        }
      }
      if (soldCount > 0) {
        pushToast(`Продано номеров: ${soldCount}. Получено ${totalReward.toLocaleString('ru-RU')} ₽`, 'success');
      }
    } finally {
      setIsSellingAll(false);
    }
  }, [garagePlates, isSellingAll, tg, pushToast]);

  const newYearSeasonActive = bonusClock >= Date.parse('2026-12-18T00:00:00Z') && bonusClock < Date.parse('2027-01-13T00:00:00Z');
  const comboRef = useRef<HTMLDialogElement>(null);
  const plate = plates[0] ?? PLATE_KINDS.find(x=>x.id===selectedKind)?.sample ?? 'А777АА 77';
  const requestSpin = (count: number) => {
    if (settings.confirmSpend) setPendingSpinCount(count);
    else handleGenerate(count);
  };
  const useSelectedTicket=ticketSelected&&seasonTickets>0;
  const openByPlate=()=>{
    if(isRolling){skipRollingRef.current=true;return;}
    if(generatingRef.current||pendingSpinCount!==null||batchSummaryOpen||generationHistory!==null||recoveredPlates!==null)return;
    if(generationRecovery){void recoverGeneration();return;}
    if(useSelectedTicket){setTicketSelected(false);handleGenerate(1,true);}
    else requestSpin(batch);
  };
  const activePlateKind = batchResults[0]?.kind ?? selectedKind;
  const plateDisplay = getPlateDisplay(plate, activePlateKind);
  const plateSymbols = isRolling ? rollingSymbols : plateDisplay.body.replace(/\s/g, '').slice(0, 6).split('');
  const livePlateValue = isRolling
    ? rollingSymbols.map((symbol, index) => index < revealedSymbolCount ? symbol : '·').join('')
    : plate;
  const matchedSeries = !isRolling && batchResults[0]?.plate===plate ? regionalSeries(plate, activePlateKind) : '';
  const plateBonuses = getPlateBonuses(livePlateValue, activePlateKind);
  const plateMultiplier = plateBonuses.reduce((total, bonus) => total * bonus.multiplier, 1);
  const previewReward = spinPrices
    ? spinPrices[dropRarity].base * (1 + 5 * plateMultiplier / (20 + plateMultiplier))
    : RARITIES[dropRarity].reward * plateMultiplier;
  const liveDisplayedReward = isRolling
    ? Math.round(previewReward)
    : displayedReward;
  const rarityInfo = RARITIES[dropRarity];
  const region = plateDisplay.region ?? '—';

  const bottomItems: {id:BottomTab;label:string;icon:string}[] = [
    {id:'play',label:'Играть',icon:'▷'}, {id:'garage',label:'Гараж',icon:'⌂'},
    {id:'market',label:'Рынок',icon:'▣'}, {id:'friends',label:'Друзья',icon:'♧'},
    {id:'more',label:'Ещё',icon:'•••'}
  ];

  const renderTopPage = () => {
    if (topTab === 'numbers') return (
      <>
        <BestPlateLeaderboard initData={tg?.initData??''}/>
        <div className="home-mini-events" aria-label="События и режимы">
          <SeasonBanner initData={tg?.initData??''} onOpen={()=>setBottomTab('season')}/>
          <DailyThemeButton initData={tg?.initData??''} selected={dailyTheme} disabled={isRolling} onSelect={t=>{setDailyTheme(t);if(t)setSelectedKind(t.kind as PlateKind);}}/>
          <button type="button" className="home-mini-new-year" onClick={()=>setBottomTab('event')}><b>🎄 Новый год</b><span>2027</span></button>
        </div>
        <section className="home-rewards" aria-label="Бонусы и розыгрыши">
          {([
            ['daily_bonus', '🎁 Ежедневный вход', '+30 000 ₽'],
            ['four_hour_bonus', '🪙 Каждые 4 часа', '+15 000 ₽'],
          ] as const).map(([action, title, amount]) => {
            const until = bonusCooldowns[action];
            const wait = until ? Date.parse(until) - bonusClock : 0;
            return <button key={action} disabled={claimingBonus !== null || wait > 0}
              onClick={() => void claimBonus(action)}>
              <b>{title}</b>
              <span>{amount}</span>
              <strong>{claimingBonus === action ? 'Загрузка…' : wait > 0 ? formatBonusCountdown(wait) : 'Забрать'}</strong>
            </button>;
          })}
          <button onClick={() => pushToast('Лотерея дня скоро начнётся!')}>
            <b>🎟️ Лотерея дня</b><span>Банк 0 ⭐</span><strong>Билет 29 ⭐</strong>
          </button>
          <button disabled={luckActive} onClick={() => void claimLuck()}>
            <b>🍀 Удача ×5</b><span>{luckActive ? 'Активна' : 'На 1 час'}</span>
            <strong>{luckActive ? formatBonusCountdown((luckUntil ?? bonusClock) - bonusClock) : 'Бесплатно'}</strong>
          </button>
        </section>
        <div className={`rarity-progress rarity-${dropRarity}`}><span>{rarityInfo.name}</span><b>{liveDisplayedReward.toLocaleString('ru-RU')} ₽</b></div>
        <div className={`main-plate-card rarity-${dropRarity}${isRolling ? ' is-rolling' : ''}${newYearSeasonActive ? ' winter-snow-card' : ''}`} role="button" tabIndex={0} aria-label={isRolling?'Пропустить прокрутку номера':useSelectedTicket?'Открыть номер за билет':'Открыть '+batch+'× за '+(spinUnitCost*batch).toLocaleString('ru-RU')+' игровых рублей'} onClick={openByPlate} onKeyDown={(event)=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();openByPlate();}}}>
          <div className="main-plate">
            <div className="main-plate-letters">{isRolling ? plateSymbols.map((symbol, index) => <span key={index} className={`plate-symbol ${isRolling && index === revealedSymbolCount - 1 ? 'is-spinning' : ''}`} style={{ visibility: index >= revealedSymbolCount ? 'hidden' : 'visible' }}>{symbol === ' ' ? '\u00a0' : symbol}</span>) : <span className="plate-full-text">{plateDisplay.body}</span>}</div>
            {plateDisplay.region && <div className="main-plate-region"><b>{plateDisplay.region}</b><span className="main-plate-flag"><i /><i /><i /></span><small>RUS</small></div>}
          </div>
        </div>
        {isRolling && <button type="button" className="skip-roll-button" onClick={() => { skipRollingRef.current = true; }}>Пропустить прокрутку</button>}
        <div className="plate-bonus-list compact-plate-bonuses" aria-live="polite">
          <span>{matchedSeries ? 'Спецсерия '+matchedSeries+' ×3' : plateBonuses.length ? plateBonuses.slice(0,2).map(b=>b.label).join(' · ') : isRolling ? 'Комбинация формируется…' : 'Особых комбинаций нет'}</span>
          {!isRolling && <button type="button" style={{background:'transparent',color:'#f4d18c',border:0,padding:'6px',fontSize:12}} onClick={()=>comboRef.current?.showModal()}>Комбинации ({plateBonuses.length+(matchedSeries?1:0)}) ›</button>}
        </div>
        <dialog ref={comboRef} className="market-sell-dialog" aria-label="Комбинации номера" onClick={e=>{if(e.target===e.currentTarget)comboRef.current?.close();e.stopPropagation();}}>
          <div className="market-sell-body">
            <header className="market-sell-header"><div><small>КОМБИНАЦИИ</small><h3>{plate}</h3></div><button type="button" className="market-sell-close" aria-label="Закрыть" onClick={()=>comboRef.current?.close()}>×</button></header>
            <div className="market-sell-totals">
              {plateBonuses.map(b=><div key={b.label}><span>{b.label}</span><b>×{b.multiplier.toLocaleString('ru-RU')}</b></div>)}
              {!plateBonuses.length && <div>Особых сочетаний букв и цифр нет</div>}
              {batchResults[0]?.collectible && batchResults[0]?.plate===plate && <div><span>Коллекционный номер</span><b>Повторно не выпадет</b></div>}
              {matchedSeries && <div><span>Спецсерия {matchedSeries}</span><b>×3 к цене</b></div>}
              <div><span>{batchResults[0]?.plate===plate?'Цена номера':'Пример номера'}</span><b>{batchResults[0]?.plate===plate ? displayedReward.toLocaleString('ru-RU')+' ₽' : '—'}</b></div>
            </div>
            <p className="market-sell-note">Бонусы букв и цифр повышают оценку с учётом редкости. Чем выше оценка, тем меньше прибавка от следующего бонуса. Спецсерия утраивает итоговую цену.</p>
          </div>
        </dialog>
        {plateDisplay.region && <div className="plate-meta">Регион {region} · {REGIONS.find(r=>r.code===region)?.name ?? 'Россия'}</div>}

      </>
    );
    if (topTab === 'cars') return <CarCollectionPreview key="play-containers" playMode initData={tg?.initData ?? ''} onBalance={setBalance} onBack={()=>{setGarageView('cars');setBottomTab('garage');}} />;
    return null;
  };
  const renderAchievements = () => <AchievementsPage initData={tg?.initData??''} xp={xp} level={level} onPlayer={applyAchievementPlayer}/>;

  const finishOnboarding = () => {
    try { window.localStorage.setItem('n0merok-onboarding-v1', 'done'); } catch { /* storage may be unavailable in private webviews */ }
    setShowOnboarding(false);
    setOnboardingStep(0);
  };

  // Hide all gameplay until the Telegram session and authoritative player data are ready.
  if (!ready) return <GameLoadingScreen stage="telegram" />;
  if (!tg?.initData) return <GameLoadingScreen stage="external" />;
  if (subscriptionStatus === 'checking') return <GameLoadingScreen stage="subscription" />;
  if (subscriptionStatus === 'subscribed' && startupProfile !== 'ready') {
    return <GameLoadingScreen stage={startupProfile==='error'?'error':'profile'} error={startupError} onRetry={()=>{setStartupProfile('loading');setStartupRetry(v=>v+1);}} />;
  }
  if (showOnboarding) {
    const steps = [
      { eyebrow: 'ДОБРО ПОЖАЛОВАТЬ', title: 'Твоя коллекция начинается здесь', description: 'Открывай автомобильные номера, находи редкие комбинации и собирай собственный гараж.', icon: '🚘' },
      { eyebrow: 'ПЕРВЫЙ ШАГ', title: 'Открывай новые номера', description: 'Открытие стоит от 1 000 ₽. Красивые цифры и буквы дают множители — чем интереснее комбинация, тем выше награда.', icon: '🎰' },
      { eyebrow: 'ТВОЯ КОЛЛЕКЦИЯ', title: 'Решай, что оставить', description: 'Обычные номера продаются автоматически. Номера стоимостью от 1 000 000 ₽ можно оставить в гараже или продать. Собирай свою коллекцию!', icon: '🏆' },
    ];
    const step = steps[onboardingStep];
    return (
      <main className="onboarding-screen" role="dialog" aria-modal="true" aria-label="Знакомство с N0MEROK">
        <section className="onboarding-card">
          <div className="onboarding-topline"><span className="onboarding-brand">N<span>0</span>MEROK</span><button type="button" className="onboarding-skip" onClick={finishOnboarding}>Пропустить</button></div>
          <div className="onboarding-visual" key={onboardingStep}>
            <div className="onboarding-orbit orbit-one" /><div className="onboarding-orbit orbit-two" />
            <span className="onboarding-main-icon">{step.icon}</span>
            {onboardingStep === 0 && <div className="onboarding-sample-plate"><b>А777АА</b><span><strong>77</strong><small>RUS</small></span></div>}
            {onboardingStep === 1 && <div className="onboarding-reward-chip">×2.5 <small>МНОЖИТЕЛЬ</small></div>}
            {onboardingStep === 2 && <div className="onboarding-garage-chip"><span>🚗</span><span>💎</span><span>👑</span><small>ТВОЙ ГАРАЖ</small></div>}
          </div>
          <div className="onboarding-copy" key={onboardingStep + '-copy'}>
            <span className="onboarding-eyebrow">{step.eyebrow} · 0{onboardingStep + 1}/03</span>
            <h1>{step.title}</h1>
            <p>{step.description}</p>
          </div>
          <div className="onboarding-progress" aria-label={`Шаг ${onboardingStep + 1} из 3`}>
            {steps.map((_, index) => <span key={index} className={index === onboardingStep ? 'active' : index < onboardingStep ? 'complete' : ''} />)}
          </div>
          <div className="onboarding-actions">
            {onboardingStep > 0 && <button type="button" className="onboarding-back" onClick={() => setOnboardingStep((value) => Math.max(0, value - 1))}>Назад</button>}
            <button type="button" className="onboarding-next" onClick={() => onboardingStep < steps.length - 1 ? setOnboardingStep((value) => value + 1) : finishOnboarding()}>
              {onboardingStep < steps.length - 1 ? 'Далее' : 'Начать игру'} <span>→</span>
            </button>
          </div>
          <small className="onboarding-footer">Можно вернуться к игре в любой момент</small>
        </section>
      </main>
    );
  }

  if (subscriptionStatus !== 'subscribed') {
    const failed = subscriptionStatus === 'error';
    return (
      <main className="subscription-screen" role="dialog" aria-modal="true" aria-label="Подписка на Telegram-канал">
        <section className="subscription-card">
          <div className="subscription-brand">N<span>0</span>MEROK</div>
          <div className="subscription-emblem">✦</div>
          <span className="subscription-eyebrow">ПОСЛЕДНИЙ ШАГ</span>
          <h1>Вступи в наше сообщество</h1>
          <p>Подпишись на официальный Telegram-канал N0MEROK, чтобы открыть доступ к игре.</p>
          <a className="subscription-join" href="https://t.me/n0mer0k2027" target="_blank" rel="noopener noreferrer">Подписаться на канал <span>↗</span></a>
          <button type="button" className="subscription-check" onClick={() => setSubscriptionCheckVersion((value) => value + 1)}>
            {failed ? 'Повторить проверку' : 'Я подписался — проверить'}
          </button>
          <div className={failed ? 'subscription-message error' : 'subscription-message'} aria-live="polite">
            {subscriptionMessage || 'После подписки нажми кнопку проверки. Доступ откроется автоматически.'}
          </div>
          <small>Если ты только что подписался, подожди несколько секунд и проверь ещё раз.</small>
        </section>
      </main>
    );
  }

  return (
    <div ref={appScrollRef} className={`app reference-app${bottomTab === 'play' && topTab === 'numbers' ? ' home-screen' : bottomTab === 'play' && topTab === 'cars' ? ' home-screen car-play' : ''}${newYearSeasonActive ? ' winter-season-active' : ''}${!settings.animations ? ' settings-no-animations' : ''}`} style={shopStyles(shopState)} data-shop-vip={vipActive(shopState)?'yes':undefined} data-shop-frame={equippedItem(shopState,'frame')?.id} data-shop-effect={equippedItem(shopState,'effect')?.id} data-shop-garage={equippedItem(shopState,'garage')?.id} data-shop-car={equippedItem(shopState,'car')?.id} data-shop-in-garage={bottomTab==='garage'?'yes':undefined}>
      <header className="game-topbar">
        <button className="menu-circle" onClick={() => setBottomTab('more')}>☰<i/></button>
        <div className="level-pill" title={levelProgress(xp,level).current+' / '+levelProgress(xp,level).needed+' XP'} role="button" tabIndex={0} onClick={()=>setBottomTab('achievements')} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setBottomTab('achievements');}}}><b>Ур. {level}</b><span><i style={{ width: levelProgress(xp,level).percent + '%' }}/></span></div>
        <button type="button" className="clover-pill" aria-label="Открыть удачу и прогресс" title={`До удачи ×5: ${luckProgress.until_100} бросков · до суперудачи ×25: ${luckProgress.until_500} бросков`} onClick={() => setBottomTab('luck')}><span className="clover-ring" style={{ '--luck-progress': `${luckProgress.total_spins % 100}%` } as React.CSSProperties}><span>🍀</span></span><small>{luckProgress.total_spins % 100}/100</small></button>
        <div className="balance"><small>Баланс ›</small><b>{balance.toLocaleString('ru-RU').replace(/\s/g, ' ')}&nbsp;₽</b><div className="balance-gains" aria-live="polite">{balanceGains.map((gain) => <span key={gain.id} className={gain.amount < 0 ? "balance-gain spin-loss" : "balance-gain"}>{formatDelta(gain.amount)}</span>)}</div></div>
      </header>
      <div className="home-mode-row">
        <nav className="play-switch" aria-label="Режим игры" data-mode={bottomTab==='play'?topTab:''}>
          {(['numbers','cars'] as const).map(mode=><button type="button" key={mode}
            aria-pressed={bottomTab==='play' && topTab===mode}
            disabled={isRolling}
            onClick={()=>{setTopTab(mode);setBottomTab('play')}}>
            {mode==='numbers'?'Номера':'Машины'}
          </button>)}
        </nav>
        <button type="button" className="home-shop-button" aria-pressed={bottomTab==='shop'} disabled={isRolling} onClick={()=>setBottomTab('shop')}>
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden="true"><path d="M5 8h14l2 13H3L5 8Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/><path d="M9 9V6a3 3 0 0 1 6 0v3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/><path d="m12 11 1 2.2 2.4.3-1.7 1.7.4 2.4-2.1-1.1-2.1 1.1.4-2.4-1.7-1.7 2.4-.3L12 11Z" fill="currentColor"/></svg>
          <span>Магазин</span>
        </button>
      </div>
      {bottomTab==='play'&&topTab==='cars'&&<div className="event-pills compact-event-pill">
        <button className="new-year-event-pill" onClick={() => setBottomTab('event')}><b>🎄 Новый год 2027</b><span>Открыть ›</span></button>
      </div>}

      {bottomTab === 'play' ? renderTopPage() : bottomTab === 'shop' ? (
        <section className="shop-screen" aria-label="Магазин"><button type="button" className="shop-back-to-game" onClick={()=>setBottomTab('play')}>‹ Вернуться в игру</button><StarsShop tg={tg} state={shopState} refresh={refreshShop} onEquip={equipShop} error={shopError||(!shopInit?'Открой игру через Telegram':'')}/></section>
      ) : bottomTab === 'achievements' ? renderAchievements() : bottomTab==='season'?<SeasonPage initData={tg?.initData??''} onBalance={setBalance} onTickets={setSeasonTickets} onInventoryChanged={async()=>{if(!tg?.initData)return;const {player,garage,luck_progress}=await gameApi<{player:GamePlayer;garage:SavedPlate[];luck_progress:LuckProgress}>(tg.initData,'profile');setBalance(Number(player.coins));setXp(Number(player.xp));setLevel(Number(player.level));setAchievements(player.achievements||{});setSeasonTickets(Number(player.season_tickets??0));if(luck_progress)setLuckProgress(luck_progress);setGaragePlates(garage.map(g=>({id:Number(g.id),plate:g.plate,rarity:g.rarity as Rarity,reward:Number(g.reward),status:'garage' as const,kind:g.plate_kind as PlateKind,seasonalEventId:g.seasonal_event_id??null,isVault:Boolean(g.is_vault)})));}} onBack={()=>setBottomTab('more')}/>:bottomTab==='prestige'?<PrestigePage initData={tg?.initData??''} onPlayer={p=>{applyAchievementPlayer(p);void refreshShop().catch(()=>{});}} onBack={()=>setBottomTab('more')}/>:bottomTab === 'upgrade' ? <PlateUpgrade initData={tg?.initData??''} plateKinds={Object.fromEntries(garagePlates.filter(p=>p.id!=null).map(p=>[String(p.id),p.kind??'civilian']))} animations={settings.animations} onInventoryChanged={refreshUpgradeInventory} onBack={()=>setBottomTab('more')}/> : (
        <section className="bottom-page">
          {bottomTab === 'settings' ? <div className="feature-page settings-page">
            <div className="feature-icon">⚙️</div><span className="event-season-tag">ПЕРСОНАЛИЗАЦИЯ</span><h2>Настройки</h2><p>Настрой игру под себя. Изменения сохраняются автоматически.</p>
            <div className="settings-group">
              <div className="settings-row"><span className="settings-icon">🔊</span><span className="settings-copy"><b>Звуки</b><small>Звуковое сопровождение игры</small></span><button type="button" className={'settings-switch'+(settings.sound?' enabled':'')} role="switch" aria-checked={settings.sound} onClick={() => updateSetting('sound', !settings.sound)}><i/></button></div>
              <div className="settings-row"><span className="settings-icon">📳</span><span className="settings-copy"><b>Вибрация</b><small>Тактильный отклик при действиях</small></span><button type="button" className={'settings-switch'+(settings.haptics?' enabled':'')} role="switch" aria-checked={settings.haptics} onClick={() => updateSetting('haptics', !settings.haptics)}><i/></button></div>
              <div className="settings-row"><span className="settings-icon">✨</span><span className="settings-copy"><b>Анимации</b><small>Плавность и визуальные эффекты</small></span><button type="button" className={'settings-switch'+(settings.animations?' enabled':'')} role="switch" aria-checked={settings.animations} onClick={() => updateSetting('animations', !settings.animations)}><i/></button></div>
              <div className="settings-row"><span className="settings-icon">🛡️</span><span className="settings-copy"><b>Подтверждать открытие</b><small>Показывать стоимость до списания средств</small></span><button type="button" className={'settings-switch'+(settings.confirmSpend?' enabled':'')} role="switch" aria-checked={settings.confirmSpend} onClick={() => updateSetting('confirmSpend', !settings.confirmSpend)}><i/></button></div>
            </div>
            <div className="settings-group"><div className="settings-group-title">ИГРОВОЙ ПРОЦЕСС</div><div className="settings-row settings-batch-row"><span className="settings-icon">🎰</span><span className="settings-copy"><b>Количество открытий</b><small>Выбранное значение будет включаться при запуске игры</small></span><div className="settings-choice">{[1,5,10].map((count) => <button type="button" key={count} className={settings.defaultBatch===count?'selected':''} onClick={() => { updateSetting('defaultBatch', count); setBatch(count); }}>{count}×</button>)}</div></div></div>
            <div className="settings-saved-note">✓ Настройки сохраняются на этом устройстве</div><button className="event-garage-link" onClick={() => setBottomTab('play')}>Вернуться в игру ›</button>
          </div> : bottomTab === 'event' ? <div className="feature-page new-year-event-page">
            <div className="feature-icon">🎄</div>
            <span className="event-season-tag">ЗИМНЯЯ СКАЗКА · СЕЗОННОЕ СОБЫТИЕ 2027</span>
            <h2>Новый Год 2027</h2>
            <p>Собери все 31 подарок и получи единственный новогодний номер с сияющей гирляндой и маленькой ёлкой.</p>
            <button className="event-garage-link" onClick={() => setBottomTab('garage')}>Открыть коллекцию в гараже ›</button>

            <section className="advent-section">
              <div className="advent-section-heading"><span>🏠</span><div><h3>31 день новогодних подарков</h3><small>18 декабря — 17 января · пропущенные подарки можно забрать позже</small></div></div>
              <div className="garland-grand-prize">
                <small>ГЛАВНАЯ НАГРАДА · 31 ИЗ 31</small>
                <div className="event-winter-prize-art">
                  <img src={import.meta.env.BASE_URL+'assets/events/new-year-2027-ng.svg'} alt="Новогодний коллекционный номер НГ2027, регион 77, RUS" width={480} height={122} decoding="async" />
                </div>
                <span>Эксклюзивный номер · ледяное покрытие · золотая рамка</span>
                <b>{Math.min(newYearDailyStatus?.claimed_day_count ?? 0, 31)} / 31 подарков собрано</b>
                <div className="advent-streak-track"><i style={{width: `${Math.min(newYearDailyStatus?.claimed_day_count ?? 0, 31) / 31 * 100}%`}} /></div>
                {newYearDailyStatus?.thirty_one_day_reward_claimed && <em>✓ НАГРАДА ПОЛУЧЕНА</em>}
              </div>
              <div className="advent-streak-panel">
                <div><b>🔥 Серия входов</b><strong>{newYearDailyStatus?.streak ?? 0} дней подряд</strong></div>
                <div className="advent-streak-track"><i style={{width: `${Math.min(newYearDailyStatus?.streak ?? 0, 7) / 7 * 100}%`}} /></div>
                <small>7 дней подряд — гарантированный эксклюзивный номер навсегда.</small>
              </div>
              <div className="advent-houses">
                {NEW_YEAR_ADVENT_DAYS.map((day) => {
                  const claimed = newYearDailyStatus?.claimed_days.includes(day.date) ?? false;
                  const today = newYearDailyStatus?.current_day === day.date;
                  const missed = !claimed && !today && !!newYearDailyStatus?.current_day && day.date < newYearDailyStatus.current_day;
                  const locked = !claimed && !today && !missed;
                  const rewardIndex = Number(day.label);
                  const canClaim = !claimed && (today || missed) && !!newYearDailyStatus?.event_active;
                  return <button type="button" key={day.date} className={`advent-house${claimed ? ' claimed' : today ? ' today' : missed ? ' missed' : locked ? ' locked' : ''}`} disabled={!canClaim || claimingNewYearDaily} onClick={() => void claimNewYearDaily(day.date)}>
                    <small>ДЕНЬ {day.label} · {day.dateLabel}</small><span>{claimed ? '🎁' : day.icon}</span>
                    <b>{claimed ? 'ОТКРЫТО' : today ? 'ЗАБРАТЬ СЕГОДНЯ' : missed ? 'ЗАБРАТЬ ПРОПУЩЕННЫЙ' : 'СКОРО'}</b>
                    <em>{getNewYearDailyReward(rewardIndex).toLocaleString('ru-RU')} ₽</em>
                    <small className="advent-house-task">{day.task}</small>
                  </button>;
                })}
              </div>
              <p className="advent-task-note">Каждый домик — отдельный подарок. Если пропустил день, нажми на любой прошлый незабранный домик: его награда останется доступна. Собери все 31 подарка, чтобы получить главный номер с гирляндой.</p>
            </section>

            <section className="advent-section twelve-days-section">
              <div className="advent-section-heading"><span>🎆</span><div><h3>12 дней Нового года</h3><small>Отдельные мини-события · 1–12 января</small></div></div>
              <div className="advent-streak-panel mini-streak-panel">
                <div><b>✨ Серия мини-событий</b><strong>{newYearDailyStatus?.mini_event_streak ?? 0}/12 дней</strong></div>
                <div className="advent-streak-track"><i style={{width: `${Math.min(newYearDailyStatus?.mini_event_streak ?? 0, 12) / 12 * 100}%`}} /></div>
                <small>Заверши все 12 дней подряд и получи второй эксклюзивный номер.</small>
              </div>
              <div className="twelve-day-grid">
                {NEW_YEAR_TWELVE_DAYS.map((day, index) => {
                  const claimed = newYearDailyStatus?.claimed_days.includes(day.date) ?? false;
                  const today = newYearDailyStatus?.current_day === day.date;
                  const missed = !claimed && !today && !!newYearDailyStatus?.current_day && day.date < newYearDailyStatus.current_day;
                  return <div key={day.date} className={`twelve-day-card${claimed ? ' claimed' : today ? ' today' : missed ? ' missed' : ' locked'}`}>
                    <span>{day.icon}</span><b>ДЕНЬ {index + 1}</b><strong>{day.title}</strong><small>{day.task}</small>
                    <small>{getNewYearDailyReward(index + 15).toLocaleString('ru-RU')} ₽</small>
                    <em>{claimed ? '✓ ПОЛУЧЕНО' : today ? 'СЕГОДНЯ' : missed ? 'ПРОПУЩЕНО' : 'СКОРО'}</em>
                  </div>;
                })}
              </div>
            </section>

            <div className="advent-daily-claim">
              <div><b>{newYearDailyStatus?.claimed_today ? '🎁 Подарок на сегодня получен' : '🎁 Твой подарок ждёт!'}</b>
                <small>{newYearDailyStatus?.event_active ? `Награда дня: ${getNewYearDailyReward(newYearDailyStatus.day_index).toLocaleString('ru-RU')} ₽ · серия сохраняется на сервере` : 'Подарки доступны с 18 декабря по 17 января. Пропущенные дни можно наверстать в календаре.'}</small>
              </div>
              <button className="gold-action" disabled={!newYearDailyStatus?.event_active || newYearDailyStatus.claimed_today || claimingNewYearDaily} onClick={() => void claimNewYearDaily()}>
                {claimingNewYearDaily ? 'ОТКРЫВАЕМ…' : newYearDailyStatus?.claimed_today ? '✓ ПОЛУЧЕНО' : 'ОТКРЫТЬ ДОМИК'}
              </button>
            </div>
            <small className="new-year-event-footnote">Каждый день календаря можно забрать только один раз. Пропущенные дни доступны для догоняющего получения. Эксклюзивные номера нельзя продать или удалить.</small>
            <button className="event-garage-link" onClick={() => setBottomTab('garage')}>Открыть коллекцию в гараже ›</button>
          </div> : bottomTab === 'luck' ? <div className="feature-page luck-progress-page"><div className="feature-icon">🍀</div><h2>Удача</h2><p>Бесплатные гарантированные усиленные броски. Счётчик сохраняется за твоим аккаунтом.</p><div className="luck-milestone-card"><div><b>Удача ×5</b><strong>через {luckProgress.until_100} брос.</strong></div><div className="luck-progress-track"><i style={{width: `${(luckProgress.total_spins % 100)}%`}} /></div><small>{luckProgress.total_spins % 100}/100 до следующей удачи</small></div><div className="luck-milestone-card super"><div><b>Суперудача ×25</b><strong>через {luckProgress.until_500} брос.</strong></div><div className="luck-progress-track"><i style={{width: `${(luckProgress.total_spins % 500) / 5}%`}} /></div><small>{luckProgress.total_spins % 500}/500 до суперудачи</small></div><p className="luck-progress-total">Всего бросков: <b>{luckProgress.total_spins.toLocaleString('ru-RU')}</b></p><p className="luck-progress-note">На каждом 100-м броске выбирается самый дорогой из 5 сгенерированных номеров. На каждом 500-м — самый дорогой из 25. На 500-м срабатывает только суперудача ×25.</p><button className="gold-action" onClick={() => {setBottomTab('play');setTopTab('numbers')}}>К генерации номеров</button></div> : bottomTab === 'garage' ? (garageView==='cars' ? <CarCollectionPreview initData={tg?.initData ?? ''} onBalance={setBalance} onBack={()=>setGarageView('numbers')} /> : <><h2>🚗 Гараж</h2><button className="cc-garage-entry" type="button" onClick={()=>setGarageView('cars')}><span className="cc-entry-icon" aria-hidden="true">🚘</span><span><b>Коллекция машин</b><small>Автомобили и контейнеры</small></span><i aria-hidden="true">›</i></button><section className="saved-numbers-section garage-saved-numbers"><div className="saved-numbers-heading"><h3>Мои номера</h3><b>{garagePlates.length}</b>{garagePlates.some((item) => !item.seasonalEventId && !item.isVault) && <button className="gold-action sell-all-button" disabled={isSellingAll} onClick={() => void sellAllGaragePlates()}>{isSellingAll ? 'Продаём…' : 'Продать всё'}</button>}</div><div className="vault-panel"><div className="vault-panel-heading"><span>🔐 СЕЙФ</span><b>{garagePlates.filter((item) => item.isVault).length} / {vaultSlots}</b></div><p>Личная защищённая витрина. Номера здесь нельзя случайно продать или удалить.</p><div className="vault-actions"><button className="gold-action" disabled={vaultBusy} onClick={() => void buyVaultSlots()}>+5 мест · 119 ⭐</button></div></div>{garagePlates.length === 0 ? <div className="saved-numbers-empty">Сохраняй редкие номера после генерации — они появятся здесь.</div> : <div className="saved-numbers-list">{garagePlates.map((item, index) => <div className="saved-number-row" key={(item.id ?? item.plate) + '-' + index}><div className={`saved-number-copy rarity-${item.rarity}`}>{item.seasonalEventId==='new_year_2027_31days'&&item.plate==='НГ2027 77'?<img className="event-winter-garage-art" src={import.meta.env.BASE_URL+'assets/events/new-year-2027-ng.svg'} alt={item.plate+' RUS'} width={480} height={122} loading="lazy"/>:<GaragePlate plate={item.plate} kind={item.kind}/>}<small>{item.isVault ? '🔒 В сейфе' : item.seasonalEventId ? '🎄 Новогодняя коллекция · навсегда' : RARITIES[item.rarity].name}</small></div><b>{item.seasonalEventId ? 'ЭКСКЛЮЗИВ' : item.reward.toLocaleString('ru-RU') + ' ₽'}</b>{!item.seasonalEventId && <div className="garage-plate-actions"><button disabled={vaultBusy} onClick={() => void toggleVaultPlate(item)}>{item.isVault ? 'Извлечь' : 'В сейф'}</button>
{!item.isVault && (
  <>
    <button onClick={() => void sellSavedPlate(item)}>
      Продать
    </button>

    {!item.seasonalEventId && item.id != null && (
      <MarketSellButton
        initData={tg?.initData ?? ''}
        itemType="plate"
        itemId={item.id}
        itemName={item.plate}
      />
    )}
  </>
)}
</div>}</div>)}</div>}</section></>) :
          
bottomTab === 'market' ? (
  <Market
    initData={tg?.initData ?? ''}
    onRefresh={async () => {
      if (!tg?.initData) return;

      const { player, garage } = await gameApi<{
        player: GamePlayer;
        garage: SavedPlate[];
      }>(tg.initData, 'profile');

      setBalance(Number(player.coins));

      setGaragePlates((garage || []).map(item => ({
        id: Number(item.id),
        plate: item.plate,
        rarity: item.rarity as Rarity,
        reward: Number(item.reward || 0),
        status: 'garage' as const,
        kind: item.plate_kind as PlateKind,
        seasonalEventId: item.seasonal_event_id ?? null,
        isVault: Boolean(item.is_vault),
      })));
    }}
  />
) :

          bottomTab === 'friends' ? <FriendsPage initData={tg?.initData??''} onBalance={setBalance} onChanged={()=>setStartupRetry(v=>v+1)}/> :
          <MoreMenu state={shopState} level={level} xp={xp} balance={balance} plateCount={garagePlates.length} onNavigate={destination=>{if(destination==='daily')setDailyMissionOpen(true);else setBottomTab(destination);}}/>}
        </section>
      )}

      {bottomTab === 'play' && topTab === 'numbers' && (
        <div className="bottom-roll-dock plate-tap-dock">
          <div className="game-controls">
            <button disabled={isRolling} onClick={() => setCountryModalOpen(true)}>{COUNTRIES.find((x)=>x.code===selectedCountry)?.flag} {COUNTRIES.find((x)=>x.code===selectedCountry)?.name} <span>{PLATE_KINDS.find((x)=>x.id===selectedKind)?.name}⌄</span></button>
            {spinPrices && <label className="spin-tier">{useSelectedTicket?'Обычные':spinLabels[minimum]} ⌄<select aria-label="Минимальная редкость" value={minimum}
              disabled={isRolling||useSelectedTicket} onChange={event => setMinimum(event.target.value as Rarity)}>
              {(Object.keys(spinLabels) as Rarity[]).map(tier =>
                <option key={tier} value={tier}>{spinLabels[tier]}</option>)}
            </select></label>}
            <button type="button" className="plate-ticket-inline" aria-label={'Бесплатные билеты: '+seasonTickets} title="Билет: один обычный номер бесплатно" aria-pressed={useSelectedTicket} disabled={isRolling||seasonTickets===0} onClick={()=>setTicketSelected(v=>!v)}><span>🎟</span><b>{seasonTickets}</b></button>
            <button disabled={isRolling||useSelectedTicket} onClick={() => setBatch(batch === 1 ? 5 : batch === 5 ? 10 : 1)}>{useSelectedTicket?1:batch}×</button>
          </div>

          <button type="button" className="gold-action" disabled={isRolling||historyBusy} onClick={()=>void openGenerationHistory()}>История генераций</button>
          {generationRecovery&&!isRolling&&<button type="button" className="gold-action" onClick={()=>void recoverGeneration()}>Восстановить предыдущую генерацию</button>}
          <div className="plate-tap-price" aria-live="polite"><span>{isRolling?'Генерация…':'Нажми на номер'}</span><b>{useSelectedTicket?'Бесплатно · 1×':(spinUnitCost*batch).toLocaleString('ru-RU')+' ₽ · '+batch+'×'}</b></div>
        </div>
      )}
      {generationHistory!==null&&<div className="batch-summary-backdrop"><section className="spin-confirm-dialog" role="dialog" aria-modal="true" aria-label="История генераций"><h2>История генераций</h2><p>Последние платные операции. Просмотр истории не списывает монеты.</p><div style={{maxHeight:'45vh',overflowY:'auto'}}>{generationHistory.length===0?<p>Нет операций нового формата.</p>:generationHistory.map(row=><div key={row.requestId}><small>{new Date(row.createdAt).toLocaleString('ru-RU')}</small><p>Потрачено: {Number(row.spent).toLocaleString('ru-RU')} ₽</p>{row.plates.map((p,i)=><div key={i}>{p}</div>)}{!row.acknowledged&&<button type="button" disabled={historyBusy} onClick={()=>void confirmHistoryResult(row)}>Результат просмотрен</button>}<hr/></div>)}</div><button type="button" className="gold-action" disabled={historyBusy} onClick={()=>setGenerationHistory(null)}>Закрыть</button></section></div>}
      {recoveredPlates!==null&&<div className="batch-summary-backdrop"><section className="spin-confirm-dialog" role="dialog" aria-modal="true" aria-label="Восстановленная генерация"><h2>Результат восстановлен</h2><p>Исторический результат операции. Баланс и гараж обновлены по данным сервера.</p>{recoveredPlates.map((item,i)=><div key={i}>{item}</div>)}<button type="button" className="gold-action" onClick={()=>setRecoveredPlates(null)}>Закрыть</button></section></div>}
      {pendingSpinCount !== null && <div className="batch-summary-backdrop"><section className="spin-confirm-dialog" role="dialog" aria-modal="true"><div className="feature-icon">🎰</div><h2>Подтвердить открытие?</h2>{spinPrices && <p><b>{spinLabels[minimum]}</b> · Гарантия редкости. Цена продажи может быть ниже стоимости открытия. Номера дороже 3 млн ₽ редких высших категорий имеют дополнительное ограничение шанса и не повторяются, пока находятся у любого игрока.</p>}<p>Будет открыто <b>{pendingSpinCount} {pendingSpinCount === 1 ? 'номер' : 'номеров'}</b>. Стоимость: <b>{(spinUnitCost * pendingSpinCount).toLocaleString('ru-RU')} ₽</b>.</p><div className="spin-confirm-actions"><button type="button" onClick={() => setPendingSpinCount(null)}>Отмена</button><button type="button" className="gold-action" onClick={() => { const count = pendingSpinCount; setPendingSpinCount(null); handleGenerate(count); }}>Подтвердить</button></div></section></div>}
      <nav className="bottom-game-nav">
        {bottomItems.map(item=><button key={item.id} className={bottomTab===item.id?'active':''} onClick={()=>setBottomTab(item.id)}><span>{item.icon}</span><b>{item.label}</b></button>)}
      </nav>
      {batchSummaryOpen && batchResults.length > 0 && <BatchResultsDialog
        rows={batchResults.map(row=>({...row,...getPlateDisplay(row.plate,row.kind??'civilian'),rarityLabel:RARITIES[row.rarity].name,series:regionalSeries(row.plate,row.kind??'civilian')}))}
        spent={batchSpent} onClose={()=>setBatchSummaryOpen(false)} onSell={sellResult} onKeep={keepResult}/>}
      {countryModalOpen && <div className="selector-backdrop" onClick={()=>setCountryModalOpen(false)}><section className="selector-sheet country-sheet" onClick={e=>e.stopPropagation()}><div className="sheet-handle"/><h2>Какие номера крутить</h2><p>У каждой страны свой кошелёк</p><div className="country-grid">{COUNTRIES.map(x=><button key={x.code} disabled={!x.enabled} className={selectedCountry===x.code?'chosen':''} onClick={()=>{setSelectedCountry(x.code);setCountryModalOpen(false);setKindModalOpen(true);}}>{x.flag} {x.name}{!x.enabled&&<small>Скоро</small>}</button>)}</div><p className="selector-note">Иностранные форматы подключаются отдельно. Сейчас доступна генерация российских номеров.</p></section></div>}
      {kindModalOpen && <div className="selector-backdrop" onClick={()=>setKindModalOpen(false)}><section className="selector-sheet" onClick={e=>e.stopPropagation()}><div className="sheet-handle"/><h2>Тип номера</h2><div className="kind-list">{PLATE_KINDS.map(x=>{const sampleDisplay=getPlateDisplay(x.sample,x.id);return <button key={x.id} className={selectedKind===x.id?'chosen':''} onClick={()=>{setDailyTheme(null);setSelectedKind(x.id);setKindModalOpen(false);}}><span className="main-plate kind-plate-preview"><span className="main-plate-letters"><span className="plate-full-text">{sampleDisplay.body}</span></span>{sampleDisplay.region && <span className="main-plate-region"><b>{sampleDisplay.region}</b><span className="main-plate-flag"><i /><i /><i /></span><small>RUS</small></span>}</span><span><b>{x.name}</b>{x.id!=='civilian'&&<small className="kind-combo-hint" title={specialPlateExamples(x.id).join(' · ')}>{specialPlateExamples(x.id).length} особых комбинаций</small>}<small>{x.sample}</small></span>{selectedKind===x.id&&<i>✓</i>}</button>})}</div><button className="region-entry" onClick={()=>{setKindModalOpen(false);setRegionModalOpen(true);}}>📍 Регион: {selectedRegion} <span>›</span></button></section></div>}
      {regionModalOpen && <div className="selector-backdrop" onClick={()=>setRegionModalOpen(false)}><section className="selector-sheet region-sheet" onClick={e=>e.stopPropagation()}><div className="sheet-handle"/><h2>Регион</h2><p>{selectedKind==='civilian' ? <>Блатные номера и спецсерии · {specialCount} сочетание букв и региона. Введи серию, например АМР, чтобы найти регионы с бонусом ×3.</> : 'Номера выпадут только выбранного региона.'}</p><input className="region-search" value={regionSearch} onChange={e=>setRegionSearch(e.target.value)} placeholder="Код, название или серия"/><div className="region-options"><button className={selectedRegion==='*'?'chosen':''} onClick={()=>{setSelectedRegion('*');setRegionModalOpen(false);}}><b>🎲</b><span><strong>Любой регион</strong><small>Случайный регион</small></span></button>{REGIONS.filter(x=>(x.code+' '+x.name).toLowerCase().includes(regionSearch.trim().toLowerCase()) || (selectedKind==='civilian' && specialByRegion.get(x.code)?.includes(regionSearch.trim().toUpperCase()))).map(x=><button key={x.code} className={selectedRegion===x.code?'chosen':''} onClick={()=>{setSelectedRegion(x.code);setRegionModalOpen(false);}}><b>{x.code}</b><span><strong>{x.name}</strong>{selectedKind==='civilian' && specialByRegion.has(x.code) && <small>{specialByRegion.get(x.code)?.includes(regionSearch.trim().toUpperCase()) ? regionSearch.trim().toUpperCase() : specialByRegion.get(x.code)?.slice(0,3).join(' · ')} ×3</small>}</span></button>)}</div><small className="wallet-note">Кошелёк: {balance.toLocaleString('ru-RU')} ₽</small></section></div>}
      {streakOpen&&loginStreak&&<LoginStreak initData={tg?.initData??''} initial={loginStreak} onBalance={setBalance} onClose={()=>setStreakOpen(false)}/>}
      {dailyMissionOpen&&!streakOpen&&<DailyMission initData={tg?.initData??''} onClose={()=>setDailyMissionOpen(false)} onBalance={setBalance}/>}
      <Toast toasts={toasts}/>
    </div>
  );
}

import {AutoClubs} from './components/AutoClubs';
import {historicalSeries,seriesFactor,seriesHint} from './lib/historicalSeries';
import {DailyLottery} from './components/DailyLottery';
import {LuxIcon,type LuxSymbol} from './components/LuxIcon';
import {LiveFeed} from './components/LiveFeed';
import {seriesName,seriesExample} from './lib/plateSeries';
import { Casino } from './components/Casino';
import {DropLight,RewardLabel} from './components/DropFeedback';
import {GameDialog} from './components/GameDialog';
import {WinterPage,LuckPage,type NewYearDailyStatus} from './components/Rewards';
import { LicensePlate } from './components/LicensePlate';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { ToastMessage } from './types';
import { useTelegram } from './hooks/useTelegram';
import { GameLoadingScreen } from './components/GameLoadingScreen';
import { Toast } from './components/Toast';
import { specialPlateBonuses, specialPlateExamples } from './lib/specialPlateBonuses';
import { StarsShop, equippedItem, shopStyles, vipActive, type ShopState } from './components/StarsShop';
import './styles/home.css';
import './styles/garage-refresh.css';
import { canSell,readStars } from './lib/garageFavorites';
import { DEFAULT_GARAGE_FILTERS, type GarageFilters } from './lib/garageFilters';
import { GarageCatalog } from './components/GarageCatalog';
import { MoreMenu } from './components/MoreMenu';
import { WorldPage } from './components/WorldPage';
import { BusinessPage } from './components/BusinessPage';
import { CraftPage } from './components/CraftPage';
import { SeasonPage, PrestigePage, SeasonBanner } from './components/SeasonPage';
import { FriendsPage } from './components/Social';
import { DailyThemeButton, type DailyTheme } from './components/DailyThemeButton';
import { LoginStreak, type StreakState } from './components/LoginStreak';
import { DailyMission } from './components/DailyMission';
import { PlateUpgrade } from './components/PlateUpgrade';
import { getPlateDisplay } from './components/GaragePlate';
import { BatchResultsDialog } from './components/BatchResultsDialog';
import {Contracts,SaleSwitch} from './components/Contracts';
import {PlateAlbum} from './components/PlateAlbum';
import { AchievementsPage } from './components/AchievementsPage';
import { levelProgress } from './lib/levelProgress';
import { CarCollectionPreview, RaceShortcut } from './components/CarCollectionPreview';
import { Market } from './components/Market';
import './components/Market.css';
import { hapticImpact, hapticNotify } from './lib/telegram';
import { gameApi, type GamePlayer, type SavedPlate, type LuckProgress } from './lib/gameApi';
import './components/Market.css';

import { PLATE_RARITIES as RARITIES, PLATE_RARITY_PLURALS as spinLabels, type PlateRarity as Rarity, type PlateSpinPrices as SpinPrices } from './config/plateRarities';
function formatDelta(amount: number) {
  return (amount > 0 ? '+' : amount < 0 ? '−' : '') + Math.abs(amount).toLocaleString('ru-RU') + ' ₽';
}
type PlateBonus = { label: string; multiplier: number };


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
{id:'civilian',name:'Гражданский',sample:'А777АА 77'},{id:'taxi',name:'Такси',sample:'АА 123 77'},{id:'police',name:'Полиция',sample:'А 1234 77'},{id:'military',name:'Военный',sample:'1234 АА 77'},{id:'diplomatic',name:'Дипломатический',sample:'222 CD 0 77'},{id:'motorcycle',name:'Мотоцикл',sample:'1234 АА 77'},{id:'trailer',name:'Прицеп',sample:'АА 1234 77'},{id:'transit',name:'Транзитный',sample:'Т 123 АА 77'},{id:'scooter',name:'Самокат курьера',sample:'🛴 • 123АА'},{id:'courier',name:'Рюкзак курьера',sample:'🎒 • 123АА'},{id:'tractor',name:'Тракторный',sample:'1234 АА 77'},{id:'soviet',name:'Советский',sample:'А 001 АА 77'}];
const COUNTRIES=[{flag:'🇷🇺',name:'Россия',code:'RU',enabled:true},{flag:'🇧🇾',name:'Беларусь',code:'BY'},{flag:'🇰🇿',name:'Казахстан',code:'KZ'},{flag:'🇦🇪',name:'ОАЭ',code:'AE'},{flag:'🇦🇧',name:'Абхазия',code:'AB'},{flag:'🇺🇦',name:'Украина',code:'UA'},{flag:'🇩🇪',name:'Германия',code:'DE'},{flag:'🇦🇿',name:'Азербайджан',code:'AZ'},{flag:'🇦🇲',name:'Армения',code:'AM'},{flag:'🇬🇪',name:'Грузия',code:'GE'},{flag:'🇺🇸',name:'США',code:'US'},{flag:'🇺🇿',name:'Узбекистан',code:'UZ'},{flag:'🇬🇧',name:'Великобритания',code:'GB'},{flag:'🇨🇳',name:'Китай',code:'CN'},{flag:'🇹🇷',name:'Турция',code:'TR'},{flag:'🇰🇬',name:'Киргизия',code:'KG'}];
const REGIONS:Array<{code:string;name:string;multiplier:number}>=[{code:'01',name:'Республика Адыгея',multiplier:1.3},{code:'02',name:'Республика Башкортостан',multiplier:1.2},{code:'03',name:'Республика Бурятия',multiplier:1},{code:'04',name:'Республика Алтай',multiplier:1},{code:'05',name:'Республика Дагестан',multiplier:1},{code:'06',name:'Республика Ингушетия',multiplier:1},{code:'07',name:'Кабардино-Балкарская Республика',multiplier:1},{code:'08',name:'Республика Калмыкия',multiplier:1},{code:'09',name:'Карачаево-Черкесская Республика',multiplier:1},{code:'10',name:'Республика Карелия',multiplier:1},{code:'11',name:'Республика Коми',multiplier:1},{code:'12',name:'Республика Марий Эл',multiplier:1},{code:'13',name:'Республика Мордовия',multiplier:1},{code:'14',name:'Республика Саха (Якутия)',multiplier:1},{code:'15',name:'Республика Северная Осетия — Алания',multiplier:1},{code:'16',name:'Республика Татарстан',multiplier:1.2},{code:'17',name:'Республика Тыва',multiplier:1},{code:'18',name:'Удмуртская Республика',multiplier:1},{code:'19',name:'Республика Хакасия',multiplier:1},{code:'21',name:'Чувашская Республика',multiplier:1},{code:'22',name:'Алтайский край',multiplier:1},{code:'23',name:'Краснодарский край',multiplier:1.2},{code:'24',name:'Красноярский край',multiplier:1.2},{code:'25',name:'Приморский край',multiplier:1},{code:'26',name:'Ставропольский край',multiplier:1},{code:'27',name:'Хабаровский край',multiplier:1},{code:'28',name:'Амурская область',multiplier:1},{code:'29',name:'Архангельская область',multiplier:1},{code:'30',name:'Астраханская область',multiplier:1},{code:'31',name:'Белгородская область',multiplier:1},{code:'32',name:'Брянская область',multiplier:1},{code:'33',name:'Владимирская область',multiplier:1},{code:'34',name:'Волгоградская область',multiplier:1},{code:'35',name:'Вологодская область',multiplier:1},{code:'36',name:'Воронежская область',multiplier:1},{code:'37',name:'Ивановская область',multiplier:1},{code:'38',name:'Иркутская область',multiplier:1},{code:'39',name:'Калининградская область',multiplier:1},{code:'40',name:'Калужская область',multiplier:1},{code:'41',name:'Камчатский край',multiplier:1},{code:'42',name:'Кемеровская область — Кузбасс',multiplier:1},{code:'43',name:'Кировская область',multiplier:1},{code:'44',name:'Костромская область',multiplier:1},{code:'45',name:'Курганская область',multiplier:1},{code:'46',name:'Курская область',multiplier:1},{code:'47',name:'Ленинградская область',multiplier:1},{code:'48',name:'Липецкая область',multiplier:1},{code:'49',name:'Магаданская область',multiplier:1},{code:'50',name:'Московская область',multiplier:1.2},{code:'51',name:'Мурманская область',multiplier:1},{code:'52',name:'Нижегородская область',multiplier:1.2},{code:'53',name:'Новгородская область',multiplier:1},{code:'54',name:'Новосибирская область',multiplier:3},{code:'55',name:'Омская область',multiplier:1},{code:'56',name:'Оренбургская область',multiplier:1},{code:'57',name:'Орловская область',multiplier:1},{code:'58',name:'Пензенская область',multiplier:1},{code:'59',name:'Пермский край',multiplier:1},{code:'60',name:'Псковская область',multiplier:1},{code:'61',name:'Ростовская область',multiplier:1.2},{code:'62',name:'Рязанская область',multiplier:1},{code:'63',name:'Самарская область',multiplier:1},{code:'64',name:'Саратовская область',multiplier:1},{code:'65',name:'Сахалинская область',multiplier:1},{code:'66',name:'Свердловская область',multiplier:1.3},{code:'67',name:'Смоленская область',multiplier:1},{code:'68',name:'Тамбовская область',multiplier:1},{code:'69',name:'Тверская область',multiplier:1},{code:'70',name:'Томская область',multiplier:1},{code:'71',name:'Тульская область',multiplier:1},{code:'72',name:'Тюменская область',multiplier:1},{code:'73',name:'Ульяновская область',multiplier:1},{code:'74',name:'Челябинская область',multiplier:1},{code:'75',name:'Забайкальский край',multiplier:1},{code:'76',name:'Ярославская область',multiplier:1},{code:'77',name:'Москва',multiplier:2.3},{code:'78',name:'Санкт-Петербург',multiplier:1.4},{code:'79',name:'Еврейская автономная область',multiplier:1},{code:'80',name:'Донецкая Народная Республика',multiplier:1},{code:'81',name:'Луганская Народная Республика',multiplier:1},{code:'82',name:'Республика Крым',multiplier:1},{code:'83',name:'Ненецкий автономный округ',multiplier:1},{code:'84',name:'Херсонская область',multiplier:1},{code:'85',name:'Запорожская область',multiplier:1},{code:'86',name:'Ханты-Мансийский автономный округ — Югра',multiplier:1.4},{code:'87',name:'Чукотский автономный округ',multiplier:1},{code:'89',name:'Ямало-Ненецкий автономный округ',multiplier:1.5},{code:'90',name:'Московская область',multiplier:1},{code:'92',name:'Севастополь',multiplier:1},{code:'93',name:'Краснодарский край',multiplier:1},{code:'94',name:'Байконур',multiplier:1},{code:'95',name:'Чеченская Республика',multiplier:1},{code:'96',name:'Свердловская область',multiplier:1},{code:'97',name:'Москва',multiplier:1.6},{code:'98',name:'Санкт-Петербург',multiplier:1},{code:'99',name:'Москва',multiplier:1.8},{code:'101',name:'Республика Адыгея',multiplier:1},{code:'102',name:'Республика Башкортостан',multiplier:1},{code:'105',name:'Республика Дагестан',multiplier:1},{code:'113',name:'Республика Мордовия',multiplier:1},{code:'116',name:'Республика Татарстан',multiplier:1},{code:'121',name:'Чувашская Республика',multiplier:1},{code:'122',name:'Алтайский край',multiplier:1},{code:'123',name:'Краснодарский край',multiplier:1},{code:'124',name:'Красноярский край',multiplier:1},{code:'125',name:'Приморский край',multiplier:1},{code:'126',name:'Ставропольский край',multiplier:1},{code:'131',name:'Белгородская область',multiplier:1},{code:'133',name:'Владимирская область',multiplier:1},{code:'134',name:'Волгоградская область',multiplier:1},{code:'136',name:'Воронежская область',multiplier:1},{code:'138',name:'Иркутская область',multiplier:1},{code:'142',name:'Кемеровская область — Кузбасс',multiplier:1},{code:'147',name:'Ленинградская область',multiplier:1},{code:'150',name:'Московская область',multiplier:1},{code:'152',name:'Нижегородская область',multiplier:1},{code:'154',name:'Новосибирская область',multiplier:1},{code:'155',name:'Омская область',multiplier:1},{code:'156',name:'Оренбургская область',multiplier:1},{code:'159',name:'Пермский край',multiplier:1},{code:'161',name:'Ростовская область',multiplier:1},{code:'163',name:'Самарская область',multiplier:1},{code:'164',name:'Саратовская область',multiplier:1},{code:'166',name:'Свердловская область',multiplier:1},{code:'172',name:'Тюменская область',multiplier:1},{code:'173',name:'Ульяновская область',multiplier:1},{code:'174',name:'Челябинская область',multiplier:1},{code:'177',name:'Москва',multiplier:1.6},{code:'178',name:'Санкт-Петербург',multiplier:1},{code:'180',name:'Донецкая Народная Республика',multiplier:1},{code:'181',name:'Луганская Народная Республика',multiplier:1},{code:'184',name:'Херсонская область',multiplier:1},{code:'185',name:'Запорожская область',multiplier:1},{code:'186',name:'Ханты-Мансийский автономный округ — Югра',multiplier:1},{code:'190',name:'Московская область',multiplier:1},{code:'193',name:'Краснодарский край',multiplier:1},{code:'196',name:'Свердловская область',multiplier:1},{code:'197',name:'Москва',multiplier:1},{code:'198',name:'Санкт-Петербург',multiplier:1},{code:'199',name:'Москва',multiplier:1},{code:'224',name:'Красноярский край',multiplier:1},{code:'250',name:'Московская область',multiplier:1},{code:'252',name:'Нижегородская область',multiplier:1},{code:'323',name:'Краснодарский край',multiplier:1},{code:'550',name:'Московская область',multiplier:1},{code:'702',name:'Республика Башкортостан',multiplier:1},{code:'716',name:'Республика Татарстан',multiplier:1},{code:'750',name:'Московская область',multiplier:1},{code:'761',name:'Ростовская область',multiplier:1},{code:'763',name:'Самарская область',multiplier:1},{code:'774',name:'Челябинская область',multiplier:1},{code:'777',name:'Москва',multiplier:2.3},{code:'778',name:'Санкт-Петербург',multiplier:1},{code:'790',name:'Московская область',multiplier:1},{code:'797',name:'Москва',multiplier:1},{code:'799',name:'Москва',multiplier:1},{code:'977',name:'Москва',multiplier:1},{code:'997',name:'Москва',multiplier:1}];
const regionNames=new Map(REGIONS.map(region=>[region.code,region.name]));
function garageRegion(item:{plate:string;kind?:PlateKind}){
  const code=getPlateDisplay(item.plate,item.kind).region;
  return code ? regionNames.get(code)??'' : '';
}
type BottomTab = 'clubs' | 'contracts' | 'album' | 'winter' | 'casino' | 'play' | 'garage' | 'market' | 'friends' | 'more' | 'luck' | 'event' | 'settings' | 'shop' | 'achievements' | 'upgrade' | 'season' | 'prestige' | 'world' | 'business' | 'craft';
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


export default function App() {
  const { tg, ready } = useTelegram();
  const [adminSession,setAdminSession]=useState('');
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
  const [openProfile,setOpenProfile]=useState(false);
  const [bottomTab, setBottomTab] = useState<BottomTab>('play');
  useEffect(()=>{if(bottomTab!=='market')setOpenProfile(false);},[bottomTab]);
  const lastMainTab=useRef<BottomTab>('play');
  const [raceOpen,setRaceOpen]=useState(false);
  const [sceneOpen,setSceneOpen]=useState(false);
  const [scene,setScene]=useState(()=>{
    try {return localStorage.getItem('n0merok-garage-scene')||'auto';} catch {return 'auto';}
  });
  const [garageView,setGarageView]=useState<'numbers'|'cars'|'containers'>('numbers');
  const [collectorBusy,setCollectorBusy]=useState(false);
  const [starKey,setStarKey]=useState('');
  const [stars,setStars]=useState<Set<number>|null>(null);
  useEffect(()=>{
    if(!starKey)return;
    function sync(){
      try {setStars(readStars(localStorage,starKey));}
      catch {setStars(null);}
    }
    sync();
    window.addEventListener('storage',sync);
    window.addEventListener('focus',sync);
    return ()=>{window.removeEventListener('storage',sync);window.removeEventListener('focus',sync);};
  },[starKey]);
  const [garageFilters,setGarageFilters]=useState<GarageFilters>(DEFAULT_GARAGE_FILTERS);
  useEffect(()=>{if(bottomTab!=='garage'){setGarageView('numbers');setSceneOpen(false);}},[bottomTab]);
  const [settingsSaved,setSettingsSaved]=useState<boolean|null>(null);
  const [settings, setSettings] = useState(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem('n0merok-settings') || '{}');
      return { sound: saved.sound !== false, haptics: saved.haptics !== false, animations: saved.animations !== false, confirmSpend: saved.confirmSpend === true, defaultBatch: [1, 5, 10].includes(saved.defaultBatch) ? saved.defaultBatch : 1 };
    } catch { return { sound: true, haptics: true, animations: true, confirmSpend: false, defaultBatch: 1 }; }
  });
  const updateSetting = <K extends keyof typeof settings>(key: K, value: (typeof settings)[K]) => setSettings(current => ({ ...current, [key]: value }));
  const [topTab, setTopTab] = useState<TopTab>('numbers');
  const appScrollRef = useRef<HTMLDivElement>(null);
  const [reducedMotion,setReducedMotion]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const animate=settings.animations&&!reducedMotion;
  useEffect(()=>{
    const media=window.matchMedia('(prefers-reduced-motion: reduce)');
    const update=()=>setReducedMotion(media.matches);
    media.addEventListener('change',update);
    return ()=>media.removeEventListener('change',update);
  },[]);
  useLayoutEffect(()=>{
    const page=appScrollRef.current;
    if(!page)return;
    page.scrollTop=0;
    if(!animate||!page.animate)return;
    const transitions=Array.from(page.children).filter(el=>
      !el.matches('.bottom-game-nav,.plate-tap-dock,dialog,[role=dialog],.game-topbar,.home-mode-row,.lux-head,.lux-mode,.game-dialog')
    ).map(el=>el.animate([{opacity:.6,translate:'0 5px'},{opacity:1,translate:'0 0'}],{duration:190,easing:'cubic-bezier(.2,.75,.3,1)'}));
    return ()=>transitions.forEach(a=>a.cancel());
  },[bottomTab,topTab,garageView,animate]);
  const [plates, setPlates] = useState<string[]>([]);
  const [isRolling, setIsRolling] = useState(false);
  const [dropRarity, setDropRarity] = useState<Rarity>('common');
  const [rollingReward, setRollingReward] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [countryModalOpen,setCountryModalOpen]=useState(false);
  const [chosenExample,setChosenExample]=useState<number|null>(null);
  const [exampleIndex,nextExample]=useState(0);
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
  type PlateItem = { saleDay?:string; collectible?: boolean; plate: string; rarity: Rarity; reward: number; status: ResultStatus; id?: number; kind?: PlateKind; seasonalEventId?: string | null; isVault?: boolean };
  const [batchResults, setBatchResults] = useState<PlateItem[]>([]);
  const [garagePlates, setGaragePlates] = useState<PlateItem[]>([]);

  const [seasonTickets,setSeasonTickets]=useState(0);
  const [ticketRun,setTicketRun]=useState<{done:number;total:number;stopping?:boolean}|null>(null);
  const stopTickets=useRef(false);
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
  const [balanceGain,setBalanceGain]=useState<{id:number;amount:number}|null>(null);
  const previousBalance=useRef<number|null>(null);
  const balanceGainIdRef = useRef(0);
  const [claimingBonus, setClaimingBonus] = useState<'daily_bonus' | 'four_hour_bonus' | null>(null);
  const [bonusCooldowns, setBonusCooldowns] = useState<{ daily_bonus: string | null; four_hour_bonus: string | null }>({ daily_bonus: null, four_hour_bonus: null });
  const [bonusOpen,setBonusOpen]=useState(false);
  const [lotteryOpen,setLotteryOpen]=useState(false);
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
  const spinRevision=useRef(0);
  const [litSpin,setLitSpin]=useState(0);
  useEffect(()=>{
    if(!litSpin)return;
    const timer=window.setTimeout(()=>setLitSpin(0),1100);
    return ()=>window.clearTimeout(timer);
  },[litSpin]);
  const [rollingSymbols, setRollingSymbols] = useState<string[]>(['А', '7', '7', '7', 'А', 'А']);
  const [revealedSymbolCount, setRevealedSymbolCount] = useState(6);

  const noticeId=useRef(0);
  const dismissToast=useCallback((id:string)=>setToasts(prev=>prev.filter(t=>t.id!==id)),[]);
  const pushToast=useCallback((text:string,type:ToastMessage['type']='info')=>{
    const entry={id:String(++noticeId.current),text,type};
    setToasts(prev=>{
      if(prev.some(t=>t.text===text&&t.type===type))return prev;
      const rest=prev.filter(t=>t.text!==text);
      if(type==='error')return [entry,...rest].slice(0,3);
      return [...rest.slice(0,2),entry];
    });
  },[]);
  const [autoSell,setAutoSell]=useState(true);
  const [savingSale,setSavingSale]=useState(false);
  const salePrefs={auto:autoSell,saving:savingSale,toggle:async()=>{
    if(savingSale||!tg?.initData)return;
    setSavingSale(true);
    try{
      const r=await gameApi<{plate_auto_sell:boolean}>(tg.initData,'plate_auto_sell',{enabled:!autoSell});
      setAutoSell(r.plate_auto_sell);
      pushToast(r.plate_auto_sell?'Автопродажа включена':'Новые номера сохраняются в гараже','success');
    }catch{pushToast('Не удалось изменить автопродажу','error');}
    finally{setSavingSale(false);}
  }};
  const currentToast=toasts[0];
  useEffect(()=>{
    if(!currentToast)return;
    const timeout=window.setTimeout(()=>dismissToast(currentToast.id),currentToast.type==='error'?6000:3000);
    return ()=>window.clearTimeout(timeout);
  },[currentToast,dismissToast]);
  useLayoutEffect(()=>{
    setToasts(prev=>prev.filter(t=>t.type==='error'));
    setBalanceGain(null);
  },[bottomTab,topTab,garageView]);
  // Ignore the initial profile. Settle a batch once the result dialog is closed.
  useLayoutEffect(()=>{
    if(startupProfile!=='ready'){previousBalance.current=null;return;}
    if(isRolling||batchSummaryOpen)return;
    const before=previousBalance.current;
    previousBalance.current=balance;
    if(before!==null&&before!==balance&&Number.isFinite(balance-before)){
      setBalanceGain({id:++balanceGainIdRef.current,amount:balance-before});
    }
  },[balance,isRolling,batchSummaryOpen,startupProfile]);
  useEffect(()=>{
    if(!balanceGain)return;
    const timer=window.setTimeout(()=>setBalanceGain(null),1900);
    return ()=>window.clearTimeout(timer);
  },[balanceGain]);
  const feedback=<Toast toasts={toasts} onDismiss={dismissToast}/>;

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
      if (!result.claimed) pushToast('Подарок за этот день уже получен.', 'info');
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

  const fundsNotice = 'Недостаточно денег для открытия';
  const handleGenerate = useCallback((count: number = batch,useTicket=false,confirmed=false) => {
    if (generatingRef.current) return;
    if (savingSale){pushToast('Сохраняем настройку автопродажи');return;}
    if (selectedCountry !== 'RU') { pushToast('Генерация для этой страны пока не подключена. Выбери Россию.', 'error'); return; }
    if (!tg?.initData) { pushToast('Открой приложение через Telegram', 'error'); return; }

    if(!useTicket){
      if(balance < spinUnitCost * count){ pushToast(fundsNotice); return; }
      if(settings.confirmSpend && !confirmed){ setPendingSpinCount(count); return; }
    }
    if(useTicket){
      stopTickets.current=false;
      setTicketRun({done:0,total:count});
    }
    setBatchSummaryOpen(false);
    setBatchResults([]);
    setLitSpin(0);
    generatingRef.current = true;
    const revision=++spinRevision.current;
    skipRollingRef.current = !animate;
    setRollingReward(0);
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
    if (settings.haptics) { try { hapticImpact('medium'); } catch { /* Optional device feedback. */ } }

    void (async () => {
      try {
        const draw = () => gameApi<{ items: Array<{ album_new?:boolean; collectible?: boolean; id: number | null; plate: string; rarity: Rarity; reward: number; status: 'sold' | 'pending' | 'garage'; kind: PlateKind; luck_candidates?: number; spin_number?: number }>; player: GamePlayer; spent: number; auto_sale: number; luck_progress: LuckProgress; tickets?:number }>(
          tg.initData, 'generate', {
            count: useTicket ? 1 : count,
            rarity: useTicket?'common':minimum,
            unitCost: useTicket?0:spinUnitCost,
            ...(useTicket?{useTicket:true,requestId:crypto.randomUUID()}:{}),
            plateKind: selectedKind,
            ...(dailyTheme?{themeDay:dailyTheme.day}:{}),
            region: selectedRegion,
            regions,
          },
        );
        const response = await draw();
        if(useTicket){
          // Fix the limit at launch. Every request is a single, free ticket draw.
          for(let done=1; ; done++){
            const left=response.tickets;
            if(typeof left==='number') setSeasonTickets(left);
            if(!left || done>=count || stopTickets.current) break;
            setTicketRun({done,total:count});
            try {
              const next=await draw();
              response.items.push(...next.items);
              response.auto_sale+=next.auto_sale;
              response.player=next.player;
              response.tickets=next.tickets;
              response.luck_progress=next.luck_progress;
            } catch {
              pushToast('Серия остановлена. Подтверждено открытий: '+done+' из '+count, 'error');
              break;
            }
          }
          setTicketRun(null);
          if(!response.tickets) setTicketSelected(false);
        }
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
        setGaragePlates((rows) => [...resultRows.filter((row) => row.status === 'garage' || row.status === 'pending'), ...rows]);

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
        const randomSymbol = (final:string) => {
          const pool = /[0-9]/.test(final) ? '0123456789' : /[А-ЯЁ]/.test(final) ? 'АВЕКМНОРСТУХ' : '';
          return pool ? pool[Math.floor(Math.random()*pool.length)] : final;
        };
        if(!skipRollingRef.current)setRollingSymbols(finalPlateSymbols.map(randomSymbol));
        setRevealedSymbolCount(0);
        setDropRarity(resultRows[0]?.rarity ?? 'common');
        const finalReward=resultRows[0]?.reward??0;
        const reelCount=finalPlateSymbols.filter(symbol=>/[0-9А-ЯЁ]/.test(symbol)).length;
        let locked=0;

        // Show the net result only after the plate is fully revealed.
        for (let index = 0; index < finalPlateSymbols.length; index += 1) {
          if (skipRollingRef.current) break;
          setRevealedSymbolCount(index + 1);
          if (!/[0-9А-ЯЁ]/.test(finalPlateSymbols[index])) continue;
          // Spin this reel through changing letters/digits, then lock the exact server result.
          for (let frame = 0; frame < 3; frame += 1) {
            if (skipRollingRef.current) break;
            await new Promise<void>((resolve) => window.setTimeout(resolve, 32));
            if (skipRollingRef.current) break;
            const spinningCharacter = randomSymbol(finalPlateSymbols[index]);
            setRollingSymbols((current) => current.map((symbol, symbolIndex) => symbolIndex === index ? spinningCharacter : symbol));
          }
          if (skipRollingRef.current) break;
          setRollingSymbols((current) => current.map((symbol, symbolIndex) => symbolIndex === index ? finalPlateSymbols[index] : symbol));
          // Advance only when a real character locks, never on random reel frames.
          locked++;
          setRollingReward(Math.floor(finalReward*locked/reelCount));
          await new Promise<void>((resolve) => window.setTimeout(resolve, 24));
        }
        // Skipping only ends the visual reveal; the server-generated result stays unchanged.
        if (skipRollingRef.current) {
          setRollingSymbols(finalPlateSymbols);
          setRevealedSymbolCount(finalPlateSymbols.length);
        }
        setIsRolling(false);
        const additions=response.items.filter(item=>item.album_new).length;
        if(additions)pushToast('Новые карточки в альбоме · +'+additions,'success');
        setBatchSummaryOpen(count > 1 || resultRows.some(row => row.status === 'pending'));
        if(response.player)setBalance(Number(response.player.coins));
        if (animate && !skipRollingRef.current) setLitSpin(revision);
        if (settings.haptics) {
          // A batch receives one result cue, based on its highest rarity.
          const special=resultRows.some(row=>row.rarity==='legendary'||row.rarity==='mythic');
          const rare=resultRows.some(row=>['rare','superrare','epic'].includes(row.rarity));
          try {
            if(special) hapticImpact('heavy');
            else if(rare) hapticNotify('success');
            else hapticImpact('light');
          } catch { /* A missing device effect cannot invalidate a completed spin. */ }
        }

        // Refresh profile in the background; it must not delay or alter the displayed result.
        void gameApi<{ player: GamePlayer; garage: SavedPlate[]; luck_progress: LuckProgress }>(tg.initData, 'profile').then((freshProfile) => {
          if(revision!==spinRevision.current)return;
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
        if(!useTicket && error instanceof Error){
          if(/insufficient (balance|funds)|недостаточно (денег|монет|средств|игровых рублей)/i.test(error.message)){
            setIsRolling(false);
            pushToast(fundsNotice);
            return;
          }
          // A concurrent spend can leave the displayed balance stale. Never retry a paid draw.
          if('status' in error && error.status===500){
            const fresh=await gameApi<{player:GamePlayer}>(tg.initData,'profile').catch(()=>null);
            const coins=Number(fresh?.player?.coins);
            if(Number.isFinite(coins)){
              setBalance(coins);
              if(coins < spinUnitCost * count){
                setIsRolling(false);
                pushToast(fundsNotice);
                return;
              }
            }
          }
        }
        pushToast(error instanceof Error ? error.message : 'Не удалось сгенерировать номер', 'error');
        setIsRolling(false);
        if (settings.haptics) hapticNotify('error');
      } finally {
        if(useTicket) setTicketRun(null);
        generatingRef.current = false;
      }
    })();
  }, [batch, balance, savingSale, settings.confirmSpend, minimum, spinUnitCost, selectedCountry, tg, pushToast, selectedKind, selectedRegion, regions, settings.haptics, settings.sound, dailyTheme, animate]);


  useEffect(() => {
    try { window.localStorage.setItem('n0merok-settings', JSON.stringify(settings)); setSettingsSaved(true); } catch { setSettingsSaved(false); }
  }, [settings]);
  useLayoutEffect(()=>{
    document.documentElement.classList.toggle('n0merok-reduce-motion',!animate);
    if(!animate)skipRollingRef.current=true;
  },[animate]);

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
    gameApi<{ is_admin?:boolean; player: GamePlayer; garage: SavedPlate[]; luck_progress: LuckProgress; new_year_daily_status?: NewYearDailyStatus; spin_prices?: SpinPrices }>(tg.initData, 'profile').then(async ({ is_admin, player, garage, luck_progress, new_year_daily_status, spin_prices }) => {
      if (cancelled) return;
      setAutoSell(player.plate_auto_sell!==false);
      setAdminSession(is_admin===true?tg.initData:'');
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
      setStarKey(player.telegram_id?'n0merok-stars-'+player.telegram_id:'');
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
    skipRollingRef.current=true;
    ++spinRevision.current;
  }, []);

  useEffect(() => {
    if (!ready || !tg) return;
    tg.MainButton.hide();
  }, [tg, ready]);

  useEffect(()=>{
    const back=tg?.BackButton;
    if(!ready||!back)return;
    const inCollection=bottomTab==='garage'&&garageView!=='numbers';
    const nested=!['play','garage','event','market','more'].includes(bottomTab);
    if(!nested&&!inCollection&&!raceOpen){lastMainTab.current=bottomTab;back.hide();return;}
    const goBack=()=>{
      const modal=document.querySelector<HTMLDialogElement>('dialog[open]');
      if(modal){
        const cancel=new Event('cancel',{cancelable:true});
        modal.dispatchEvent(cancel);
        return;
      }
      if(document.querySelector('[aria-modal="true"]:not(dialog)'))return;
      if(inCollection)setGarageView('numbers');
      else setBottomTab(lastMainTab.current);
    };
    back.onClick(goBack);
    back.show();
    return ()=>{back.offClick(goBack);back.hide();};
  },[ready,tg,bottomTab,garageView,raceOpen]);

  function toggleStar(id:number){
    if(!starKey||!stars||isSellingAll)return;
    try {
      const next=readStars(localStorage,starKey);
      if(next.has(id)){
        if(!window.confirm('Убрать номер из избранного? Вне сейфа он снова станет доступен для продажи.'))return;
        next.delete(id);
      }else next.add(id);
      localStorage.setItem(starKey,JSON.stringify([...next]));
      setStars(next);
    }catch{pushToast('Не удалось сохранить избранное на устройстве','error');}
  }

  const sellSavedPlate = useCallback(async (item: PlateItem) => {
    if (item.isVault) { pushToast('Номер находится в сейфе. Сначала извлеки его.', 'info'); return; }
    if (item.seasonalEventId) { pushToast('Коллекционные номера события нельзя продать — они останутся в гараже навсегда.', 'info'); return; }
    try {
      if (tg?.initData) {
        if (!starKey||!canSell(item,readStars(localStorage,starKey))) throw new Error('Номер защищён или недоступен для продажи');
        if (!item.id) throw new Error('Этот номер ещё не сохранён на сервере. Перезагрузи приложение.');
        const response = await gameApi<{ player: GamePlayer; paid:number }>(tg.initData, 'demand_sell', { id:item.id, day:item.saleDay, total:item.reward });
        setBalance(Number(response.player.coins));
        setXp(Number(response.player.xp));
        setLevel(Number(response.player.level));
        setAchievements(response.player.achievements || {});
      } else setBalance((value) => value + item.reward);
      setGaragePlates((rows) => rows.filter((row) => row.id !== item.id || row.plate !== item.plate));
      pushToast('Номер продан за '+item.reward.toLocaleString('ru-RU')+' ₽','success');
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Не удалось продать номер', 'error');
    }
  }, [tg, persistProgress, pushToast, starKey]);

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

  const sellAllGaragePlates = useCallback(async (visible:PlateItem[]) => {
    if (!stars || !starKey || isSellingAll) return;
    const itemsToSell = visible.filter(row=>canSell(row,stars));
    if (!itemsToSell.length) return;
    if (!tg?.initData) {
      pushToast('Открой приложение через Telegram', 'error');
      return;
    }
    const amount=itemsToSell.reduce((total,row)=>total+row.reward,0);
    if (!window.confirm(`Продать номера из текущего списка (${itemsToSell.length} шт.) за ${amount.toLocaleString('ru-RU')} ₽? Избранное, сейф, события и скрытые фильтрами номера останутся.`)) return;

    setIsSellingAll(true);
    let soldCount = 0;
    let totalReward = 0;
    try {
      for (const item of itemsToSell) {
        try {
          if(!canSell(item,readStars(localStorage,starKey))) {
            pushToast('Избранное изменилось. Продажа остановлена','info');
            break;
          }
        }catch{pushToast('Не удалось проверить избранное. Продажа остановлена','error');break;}
        if (!item.id) {
          pushToast('У одного из номеров отсутствует серверный ID. Обнови гараж и повтори.', 'error');
          break;
        }
        try {
          const response = await gameApi<{ player: GamePlayer; paid:number }>(tg.initData, 'demand_sell', { id:item.id, day:item.saleDay, total:item.reward });
          setBalance(Number(response.player.coins));
          setXp(Number(response.player.xp));
          setLevel(Number(response.player.level));
          setAchievements(response.player.achievements || {});
          setGaragePlates((rows) => rows.filter((row) => row.id !== item.id));
          soldCount += 1;
          totalReward += response.paid;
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
  }, [stars, starKey, isSellingAll, tg, pushToast]);

  const comboRef = useRef<HTMLDialogElement>(null);
  const plate = plates[0] ?? (chosenExample===null?PLATE_KINDS.find(x=>x.id===selectedKind)?.sample ?? 'А777АА 77':seriesExample(selectedKind,chosenExample,selectedRegion).plate);
  const useSelectedTicket=ticketSelected&&seasonTickets>0;
  const openByPlate=()=>{
    if(ticketRun){
      stopTickets.current=true;
      setTicketRun({...ticketRun,stopping:true});
      return;
    }
    if(isRolling){skipRollingRef.current=true;return;}
    if(generatingRef.current||pendingSpinCount!==null||batchSummaryOpen)return;
    if(useSelectedTicket) handleGenerate(seasonTickets,true);
    else handleGenerate(batch);
  };
  const activePlateKind = batchResults[0]?.kind ?? selectedKind;
  const plateDisplay = getPlateDisplay(plate, activePlateKind);
  const livePlateValue = isRolling
    ? rollingSymbols.map((symbol, index) => index < revealedSymbolCount ? symbol : '·').join('')
    : plate;
  const themeSeries=!isRolling&&batchResults[0]?.plate===plate?seriesName(activePlateKind,plateDisplay.body):undefined;
  const matchedSeries = !isRolling && batchResults[0]?.plate===plate ? regionalSeries(plate, activePlateKind) : '';
  const plateBonuses = getPlateBonuses(livePlateValue, activePlateKind);
  const displayedReward = batchResults[0]?.plate===plate ? batchResults[0].reward : 0;
  const liveDisplayedReward = isRolling ? rollingReward : displayedReward;
  const previewRarity = !plates.length && !isRolling && selectedKind==='civilian' ? 'mythic' : dropRarity;
  const rarityInfo = RARITIES[previewRarity];


  const bottomItems: {id:BottomTab & LuxSymbol;label:string}[] = [
    {id:'play',label:'Играть'},{id:'garage',label:'Гараж'},{id:'market',label:'Рынок'},
    {id:'event',label:'События'},{id:'more',label:'Ещё'}
  ];

  const renderTopPage = () => {
    if (topTab === 'numbers') return (
      <>
        {dailyTheme&&<button className="lux-task" disabled={isRolling} onClick={()=>setDailyTheme(null)}>{dailyTheme.title} · Снять тему ×</button>}
        <div className="lux-picks">
          <button disabled={isRolling} onClick={()=>setCountryModalOpen(true)}>{selectedCountry==='RU'&&<i className="country-flag" aria-hidden="true"/>}{COUNTRIES.find(x=>x.code===selectedCountry)?.name} · {PLATE_KINDS.find(x=>x.id===selectedKind)?.name} ⌄</button>
          <button disabled={isRolling} onClick={()=>setRegionModalOpen(true)}>{selectedRegion==='*'?'Любой регион':'Регион '+selectedRegion} ⌄</button>
        </div>
        <div className="lux-stage" data-reveal={litSpin&&animate&&!batchSummaryOpen?previewRarity:undefined} style={{'--tone':rarityInfo.color} as CSSProperties}>
          <img alt="" src={new URL('./assets/cars-front-v2/onyx_gt.webp',import.meta.url).href}/>
        <div className={`main-plate-card rarity-${previewRarity}${isRolling ? ' is-rolling' : ''}`} style={{'--n0-rarity-tone':rarityInfo.color} as CSSProperties} role="button" tabIndex={0} aria-label={ticketRun?'Остановить серию':isRolling?'Пропустить прокрутку номера':useSelectedTicket?'Использовать все билеты, '+seasonTickets:'Открыть '+batch+'× за '+(spinUnitCost*batch).toLocaleString('ru-RU')+' игровых рублей'} onClick={openByPlate} onKeyDown={(event)=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();openByPlate();}}}>
          <div className="n0-rarity-aura" aria-hidden="true"/>
          {!!litSpin&&animate&&!batchSummaryOpen&&<span key={"glow"+litSpin} className="rare-halo" aria-hidden="true"/>}
          {!!litSpin&&animate&&!batchSummaryOpen&&<DropLight key={litSpin} rarity={previewRarity}/>}
          <LicensePlate plate={plate} kind={activePlateKind} display={plateDisplay} className="n0-main-license" reveal={isRolling?{symbols:rollingSymbols,visibleCount:revealedSymbolCount}:undefined}/>
        </div>
        </div>
        <div className={`lux-outcome rarity-${previewRarity} `} style={{'--home-rarity-tone':rarityInfo.color} as CSSProperties}>
          <span className="lux-rarity"><i aria-hidden="true"/>{rarityInfo.name}</span>
          <div className="lux-value"><small>{!isRolling&&batchResults[0]?.plate===plate?(batchResults[0].status==='garage'?'В гараже':'Стоимость номера'):'Оценка'}</small>
            <RewardLabel amount={liveDisplayedReward} animate={animate&&isRolling&&rollingReward>0&&!skipRollingRef.current}/>
          </div>
        </div>
        <div className="plate-bonus-list compact-plate-bonuses" aria-live="polite">
          <span>{matchedSeries ? matchedSeries+' ×'+seriesFactor(matchedSeries) : themeSeries ? 'Серия «'+themeSeries+'»' : plateBonuses.length ? plateBonuses.slice(0,2).map(b=>b.label).join(' · ') : isRolling ? 'Комбинация формируется…' : 'Особых комбинаций нет'}</span>
          {isRolling && <button type="button" onClick={() => { skipRollingRef.current = true; }}>Пропустить прокрутку</button>}
          {!isRolling && <button type="button" style={{background:'transparent',color:'#f4d18c',border:0,padding:'6px',fontSize:12}} onClick={()=>comboRef.current?.showModal()}>Комбинации ({plateBonuses.length+(matchedSeries?1:0)+(themeSeries?1:0)}) ›</button>}
        </div>
        <dialog ref={comboRef} className="market-sell-dialog" aria-label="Комбинации номера" onClick={e=>{if(e.target===e.currentTarget)comboRef.current?.close();e.stopPropagation();}}>
          <div className="market-sell-body">
            <header className="market-sell-header"><div><small>КОМБИНАЦИИ</small><h3>{plate}</h3></div><button type="button" className="market-sell-close" aria-label="Закрыть" onClick={()=>comboRef.current?.close()}>×</button></header>
            <div className="market-sell-totals">
              {plateBonuses.map(b=><div key={b.label}><span>{b.label}</span><b>×{b.multiplier.toLocaleString('ru-RU')}</b></div>)}
              {themeSeries && <div><span>Игровая серия</span><b>{themeSeries}</b></div>}
              {!themeSeries && !matchedSeries && !plateBonuses.length && <div>Особых сочетаний букв и цифр нет</div>}
              {batchResults[0]?.collectible && batchResults[0]?.plate===plate && <div><span>Коллекционный номер</span><b>Повторно не выпадет</b></div>}
              {matchedSeries && <div><span>{historicalSeries.has(matchedSeries)?'Историческая серия':'Спецсерия'} {matchedSeries}</span><b>×{seriesFactor(matchedSeries)} к цене</b></div>}
              <div><span>{batchResults[0]?.plate===plate?'Цена номера':'Пример номера'}</span><b>{batchResults[0]?.plate===plate ? displayedReward.toLocaleString('ru-RU')+' ₽' : '—'}</b></div>
            </div>
            <p className="market-sell-note">Бонусы букв и цифр повышают оценку с учётом редкости. Чем выше оценка, тем меньше прибавка от следующего бонуса. Региональная спецсерия даёт ×3, точное историческое совпадение — ×10 вместо ×3. Бонус уже включён в цену.</p>
          </div>
        </dialog>
        <div className="lux-controls">
          {spinPrices&&<label>{useSelectedTicket?'Обычные':spinLabels[minimum]} ⌄
            <select aria-label="Минимальная редкость" value={minimum} disabled={isRolling||useSelectedTicket} onChange={e=>setMinimum(e.target.value as Rarity)}>
              {(Object.keys(spinLabels) as Rarity[]).map(t=><option key={t} value={t}>{spinLabels[t]}</option>)}
            </select></label>}
          <button aria-label={'Билеты: '+seasonTickets} aria-pressed={useSelectedTicket} disabled={isRolling||!seasonTickets} onClick={()=>setTicketSelected(v=>!v)}><LuxIcon name="ticket"/>{seasonTickets}</button>
          <div>{([1,5,10] as const).map(n=><button key={n} disabled={isRolling||useSelectedTicket} aria-pressed={!useSelectedTicket&&batch===n} onClick={()=>setBatch(n)}>×{n}</button>)}</div>
        </div>
        <button className="lux-spin" onClick={openByPlate}><LuxIcon name="spin"/>{ticketRun?(ticketRun.stopping?'Останавливаем…':'Стоп · '+ticketRun.done+' из '+ticketRun.total):isRolling?'Пропустить':useSelectedTicket?'Крутить все · '+seasonTickets:'Крутить  ·  '+(spinUnitCost*batch).toLocaleString('ru-RU')+' ₽'}</button>
        <div className="lux-quick">
          <button onClick={()=>setBonusOpen(true)}><LuxIcon name="gift"/>Бонусы</button>
          <button onClick={()=>setLotteryOpen(true)}><LuxIcon name="ticket"/>Лотерея</button>
          <button disabled={luckActive} onClick={()=>void claimLuck()}><LuxIcon name="luck"/>{luckActive?formatBonusCountdown((luckUntil??bonusClock)-bonusClock):'Удача ×5'}</button>
          <button onClick={()=>setBottomTab('shop')}><LuxIcon name="shop"/>Магазин</button>
        </div>
        <LiveFeed initData={tg?.initData??''}/>
      </>
    );
    if (topTab === 'cars') return <CarCollectionPreview key="play-containers" playMode initData={tg?.initData ?? ''} onBalance={setBalance} onBack={()=>{setGarageView('cars');setBottomTab('garage');}} />;
    return null;
  };
  const renderAchievements = () => <AchievementsPage onBack={()=>setBottomTab('more')} onDaily={()=>setDailyMissionOpen(true)} initData={tg?.initData??''} xp={xp} level={level} onPlayer={applyAchievementPlayer}/>;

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
      { eyebrow: 'ДОБРО ПОЖАЛОВАТЬ', title: 'Твоя коллекция начинается здесь', description: 'Открывай автомобильные номера, находи редкие комбинации и собирай собственный гараж.' },
      { eyebrow: 'ПЕРВЫЙ ШАГ', title: 'Открывай новые номера', description: 'Открывай номера по выбранной ставке. Стоимость открытия показана на главном экране. Красивые цифры и буквы дают множители.' },
      { eyebrow: 'ТВОЯ КОЛЛЕКЦИЯ', title: 'Решай, что оставить', description: 'Неколлекционные номера продаются автоматически. Особые комбинации и ценные номера можно сохранить в гараже или продать. Собирай свою коллекцию!' },
    ];
    const step = steps[onboardingStep];
    return (
      <main className="onboarding-screen" role="dialog" aria-modal="true" aria-label="Знакомство с N0MEROK">
        <section className="onboarding-card">
          <div className="onboarding-topline"><span className="onboarding-brand">N<span>0</span>MEROK</span><button type="button" className="onboarding-skip" onClick={finishOnboarding}>Пропустить</button></div>
          <div className="onboarding-visual" key={onboardingStep}>
            <svg className="n0-intro-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={onboardingStep===0?'M3 16h18v5H3zM5 16l2-6h10l2 6M7 18h1m8 0h1':onboardingStep===1?'M4 4h16v16H4zM8 8h8v8H8zM4 12h4m8 0h4':'M3 10l3-6h12l3 6v9h-3v-2H6v2H3zM3 10h18M6 13h2m8 0h2'}/></svg>
            <LicensePlate plate="А777АА 77"/>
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
          <div className="subscription-emblem" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11l18-7-4 17-6-6-4 4 1-6 9-6-11 5Z"/></svg></div>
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
    <>
    <div ref={appScrollRef} data-notice={!!currentToast&&!batchSummaryOpen} className={`app reference-app${bottomTab === 'play' && topTab === 'numbers' ? ' home-screen' : bottomTab === 'play' && topTab === 'cars' ? ' home-screen car-play' : ''}${!animate ? ' settings-no-animations' : ''}`} style={shopStyles(shopState)} data-ui-version="3" data-design="collection-v4" data-page={bottomTab} data-scene={bottomTab==='garage'?scene:undefined} data-shop-vip={vipActive(shopState)?'yes':undefined} data-shop-frame={equippedItem(shopState,'frame')?.id} data-shop-effect={equippedItem(shopState,'effect')?.id} data-shop-garage={equippedItem(shopState,'garage')?.id} data-shop-car={equippedItem(shopState,'car')?.id} data-shop-in-garage={bottomTab==='garage'?'yes':undefined}>
      {['play','garage','market','event','more'].includes(bottomTab)&&<header className="lux-head">
        <button className="lux-logo" onClick={()=>setBottomTab('more')}><i>///</i> N0MEROK</button>
        <button className="lux-level" title={levelProgress(xp,level).percent+"%"} onClick={()=>setBottomTab('achievements')}>Ур. {level}<span aria-hidden="true"><i style={{width:levelProgress(xp,level).percent+"%"}}/></span></button>
        <div className="lux-cash" role="button" tabIndex={0} onClick={()=>setBottomTab('shop')} onKeyDown={e=>{if(e.key==='Enter')setBottomTab('shop')}}><b>{balance.toLocaleString('ru-RU').replace(/\s/g, ' ')}&nbsp;₽</b><div className="cash-change" aria-live="polite" aria-atomic="true">{balanceGain&&<span key={balanceGain.id} data-loss={balanceGain.amount<0}>{formatDelta(balanceGain.amount)}</span>}</div></div>
      {bottomTab==='garage'?<button className="lux-star" aria-label="Фон гаража" onClick={()=>setSceneOpen(true)}><LuxIcon name="scene"/></button>:<button className="lux-star"  aria-label="Удача и прогресс" onClick={()=>setBottomTab('luck')}><LuxIcon name="luck"/></button>}</header>}
      {bottomTab==='play'&&<div className="lux-mode">
        <nav className="play-switch" aria-label="Режим игры" data-mode={bottomTab==='play'?topTab:''}>
          {(['numbers','cars'] as const).map(mode=><button type="button" key={mode}
            aria-pressed={bottomTab==='play' && topTab===mode}
            disabled={isRolling}
            onClick={()=>{setTopTab(mode);setBottomTab('play')}}>
            {mode==='numbers'?'Номера':'Машины'}
          </button>)}
        </nav>
      </div>}
      {bottomTab==='play'&&topTab==='cars'&&<div className="event-pills compact-event-pill">
        <button className="new-year-event-pill" onClick={() => setBottomTab('winter')}><b>Новый год 2027</b><span>Открыть ›</span></button>
      </div>}

      {bottomTab === 'play' ? renderTopPage() : bottomTab === 'shop' ? (
        <section className="shop-screen" aria-label="Магазин"><StarsShop tg={tg} state={shopState} refresh={refreshShop} onEquip={equipShop} error={shopError||(!shopInit?'Открой игру через Telegram':'')}/></section>
      ) : bottomTab==='contracts'?<Contracts initData={shopInit} animate={animate} sale={salePrefs} updateSale={setAutoSell}
        back={()=>setBottomTab('more')} play={()=>{setTopTab('numbers');setBottomTab('play')}} sync={refreshUpgradeInventory}/>
      : bottomTab==='album'?<PlateAlbum initData={tg?.initData??''} onPlayer={applyAchievementPlayer} back={()=>setBottomTab('more')} choose={code=>{
        if(generatingRef.current||batchSummaryOpen||pendingSpinCount!==null)return;
        setSelectedCountry('RU');setSelectedKind('civilian');setDailyTheme(null);setSelectedRegion(code);setTopTab('numbers');setBottomTab('play');
      }}/> : bottomTab === 'achievements' ? renderAchievements() : bottomTab==='season'?<SeasonPage onDaily={()=>setDailyMissionOpen(true)} initData={tg?.initData??''} onBalance={setBalance} onTickets={setSeasonTickets} onInventoryChanged={async()=>{if(!tg?.initData)return;const {player,garage,luck_progress}=await gameApi<{player:GamePlayer;garage:SavedPlate[];luck_progress:LuckProgress}>(tg.initData,'profile');setBalance(Number(player.coins));setXp(Number(player.xp));setLevel(Number(player.level));setAchievements(player.achievements||{});setSeasonTickets(Number(player.season_tickets??0));if(luck_progress)setLuckProgress(luck_progress);setGaragePlates(garage.map(g=>({id:Number(g.id),plate:g.plate,rarity:g.rarity as Rarity,reward:Number(g.reward),status:'garage' as const,kind:g.plate_kind as PlateKind,seasonalEventId:g.seasonal_event_id??null,isVault:Boolean(g.is_vault)})));}} onBack={()=>setBottomTab(lastMainTab.current)}/>:bottomTab==='prestige'?<PrestigePage initData={tg?.initData??''} onPlayer={p=>{applyAchievementPlayer(p);void refreshShop().catch(()=>{});}} onBack={()=>setBottomTab('more')}/>:bottomTab === 'upgrade' ? <PlateUpgrade initData={tg?.initData??''} plateKinds={Object.fromEntries(garagePlates.filter(p=>p.id!=null).map(p=>[String(p.id),p.kind??'civilian']))} animations={animate} onInventoryChanged={refreshUpgradeInventory} onBack={()=>setBottomTab('more')}/> : (
        <section className="bottom-page">
          {bottomTab === 'settings' ? <section className="preferences">
            <header><h2>Настройки</h2><button type="button" onClick={()=>setBottomTab('more')}>‹ Ещё</button></header>
            <h3>Звук и эффекты</h3>
            <div className="pref-box">
              {([
                ['sound','Звук','Звуки при открытии номера','M3 9h4l5-4v14l-5-4H3z M16 9a5 5 0 0 1 0 6 M19 6a9 9 0 0 1 0 12'],
                ['haptics','Вибрация','Отклик при получении номера','M8 3h8v18H8z M4 7v10 M20 7v10 M1 10v4 M23 10v4'],
                ['animations','Анимации','Переходы и визуальные эффекты','M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5Z']
              ] as const).map(([key,title,description,path])=>
                <button key={key} type="button" className="pref-toggle" role="switch" aria-label={title} aria-checked={settings[key]} onClick={()=>updateSetting(key,!settings[key])}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d={path}/></svg>
                  <span><b>{title}</b><small>{description}</small></span><i/>
                </button>)}
            </div>
            <h3>Открытие номеров</h3>
            <div className="pref-box">
              <SaleSwitch {...salePrefs}/>
              <button type="button" className="pref-toggle" role="switch" aria-checked={settings.confirmSpend} aria-label="Подтверждать открытие" onClick={()=>updateSetting('confirmSpend',!settings.confirmSpend)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l8 3v6c0 4-4 7-8 9-4-2-8-5-8-9V6z M8 12l3 3 5-6"/></svg>
                <span><b>Подтверждать открытие</b><small>Показать цену перед списанием</small></span><i/>
              </button>
              <div className="pref-batch"><b>Количество при запуске</b>
                <div role="group" aria-label="Количество открытий">{[1,5,10].map(count=><button type="button" key={count} aria-pressed={settings.defaultBatch===count} onClick={()=>{updateSetting('defaultBatch',count);setBatch(count);}}>{count}×</button>)}</div>
              </div>
            </div>
            {settingsSaved!==null&&<p role="status">{settingsSaved?'Настройки сохранены на этом устройстве':'Не удалось сохранить настройки. Они действуют до перезапуска игры.'}</p>}
            <button type="button" className="gold-action" onClick={()=>setBottomTab('play')}>Вернуться в игру</button>
          </section> : bottomTab === 'event' ? <section className="lux-events">
            <h2>События</h2>
            <section className="lux-lottery"><LuxIcon name="ticket"/><b>Лотерея дня</b><h3>150 000 ₽</h3>Розыгрыш в 21:00 МСК
              <button className="lux-spin" onClick={()=>setLotteryOpen(true)}>Открыть лотерею</button>
            </section>
            <h3>Сегодня</h3>
            <button className="lux-task" onClick={()=>setDailyMissionOpen(true)}><LuxIcon name="task"/>Задания дня <span>›</span></button>
        <section className="lux-bonuses" aria-label="Бонусы и розыгрыши">
          {([
            ['daily_bonus', 'Ежедневный вход', '+30 000 ₽'],
            ['four_hour_bonus', 'Каждые 4 часа', '+15 000 ₽'],
          ] as const).map(([action, title, amount]) => {
            const until = bonusCooldowns[action];
            const wait = until ? Date.parse(until) - bonusClock : 0;
            return <button key={action} disabled={claimingBonus !== null || wait > 0}
              onClick={() => void claimBonus(action)}>
              <b><LuxIcon name={action==='daily_bonus'?'gift':'clock'}/>{title}</b>
              <span>{amount}</span>
              <strong>{claimingBonus === action ? 'Загрузка…' : wait > 0 ? formatBonusCountdown(wait) : 'Забрать'}</strong>
            </button>;
          })}
        </section>
            <h3>Сезон и акции</h3>
        <div className="lux-season" aria-label="События и режимы">
          <SeasonBanner initData={tg?.initData??''} onOpen={()=>setBottomTab('season')}/>
          <DailyThemeButton initData={tg?.initData??''} selected={dailyTheme} disabled={isRolling} onSelect={t=>{setDailyTheme(t);if(t){setSelectedKind(t.kind as PlateKind);setTopTab('numbers');setBottomTab('play');}}}/>
          <button type="button" className="home-mini-new-year" onClick={()=>setBottomTab('winter')}><b>Новый год</b><span>2027</span></button>
        </div>

          </section> : bottomTab === 'winter' ?
            <WinterPage status={newYearDailyStatus} busy={claimingNewYearDaily} claim={claimNewYearDaily}
              onBack={()=>setBottomTab('event')} onGarage={()=>setBottomTab('garage')}/>
          : bottomTab === 'luck' ?
            <LuckPage progress={luckProgress} countdown={luckActive?formatBonusCountdown((luckUntil??bonusClock)-bonusClock):null}
              onBack={()=>setBottomTab('more')} onPlay={()=>{setBottomTab('play');setTopTab('numbers')}}/> : bottomTab === 'garage' ? (garageView!=='numbers' ? <CarCollectionPreview initialView={garageView} onTickets={setSeasonTickets} initData={tg?.initData ?? ''} onBalance={setBalance} onBack={()=>setGarageView('numbers')} /> : 
              <GarageCatalog stars={stars} toggleStar={toggleStar} rows={garagePlates} filters={garageFilters} change={setGarageFilters}
                collector={{
                  lockSale:setCollectorBusy, sync:refreshUpgradeInventory,
                  checkStar:id=>{
                    try{return !!starKey&&!readStars(localStorage,starKey).has(id);}
                    catch{return false;}
                  },
                  settle:(id,result)=>{
                    setBalance(result.coins);
                    setGaragePlates(rows=>rows.filter(row=>row.id!==id));
                    pushToast('Заказ выполнен · +'+result.paid.toLocaleString('ru-RU')+' ₽','success');
                  }
                }}
                busy={vaultBusy||collectorBusy} sellingAll={isSellingAll} slots={vaultSlots} initData={tg?.initData??''}
                cars={setGarageView} buySlots={buyVaultSlots} vault={toggleVaultPlate}
                sell={sellSavedPlate} sellAll={sellAllGaragePlates} region={garageRegion}
                details={item=>{
                  if(item.seasonalEventId)return <strong>Номер события нельзя продать.</strong>;
                  const kind=item.kind??'civilian';
                  const bonuses=getPlateBonuses(item.plate,kind);
                  const series=regionalSeries(item.plate,kind);
                  return <>
                    <strong>{[PLATE_KINDS.find(k=>k.id===kind)?.name,garageRegion(item)].filter(Boolean).join(' · ')}</strong>
                    {series&&<div>{historicalSeries.has(series)?'Историческая серия':'Спецсерия'}<b>{series}</b></div>}
                    {bonuses.map((bonus,i)=><div key={i}>{bonus.label}<b>×{bonus.multiplier.toLocaleString('ru-RU')}</b></div>)}
                    {!series&&!bonuses.length&&<span>Особых комбинаций нет</span>}
                  </>;
                }}/>
              ) :
              bottomTab === 'market' ? (
  <Market openProfile={openProfile}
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

          bottomTab === 'casino' ? <Casino initData={tg?.initData??''} balance={balance} onBalance={setBalance} back={()=>setBottomTab('more')}/> :
          bottomTab === 'craft' ? <CraftPage onBack={()=>setBottomTab('more')}/> :
          bottomTab === 'business' ? <BusinessPage onBack={()=>setBottomTab('more')}/> :
          bottomTab === 'world' ? <WorldPage regions={REGIONS} garage={garagePlates} selectedRegion={selectedRegion} busy={isRolling||pendingSpinCount!==null||batchSummaryOpen} onBack={()=>setBottomTab('more')} onChoose={code=>{if(generatingRef.current||isRolling||pendingSpinCount!==null||batchSummaryOpen||!regions.includes(code))return;setSelectedCountry('RU');setSelectedKind('civilian');setDailyTheme(null);setSelectedRegion(code);setTopTab('numbers');setBottomTab('play');}}/> :
          bottomTab === 'clubs' ? <AutoClubs initData={shopInit} onBalance={setBalance} back={()=>setBottomTab('more')} play={()=>{setTopTab('numbers');setBottomTab('play');}}/> :
          bottomTab === 'friends' ? <FriendsPage initData={tg?.initData??''} onBalance={setBalance} onChanged={()=>setStartupRetry(v=>v+1)}/> :
          <MoreMenu onProfile={()=>{setOpenProfile(true);setBottomTab('market');}} initData={shopInit} onReward={(coins,tickets)=>{setBalance(coins);setSeasonTickets(tickets);void refreshShop().catch(()=>{});}} adminSession={adminSession===tg?.initData?adminSession:''} state={shopState} level={level} xp={xp} balance={balance} plateCount={garagePlates.length} onNavigate={destination=>{if(destination==='race')setRaceOpen(true);else if(destination==='daily')setDailyMissionOpen(true);else setBottomTab(destination);}}/>}
        </section>
      )}

      {sceneOpen&&bottomTab==='garage'&&<GameDialog title="Фон гаража" onClose={()=>setSceneOpen(false)}>
        <div className="scene-options">{[['auto','Авто'],['graphite','Графит'],['fjord','Фьорд'],['sunset','Закат']].map(([id,title])=>
          <button type="button" key={id} aria-pressed={scene===id} onClick={()=>{
            setScene(id);setSceneOpen(false);
            try{localStorage.setItem('n0merok-garage-scene',id);}catch{pushToast('Фон выбран до перезапуска игры');}
          }}><span data-scene={id}/>{title}</button>)}</div>
        <p className="scene-hint">«Авто» использует оформление из магазина или VIP. Выбор сохраняется на этом устройстве.</p>
      </GameDialog>}
      {bonusOpen&&<GameDialog title="Бонусы" onClose={()=>setBonusOpen(false)}>
        <section className="lux-bonuses" aria-label="Бонусы и розыгрыши">
          {([
            ['daily_bonus', 'Ежедневный вход', '+30 000 ₽'],
            ['four_hour_bonus', 'Каждые 4 часа', '+15 000 ₽'],
          ] as const).map(([action, title, amount]) => {
            const until = bonusCooldowns[action];
            const wait = until ? Date.parse(until) - bonusClock : 0;
            return <button key={action} disabled={claimingBonus !== null || wait > 0}
              onClick={() => void claimBonus(action)}>
              <b><LuxIcon name={action==='daily_bonus'?'gift':'clock'}/>{title}</b>
              <span>{amount}</span>
              <strong>{claimingBonus === action ? 'Загрузка…' : wait > 0 ? formatBonusCountdown(wait) : 'Забрать'}</strong>
            </button>;
          })}
        </section>
      </GameDialog>}
      {lotteryOpen&&<DailyLottery initData={shopInit} onBalance={setBalance} onClose={()=>setLotteryOpen(false)}/>}
      {pendingSpinCount !== null && <GameDialog title="Подтвердить открытие?" onClose={()=>setPendingSpinCount(null)}>
        <div className="journey-card">
          <div className="journey-line"><small>Количество</small><b>{pendingSpinCount}</b></div>
          {spinPrices&&<div className="journey-line"><small>Редкость от</small><b>{spinLabels[minimum]}</b></div>}
          <div className="journey-line"><small>К списанию</small><strong>{(spinUnitCost*pendingSpinCount).toLocaleString('ru-RU')} ₽</strong></div>
        </div>
        <p>Цена продажи может быть ниже стоимости открытия. Для редких номеров дороже 3 млн ₽ шанс снижен. Пока такой номер есть у игрока, он не выпадет повторно.</p>
        <div className="dialog-actions"><button type="button" onClick={()=>setPendingSpinCount(null)}>Отмена</button><button type="button" className="gold-action" onClick={()=>{const count=pendingSpinCount;setPendingSpinCount(null);handleGenerate(count,false,true);}}>Подтвердить</button></div>
      </GameDialog>}
      {raceOpen&&<RaceShortcut initData={tg?.initData??''} onBalance={setBalance} close={()=>setRaceOpen(false)}
        containers={()=>{setRaceOpen(false);setTopTab('cars');setBottomTab('play');}}/>}
      <nav className="bottom-game-nav" aria-label="Основное меню">
        {bottomItems.map(item=><button type="button" key={item.id} aria-current={bottomTab===item.id?'page':undefined} className={bottomTab===item.id?'active':''} onClick={()=>{
          if(item.id===bottomTab){
            if(item.id==='garage'&&garageView!=='numbers')setGarageView('numbers');
            else appScrollRef.current?.scrollTo({top:0,behavior:animate?'smooth':'auto'});
          }else setBottomTab(item.id);
        }}><LuxIcon className="n0-nav-icon" name={item.id}/><b>{item.label}</b></button>)}
      </nav>
      {batchSummaryOpen && batchResults.length > 0 && <BatchResultsDialog feedback={feedback} highlight={animate&&!!litSpin}
        rows={batchResults.map(row=>({...row,...getPlateDisplay(row.plate,row.kind??'civilian'),rarityLabel:RARITIES[row.rarity].name,theme:seriesName(row.kind??'civilian',getPlateDisplay(row.plate,row.kind).body),series:regionalSeries(row.plate,row.kind??'civilian')}))}
        spent={batchSpent} onClose={()=>{setLitSpin(0);setBatchSummaryOpen(false)}} onSell={sellResult} onKeep={keepResult}/>}
      {countryModalOpen && <GameDialog title="Страна" variant="selector-sheet country-sheet" onClose={()=>setCountryModalOpen(false)}><p>У каждой страны свой кошелёк</p><div className="country-grid">{COUNTRIES.map(x=><button key={x.code} disabled={!x.enabled} className={selectedCountry===x.code?'chosen':''} onClick={()=>{setSelectedCountry(x.code);setCountryModalOpen(false);setKindModalOpen(true);}}>{x.flag} {x.name}{!x.enabled&&<small>Скоро</small>}</button>)}</div><p className="selector-note">Иностранные форматы подключаются отдельно. Сейчас доступна генерация российских номеров.</p></GameDialog>}
      {kindModalOpen && <GameDialog title="Тип номера" variant="selector-sheet kind-sheet" onClose={()=>setKindModalOpen(false)}>
       <button type="button" className="region-entry" onClick={()=>nextExample(i=>(i+1)%256)}>Другие примеры · бесплатно <span>↻</span></button>
       <div className="kind-list">{PLATE_KINDS.map(x=>{
        const sample=seriesExample(x.id,exampleIndex,selectedRegion);
        return <button key={x.id} className={selectedKind===x.id?'chosen':''} onClick={()=>{setDailyTheme(null);setChosenExample(exampleIndex);setSelectedKind(x.id);setKindModalOpen(false);}}><LicensePlate plate={sample.plate} kind={x.id} className="n0-kind-license"/><span><b>{x.name}</b>{x.id!=='civilian'&&<small className="kind-combo-hint" title={specialPlateExamples(x.id).join(' · ')}>{specialPlateExamples(x.id).length} особых комбинаций</small>}<small>{sample.name}</small></span>{selectedKind===x.id&&<i>✓</i>}</button>})}</div><button className="region-entry" onClick={()=>{setKindModalOpen(false);setRegionModalOpen(true);}}>📍 Регион: {selectedRegion} <span>›</span></button></GameDialog>}
      {regionModalOpen && <GameDialog title="Регион" variant="selector-sheet region-sheet" onClose={()=>setRegionModalOpen(false)}><p>{selectedKind==='civilian' ? <>Спецсерии · {specialCount} сочетаний. Исторические пары дают ×10, остальные региональные — ×3. Ищи по буквам или выбери серию ниже.</> : 'Номера выпадут только выбранного региона.'}</p>{selectedKind==='civilian'&&<div style={{display:'flex',flexWrap:'wrap',gap:6,padding:'8px 0'}}>{Array.from(new Set([...historicalSeries].map(pair=>pair.split(' ')[0]))).map(code=><button type="button" key={code} aria-pressed={regionSearch===code} style={{color:regionSearch===code?'#17120c':'#ffdc91',background:regionSearch===code?'#ffdc91':'#28272a',borderRadius:9,padding:'8px 12px',border:'1px solid #685132'}} onClick={()=>setRegionSearch(regionSearch===code?'':code)}>{code}</button>)}</div>}<input className="region-search" value={regionSearch} onChange={e=>setRegionSearch(e.target.value)} placeholder="Код, название или серия"/><div className="region-options"><button className={selectedRegion==='*'?'chosen':''} onClick={()=>{setSelectedRegion('*');setRegionModalOpen(false);}}><b>🎲</b><span><strong>Любой регион</strong><small>Случайный регион</small></span></button>{REGIONS.filter(x=>(x.code+' '+x.name).toLowerCase().includes(regionSearch.trim().toLowerCase()) || (selectedKind==='civilian' && specialByRegion.get(x.code)?.includes(regionSearch.trim().toUpperCase()))).sort((a,b)=>selectedKind==='civilian'?Number(historicalSeries.has(regionSearch.trim().toUpperCase()+' '+b.code))-Number(historicalSeries.has(regionSearch.trim().toUpperCase()+' '+a.code)):0).map(x=><button key={x.code} className={selectedRegion===x.code?'chosen':''} onClick={()=>{setSelectedRegion(x.code);setRegionModalOpen(false);}}><b>{x.code}</b><span><strong>{x.name}</strong>{selectedKind==='civilian' && specialByRegion.has(x.code) && <small>{seriesHint(x.code,specialByRegion.get(x.code)??[],regionSearch)}</small>}</span></button>)}</div><small className="wallet-note">Кошелёк: {balance.toLocaleString('ru-RU')} ₽</small></GameDialog>}
      {streakOpen&&loginStreak&&<LoginStreak initData={tg?.initData??''} initial={loginStreak} onBalance={setBalance} onClose={()=>setStreakOpen(false)}/>}
      {dailyMissionOpen&&!streakOpen&&<DailyMission onPlay={()=>{setDailyMissionOpen(false);setTopTab('numbers');setBottomTab('play');}} initData={tg?.initData??''} onClose={()=>setDailyMissionOpen(false)} onBalance={setBalance}/>}
    </div>
    {!batchSummaryOpen&&feedback}
    </>
  );
}

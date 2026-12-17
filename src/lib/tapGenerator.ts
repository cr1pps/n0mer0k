import { RARITIES, type Rarity } from '../config/rarities';
import { PLATE_CONFIG } from '../config/plateConfig';
import { randomInt } from './random';

const LETTERS = PLATE_CONFIG.letters;

const COMMON_REGIONS = ['77', '50', '78', '01', '23', '66', '16', '52', '61', '74', '31', '36', '54', '55', '72', '96'];

const SPECIAL_SERIES: Array<[string, string, string]> = [
  ['А', 'М', 'Р'],
  ['Е', 'К', 'Х'],
  ['С', 'М', 'В'],
  ['О', 'О', 'Н'],
];

const TRIPLE_SPECIAL = ['777', '888', '999', '000'];
const TRIPLE_REGULAR = ['111', '222', '333', '444', '555', '666'];

function rLetter(useCrypto: boolean): string {
  return LETTERS[randomInt(LETTERS.length, useCrypto)];
}

function rDigit(useCrypto: boolean): string {
  return String(randomInt(10, useCrypto));
}

function rRegion(useCrypto: boolean): string {
  return COMMON_REGIONS[randomInt(COMMON_REGIONS.length, useCrypto)];
}

function distinctLetters(n: number, useCrypto: boolean): string[] {
  const set = new Set<string>();
  let guard = 0;
  while (set.size < n && guard++ < 100) set.add(rLetter(useCrypto));
  return Array.from(set);
}

function distinctDigits(n: number, useCrypto: boolean): string[] {
  const set = new Set<string>();
  let guard = 0;
  while (set.size < n && guard++ < 100) set.add(rDigit(useCrypto));
  return Array.from(set);
}

function build(letters: string[], digits: string, region: string): string {
  return `${letters[0]}${digits}${letters[1]}${letters[2]} ${region}`;
}

export function pickRarity(useCrypto: boolean): Rarity {
  const total = RARITY_LIST_WEIGHT_SUM;
  let roll = randomInt(Math.round(total * 1000), useCrypto) / 1000;
  for (const info of Object.values(RARITIES)) {
    roll -= info.weight;
    if (roll < 0) return info.id;
  }
  return 'common';
}
const RARITY_LIST_WEIGHT_SUM = Object.values(RARITIES).reduce((a, r) => a + r.weight, 0);

export function generateByTier(tier: Rarity, useCrypto: boolean): string {
  switch (tier) {
    case 'common':    return genCommon(useCrypto);
    case 'uncommon':  return genUncommon(useCrypto);
    case 'rare':      return genRare(useCrypto);
    case 'epic':      return genEpic(useCrypto);
    case 'legendary': return genLegendary(useCrypto);
    case 'secret':    return genSecret(useCrypto);
  }
}

// ─── Common: никаких паттернов ────────────────────────────────────
function genCommon(useCrypto: boolean): string {
  const letters = distinctLetters(3, useCrypto);
  let digits: string;
  do {
    digits = rDigit(useCrypto) + rDigit(useCrypto) + rDigit(useCrypto);
  } while (
    digits[0] === digits[1] || digits[1] === digits[2] || digits[0] === digits[2] ||
    digits === '001' || digits === '007'
  );
  return build(letters, digits, rRegion(useCrypto));
}

// ─── Uncommon: пара одинаковых букв ИЛИ цифры вида X00 ────────────
function genUncommon(useCrypto: boolean): string {
  if (randomInt(2, useCrypto) === 0) {
    const [a, b] = distinctLetters(2, useCrypto);
    const pos = randomInt(3, useCrypto);
    const letters = pos === 0 ? [a, a, b] : pos === 1 ? [a, b, a] : [b, a, a];
    let digits: string;
    do { digits = rDigit(useCrypto) + rDigit(useCrypto) + rDigit(useCrypto); }
    while (digits[0] === digits[1] || digits[1] === digits[2] || digits[0] === digits[2]);
    return build(letters, digits, rRegion(useCrypto));
  }
  const letters = distinctLetters(3, useCrypto);
  const lead = String(1 + randomInt(9, useCrypto));
  return build(letters, `${lead}00`, rRegion(useCrypto));
}

// ─── Rare: пара цифр, последовательность или палиндром ────────────
function genRare(useCrypto: boolean): string {
  const sub = randomInt(3, useCrypto);
  const letters = distinctLetters(3, useCrypto);
  if (sub === 0) {
    const [a, b] = distinctDigits(2, useCrypto);
    const pos = randomInt(3, useCrypto);
    const digits = pos === 0 ? a + a + b : pos === 1 ? a + b + a : b + a + a;
    return build(letters, digits, rRegion(useCrypto));
  }
  if (sub === 1) {
    const start = 1 + randomInt(7, useCrypto);
    const asc = randomInt(2, useCrypto) === 0;
    const digits = asc
      ? `${start}${start + 1}${start + 2}`
      : `${start + 2}${start + 1}${start}`;
    return build(letters, digits, rRegion(useCrypto));
  }
  const a = rDigit(useCrypto);
  let b = rDigit(useCrypto);
  let guard = 0;
  while (b === a && guard++ < 10) b = rDigit(useCrypto);
  return build(letters, a + b + a, rRegion(useCrypto));
}

// ─── Epic: трипл обычный, AAA, или специальные цифры ──────────────
function genEpic(useCrypto: boolean): string {
  const sub = randomInt(3, useCrypto);
  const letters = distinctLetters(3, useCrypto);
  if (sub === 0) {
    const digits = TRIPLE_REGULAR[randomInt(TRIPLE_REGULAR.length, useCrypto)];
    return build(letters, digits, rRegion(useCrypto));
  }
  if (sub === 1) {
    const l = rLetter(useCrypto);
    const digits = rDigit(useCrypto) + rDigit(useCrypto) + rDigit(useCrypto);
    return build([l, l, l], digits, rRegion(useCrypto));
  }
  const specials = ['001', '007', '100', '200', '300', '400', '500', '600', '700', '800', '900'];
  return build(letters, specials[randomInt(specials.length, useCrypto)], rRegion(useCrypto));
}

// ─── Legendary: 777 + AAA, спецсерии АМР, 007 + 77 ────────────────
function genLegendary(useCrypto: boolean): string {
  const sub = randomInt(3, useCrypto);
  if (sub === 0) {
    const d = TRIPLE_SPECIAL[randomInt(TRIPLE_SPECIAL.length, useCrypto)];
    const l = rLetter(useCrypto);
    return build([l, l, l], d, rRegion(useCrypto));
  }
  if (sub === 1) {
    const s = SPECIAL_SERIES[randomInt(SPECIAL_SERIES.length, useCrypto)];
    const digits = TRIPLE_SPECIAL[randomInt(TRIPLE_SPECIAL.length, useCrypto)];
    return build([s[0], s[1], s[2]], digits, rRegion(useCrypto));
  }
  const letters = distinctLetters(3, useCrypto);
  const digits = ['007', '001'][randomInt(2, useCrypto)];
  return build(letters, digits, '77');
}

// ─── Secret: АМР/ЕКХ + 777/888/999 + 77, 001/007 + AAA + 77 ───────
function genSecret(useCrypto: boolean): string {
  const sub = randomInt(3, useCrypto);
  if (sub === 0) {
    const s = SPECIAL_SERIES[randomInt(2, useCrypto)]; // АМР или ЕКХ
    const digits = TRIPLE_SPECIAL[randomInt(TRIPLE_SPECIAL.length, useCrypto)];
    return build([s[0], s[1], s[2]], digits, '77');
  }
  if (sub === 1) {
    const l = rLetter(useCrypto);
    const digits = ['001', '007'][randomInt(2, useCrypto)];
    return build([l, l, l], digits, '77');
  }
  const l = rLetter(useCrypto);
  const digits = TRIPLE_SPECIAL[randomInt(TRIPLE_SPECIAL.length, useCrypto)];
  const region = ['77', '777'][randomInt(2, useCrypto)];
  return build([l, l, l], digits, region);
}

// ─── Парсер ───────────────────────────────────────────────────────
export interface ParsedPlate {
  letter1: string;
  digits: string;
  letter2: string;
  letter3: string;
  region: string;
}

export function parsePlate(plate: string): ParsedPlate | null {
  const m = plate.match(/^([АВЕКМНОРСТУХ])(\d{3})([АВЕКМНОРСТУХ])([АВЕКМНОРСТУХ])\s+(\d{2,3})$/);
  if (!m) return null;
  return { letter1: m[1], digits: m[2], letter2: m[3], letter3: m[4], region: m[5] };
}
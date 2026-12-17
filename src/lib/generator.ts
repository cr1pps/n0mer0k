import { PLATE_CONFIG } from '../config/plateConfig';
import { parseMask, type MaskToken, type ParsedMask } from './mask';
import { randomInt, shuffleInPlace } from './random';

export interface GenerateOptions {
  mode: 'random' | 'sequential' | 'mask';
  count: number;
  mask?: string;
  crypto: boolean;
  unique: boolean;
  regionCodes: string[];
}

export interface GenerateMeta {
  requested: number;
  generated: number;
  duplicatesRemoved: number;
}

export type GenerateResult =
  | { ok: true; plates: string[]; meta: GenerateMeta }
  | { ok: false; error: string };

const LETTERS_ALPHA = PLATE_CONFIG.letters.join('');
const DIGITS_ALPHA = PLATE_CONFIG.digits;
const DEFAULT_PATTERN: MaskToken[] = [
  { type: 'letter' },
  { type: 'digit' },
  { type: 'digit' },
  { type: 'digit' },
  { type: 'letter' },
  { type: 'letter' },
];

function pick(type: 'letter' | 'digit', useCrypto: boolean): string {
  const alpha = type === 'letter' ? LETTERS_ALPHA : DIGITS_ALPHA;
  return alpha[randomInt(alpha.length, useCrypto)];
}

function buildRandom(parts: Array<{ tokens: MaskToken[] }>, useCrypto: boolean): string {
  return parts
    .map(({ tokens }) =>
      tokens
        .map((t) => {
          if (t.fixed !== undefined) return t.fixed;
          return pick(t.type, useCrypto);
        })
        .join(''),
    )
    .join(' ');
}

function countCombinations(pattern: MaskToken[], region: MaskToken[]): number {
  let total = 1;
  for (const t of [...pattern, ...region]) {
    if (t.fixed !== undefined) continue;
    total *= t.type === 'letter' ? LETTERS_ALPHA.length : DIGITS_ALPHA.length;
    if (!Number.isSafeInteger(total)) return Number.MAX_SAFE_INTEGER;
  }
  return total;
}

function indexToPlate(index: number, pattern: MaskToken[], region: MaskToken[]): string {
  let n = index;
  const values: string[] = [];

  for (const t of [...pattern, ...region]) {
    if (t.fixed !== undefined) {
      values.push(t.fixed);
    } else if (t.type === 'letter') {
      values.push(LETTERS_ALPHA[n % LETTERS_ALPHA.length]);
      n = Math.floor(n / LETTERS_ALPHA.length);
    } else {
      values.push(DIGITS_ALPHA[n % DIGITS_ALPHA.length]);
      n = Math.floor(n / DIGITS_ALPHA.length);
    }
  }
  const p = values.slice(0, pattern.length).join('');
  const r = values.slice(pattern.length).join('');
  return `${p} ${r}`;
}

function regionTokensFromCode(code: string): MaskToken[] {
  return code.split('').map((ch) => ({ type: 'digit', fixed: ch }));
}

export function generatePlates(opts: GenerateOptions): GenerateResult {
  const { mode, count, mask, crypto, unique, regionCodes } = opts;

  if (!Number.isInteger(count) || count < PLATE_CONFIG.limits.minCount) {
    return { ok: false, error: `Количество номеров должно быть ≥ ${PLATE_CONFIG.limits.minCount}` };
  }
  if (count > PLATE_CONFIG.limits.maxCount) {
    return { ok: false, error: `Максимум ${PLATE_CONFIG.limits.maxCount} номеров за раз` };
  }

  if (mode === 'mask') {
    if (!mask) return { ok: false, error: 'Введите маску' };
    const parsed = parseMask(mask);
    if (!parsed.ok) return { ok: false, error: parsed.error };
    return generateByMask(parsed.value, count, crypto, unique);
  }

  if (regionCodes.length === 0) return { ok: false, error: 'Выберите хотя бы один регион' };

  if (mode === 'sequential') {
    return generateSequential(regionCodes, count);
  }
  return generateRandom(regionCodes, count, crypto, unique);
}

function generateRandom(
  regionCodes: string[],
  count: number,
  useCrypto: boolean,
  unique: boolean,
): GenerateResult {
  const seen = new Set<string>();
  const plates: string[] = [];
  const maxAttempts = count * 50 + 2000;
  let attempts = 0;

  while (plates.length < count && attempts < maxAttempts) {
    attempts++;
    const regionCode = regionCodes[randomInt(regionCodes.length, useCrypto)];
    const plate = buildRandom(
      [{ tokens: DEFAULT_PATTERN }, { tokens: regionTokensFromCode(regionCode) }],
      useCrypto,
    );
    if (!unique || !seen.has(plate)) {
      seen.add(plate);
      plates.push(plate);
    }
  }

  if (plates.length < count) {
    return {
      ok: false,
      error: `Не удалось сгенерировать ${count} уникальных номеров (получилось ${plates.length})`,
    };
  }
  return {
    ok: true,
    plates,
    meta: { requested: count, generated: plates.length, duplicatesRemoved: attempts - plates.length },
  };
}

function generateSequential(regionCodes: string[], count: number): GenerateResult {
  const plates: string[] = [];
  for (const code of regionCodes) {
    const regionTokens = regionTokensFromCode(code);
    const total = countCombinations(DEFAULT_PATTERN, regionTokens);
    for (let i = 0; i < total && plates.length < count; i++) {
      plates.push(indexToPlate(i, DEFAULT_PATTERN, regionTokens));
    }
    if (plates.length >= count) break;
  }
  if (plates.length < count) {
    return {
      ok: false,
      error: `В выбранных регионах недостаточно комбинаций (доступно ${plates.length}, запрошено ${count})`,
    };
  }
  return {
    ok: true,
    plates,
    meta: { requested: count, generated: plates.length, duplicatesRemoved: 0 },
  };
}

function generateByMask(
  parsed: ParsedMask,
  count: number,
  useCrypto: boolean,
  unique: boolean,
): GenerateResult {
  const total = countCombinations(parsed.pattern, parsed.region);
  if (total < count) {
    return {
      ok: false,
      error: `Недостаточно комбинаций по маске: доступно ${total}, запрошено ${count}`,
    };
  }

  // Если комбинаций мало — детерминированно перечисляем и перемешиваем.
  if (unique && total <= 50000) {
    const all: string[] = [];
    for (let i = 0; i < total; i++) {
      all.push(indexToPlate(i, parsed.pattern, parsed.region));
    }
    shuffleInPlace(all, useCrypto);
    const plates = all.slice(0, count);
    return {
      ok: true,
      plates,
      meta: { requested: count, generated: plates.length, duplicatesRemoved: 0 },
    };
  }

  // Иначе — случайная выборка с дедупликацией.
  const seen = new Set<string>();
  const plates: string[] = [];
  const maxAttempts = count * 50 + 2000;
  let attempts = 0;
  while (plates.length < count && attempts < maxAttempts) {
    attempts++;
    const plate = buildRandom(
      [{ tokens: parsed.pattern }, { tokens: parsed.region }],
      useCrypto,
    );
    if (!unique || !seen.has(plate)) {
      seen.add(plate);
      plates.push(plate);
    }
  }
  if (plates.length < count) {
    return { ok: false, error: 'Не удалось сгенерировать нужное количество уникальных номеров' };
  }
  return {
    ok: true,
    plates,
    meta: { requested: count, generated: plates.length, duplicatesRemoved: attempts - plates.length },
  };
}
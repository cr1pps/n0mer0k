import { PLATE_CONFIG } from '../config/plateConfig';

export type MaskToken =
  | { type: 'letter'; fixed?: string }
  | { type: 'digit'; fixed?: string };

export interface ParsedMask {
  pattern: MaskToken[];
  region: MaskToken[];
}

export type ParseMaskResult =
  | { ok: true; value: ParsedMask }
  | { ok: false; error: string };

/**
 * Маска: «[шаблон] [регион]», например `?###?? 77` или `А123ВС 777`.
 * ? — случайная буква, # — случайная цифра; явные символы фиксированы.
 */
export function parseMask(mask: string): ParseMaskResult {
  const trimmed = mask.trim();
  if (!trimmed) return { ok: false, error: 'Маска не может быть пустой' };

  const parts = trimmed.split(/\s+/);
  if (parts.length !== 2) {
    return { ok: false, error: 'Формат: «ШАБЛОН РЕГИОН», например «?###?? 77»' };
  }
  const [patternPart, regionPart] = parts;

  const pattern: MaskToken[] = [];
  for (const ch of patternPart) {
    if (ch === PLATE_CONFIG.mask.letterWildcard) {
      pattern.push({ type: 'letter' });
    } else if (ch === PLATE_CONFIG.mask.digitWildcard) {
      pattern.push({ type: 'digit' });
    } else if ((PLATE_CONFIG.letters as readonly string[]).includes(ch)) {
      pattern.push({ type: 'letter', fixed: ch });
    } else if (/\d/.test(ch)) {
      pattern.push({ type: 'digit', fixed: ch });
    } else {
      return { ok: false, error: `Недопустимый символ «${ch}» в шаблоне` };
    }
  }

  if (pattern.length !== 6) {
    return { ok: false, error: 'Шаблон должен содержать 6 символов (1 буква, 3 цифры, 2 буквы)' };
  }
  if (pattern[0].type !== 'letter') {
    return { ok: false, error: 'Первый символ шаблона должен быть буквой' };
  }
  if (pattern[1].type !== 'digit' || pattern[2].type !== 'digit' || pattern[3].type !== 'digit') {
    return { ok: false, error: 'Символы 2–4 шаблона должны быть цифрами' };
  }
  if (pattern[4].type !== 'letter' || pattern[5].type !== 'letter') {
    return { ok: false, error: 'Символы 5–6 шаблона должны быть буквами' };
  }

  const region: MaskToken[] = [];
  for (const ch of regionPart) {
    if (ch === PLATE_CONFIG.mask.digitWildcard) {
      region.push({ type: 'digit' });
    } else if (/\d/.test(ch)) {
      region.push({ type: 'digit', fixed: ch });
    } else {
      return { ok: false, error: `Недопустимый символ «${ch}» в коде региона` };
    }
  }
  if (!PLATE_CONFIG.regionCodeLengths.includes(region.length as 2 | 3)) {
    return { ok: false, error: 'Код региона должен содержать 2 или 3 цифры' };
  }

  return { ok: true, value: { pattern, region } };
}
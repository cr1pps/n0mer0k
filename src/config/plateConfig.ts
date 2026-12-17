// Единая точка конфигурации формата, лимитов и алфавитов.
export const PLATE_CONFIG = {
  letters: ['А', 'В', 'Е', 'К', 'М', 'Н', 'О', 'Р', 'С', 'Т', 'У', 'Х'] as const,
  digits: '0123456789',
  regionCodeLengths: [2, 3] as const,
  mask: {
    letterWildcard: '?',
    digitWildcard: '#',
    defaultPattern: '?###?? 77',
  },
  limits: {
    minCount: 1,
    maxCount: 5000,
    historySize: 20,
  },
  defaultParams: {
    mode: 'random' as const,
    count: 10,
    cryptoRandom: true,
    unique: true,
    mask: '?###?? 77',
  },
} as const;

export type PlateMode = 'random' | 'sequential' | 'mask';
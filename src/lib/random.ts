let cryptoAvailable =
  typeof globalThis.crypto !== 'undefined' &&
  typeof globalThis.crypto.getRandomValues === 'function';

export function isCryptoAvailable(): boolean {
  return cryptoAvailable;
}

/** Равномерное целое в [0, max). Использует rejection sampling. */
export function randomInt(max: number, useCrypto: boolean): number {
  if (max <= 1) return 0;
  if (useCrypto && cryptoAvailable) {
    const limit = Math.floor(0xffffffff / max) * max;
    const buf = new Uint32Array(1);
    for (let i = 0; i < 8; i++) {
      crypto.getRandomValues(buf);
      if (buf[0] < limit) return buf[0] % max;
    }
    return buf[0] % max; // fallback после 8 попыток
  }
  return Math.floor(Math.random() * max);
}

export function shuffleInPlace<T>(arr: T[], useCrypto: boolean): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randomInt(i + 1, useCrypto);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
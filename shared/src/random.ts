import type { RandomInt } from './solver.ts'

interface WebCrypto {
  getRandomValues(array: Uint32Array): Uint32Array
}

function assertValidMax(maxExclusive: number): void {
  if (!Number.isInteger(maxExclusive) || maxExclusive < 1 || maxExclusive > 0x100000000) {
    throw new RangeError('maxExclusive must be an integer from 1 to 2^32')
  }
}

/**
 * Cryptographically secure integer in [0, maxExclusive), without modulo bias.
 * Uses Web Crypto, which exists in Node and in browsers.
 */
export const cryptoRandomInt: RandomInt = (maxExclusive) => {
  assertValidMax(maxExclusive)
  const webCrypto = (globalThis as unknown as { crypto?: WebCrypto }).crypto
  if (!webCrypto) {
    throw new Error('Web Crypto is not available in this environment')
  }
  const range = 0x100000000
  const limit = range - (range % maxExclusive)
  const buffer = new Uint32Array(1)
  for (;;) {
    webCrypto.getRandomValues(buffer)
    const value = buffer[0] ?? 0
    if (value < limit) {
      return value % maxExclusive
    }
  }
}

/**
 * Repeatable pseudo-random integers (mulberry32). For tests and demos only.
 * It is NOT cryptographically secure. Never use it for a real draw.
 */
export function createSeededRandomInt(seed: number): RandomInt {
  let state = seed >>> 0
  return (maxExclusive) => {
    assertValidMax(maxExclusive)
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    const fraction = ((t ^ (t >>> 14)) >>> 0) / 4294967296
    return Math.floor(fraction * maxExclusive)
  }
}

/** Fisher-Yates shuffle. Returns a new array; the input is not changed. */
export function shuffled<T>(items: readonly T[], randomInt: RandomInt): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    const a = result[i] as T
    const b = result[j] as T
    result[i] = b
    result[j] = a
  }
  return result
}

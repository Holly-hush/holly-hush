import { describe, expect, it } from 'vitest'
import { createSeededRandomInt, cryptoRandomInt } from './index.ts'
import { shuffled } from './random.ts'

describe('cryptoRandomInt', () => {
  it('stays inside [0, max) and uses the whole range', () => {
    const seen = new Set<number>()
    for (let i = 0; i < 500; i++) {
      const value = cryptoRandomInt(6)
      expect(Number.isInteger(value)).toBe(true)
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(6)
      seen.add(value)
    }
    expect(seen.size).toBe(6)
  })

  it('max of 1 always returns 0', () => {
    expect(cryptoRandomInt(1)).toBe(0)
  })

  it('rejects a bad max', () => {
    expect(() => cryptoRandomInt(0)).toThrow(RangeError)
    expect(() => cryptoRandomInt(-3)).toThrow(RangeError)
    expect(() => cryptoRandomInt(2.5)).toThrow(RangeError)
  })
})

describe('createSeededRandomInt', () => {
  it('repeats for the same seed and differs across seeds', () => {
    const run = (seed: number) => {
      const rnd = createSeededRandomInt(seed)
      return Array.from({ length: 20 }, () => rnd(1000))
    }
    expect(run(7)).toEqual(run(7))
    expect(run(7)).not.toEqual(run(8))
  })

  it('stays inside [0, max)', () => {
    const rnd = createSeededRandomInt(123)
    for (let i = 0; i < 1000; i++) {
      const value = rnd(5)
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(5)
    }
  })
})

describe('shuffled', () => {
  it('returns a permutation and leaves the input unchanged', () => {
    const input = Object.freeze([1, 2, 3, 4, 5, 6])
    const result = shuffled(input, createSeededRandomInt(5))
    expect([...result].sort()).toEqual([1, 2, 3, 4, 5, 6])
    expect(input).toEqual([1, 2, 3, 4, 5, 6])
  })
})

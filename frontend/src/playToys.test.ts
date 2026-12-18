import { describe, expect, it } from 'vitest'
import { LIMITS } from '@holly-hush/shared'
import { addWish, clampNote, IDEAS, NOTE_MAX, removeWish, spinTo, toggleWish, wishNotice } from './playToys.ts'

describe('wishlist toy', () => {
  it('adds a trimmed item', () => {
    const r = addWish([], '  Wool socks ')
    expect(r).toEqual({ ok: true, list: [{ text: 'Wool socks', done: false }] })
  })
  it('refuses empty, long and too many items using the shared limits', () => {
    expect(addWish([], '   ')).toEqual({ ok: false, reason: 'empty' })
    expect(addWish([], 'x'.repeat(LIMITS.wishlistItemLength.max + 1))).toEqual({ ok: false, reason: 'long' })
    const full = Array.from({ length: LIMITS.wishlistItems.max }, (_, i) => ({ text: `a${i}`, done: false }))
    expect(addWish(full, 'one more')).toEqual({ ok: false, reason: 'full' })
  })
  it('ticks and removes items', () => {
    const list = [{ text: 'a', done: false }, { text: 'b', done: false }]
    expect(toggleWish(list, 1)[1]?.done).toBe(true)
    expect(removeWish(list, 0)).toEqual([{ text: 'b', done: false }])
  })
  it('explains each refusal', () => {
    expect(wishNotice('empty')).toMatch(/first/)
    expect(wishNotice('long')).toContain(String(LIMITS.wishlistItemLength.max))
    expect(wishNotice('full')).toContain(String(LIMITS.wishlistItems.max))
  })
})

describe('roulette toy', () => {
  it('lands every segment under the pointer', () => {
    for (let i = 0; i < IDEAS.length; i++) {
      const { index, turn } = spinTo(() => (i + 0.5) / IDEAS.length, 0)
      expect(index).toBe(i)
      const seg = 360 / IDEAS.length
      const centre = (index * seg + seg / 2 + turn) % 360
      expect(Math.round(centre) % 360).toBe(0)
    }
  })
  it('always turns forward and never past the last segment', () => {
    expect(spinTo(() => 0.999999, 725).index).toBe(IDEAS.length - 1)
    expect(spinTo(() => 0, 725).turn).toBeGreaterThan(725)
  })
})

describe('note toy', () => {
  it('cuts a note to its length', () => {
    expect(clampNote('x'.repeat(NOTE_MAX + 20)).length).toBe(NOTE_MAX)
  })
})

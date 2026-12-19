import { LIMITS } from '@holly-hush/shared'

/** Pure helpers for the playground toys. Nothing here is saved or sent anywhere. */

export interface Wish {
  text: string
  done: boolean
}

export type WishResult = { ok: true; list: Wish[] } | { ok: false; reason: 'empty' | 'long' | 'full' }

/** Adds one item, using the same limits as the real wishlist. */
export function addWish(list: Wish[], raw: string): WishResult {
  const text = raw.trim()
  if (text.length < LIMITS.wishlistItemLength.min) return { ok: false, reason: 'empty' }
  if (text.length > LIMITS.wishlistItemLength.max) return { ok: false, reason: 'long' }
  if (list.length >= LIMITS.wishlistItems.max) return { ok: false, reason: 'full' }
  return { ok: true, list: [...list, { text, done: false }] }
}

export function toggleWish(list: Wish[], index: number): Wish[] {
  return list.map((w, i) => (i === index ? { ...w, done: !w.done } : w))
}

export function removeWish(list: Wish[], index: number): Wish[] {
  return list.filter((_, i) => i !== index)
}

export function wishNotice(reason: 'empty' | 'long' | 'full'): string {
  if (reason === 'empty') return 'Write a gift idea first.'
  if (reason === 'long') return `Keep it under ${LIMITS.wishlistItemLength.max} letters.`
  return `A wishlist holds up to ${LIMITS.wishlistItems.max} ideas.`
}

export const IDEAS = [
  { key: 'book', label: 'A good book', tip: 'Pick a story they can curl up with.', img: '/art/wish/book.png', light: '/art/light/wish-book.png' },
  { key: 'scarf', label: 'A cosy scarf', tip: 'Soft wool, in their favourite colour.', img: '/art/wish/scarf.png', light: '/art/light/wish-scarf.png' },
  { key: 'chocolate', label: 'Fine dark chocolate', tip: 'A bar to share by the fire.', img: '/art/wish/chocolate.png', light: '/art/light/wish-chocolate.png' },
  { key: 'gift', label: 'A little surprise', tip: 'Something small, wrapped with care.', img: '/art/play-gift.webp', light: '/art/light/wish-gift.png' },
] as const

/** Picks a wheel segment and the total turn that lands its centre under the pointer. */
export function spinTo(rng: () => number, fromTurn: number): { index: number; turn: number } {
  const n = IDEAS.length
  const index = Math.min(n - 1, Math.floor(rng() * n))
  const seg = 360 / n
  // segment i is centred at i*seg + seg/2 clockwise from the top; rotate the wheel so it ends at 0
  const target = 360 - (index * seg + seg / 2)
  const base = Math.ceil(fromTurn / 360) * 360
  return { index, turn: base + 360 * 4 + target }
}

export const NOTE_MAX = 180

export function clampNote(text: string): string {
  return text.slice(0, NOTE_MAX)
}

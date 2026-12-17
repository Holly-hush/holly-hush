import { LIMITS, type CreateGroupRequest } from '@holly-hush/shared'

/** Pure checks for the forms, so they can be tested. The server checks everything again; these give quick, kind feedback. */

const length = (text: string) => [...text].length

export interface CreateForm {
  name: string
  budget: string
  date: string
  displayName: string
}

export type Checked<T> = { ok: true; value: T } | { ok: false; error: string }

/** True for a real calendar date written YYYY-MM-DD (so not 2026-02-30). */
export function isRealDate(text: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
  if (!match) return false
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const date = new Date(Date.UTC(y, m - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
}

/** `today` is YYYY-MM-DD in the person's own time zone. */
export function checkCreate(form: CreateForm, today: string): Checked<CreateGroupRequest> {
  const name = form.name.trim()
  const displayName = form.displayName.trim()
  if (length(name) < LIMITS.groupNameLength.min) return { ok: false, error: 'Give the group a name.' }
  if (length(name) > LIMITS.groupNameLength.max) return { ok: false, error: `Keep the group name to ${LIMITS.groupNameLength.max} characters.` }
  if (!/^\d+$/.test(form.budget.trim())) return { ok: false, error: 'Enter the budget as a whole number of rupees, for example 500.' }
  const budgetInr = Number(form.budget.trim())
  if (budgetInr < LIMITS.budgetInr.min || budgetInr > LIMITS.budgetInr.max) {
    return { ok: false, error: `The budget must be between ₹${LIMITS.budgetInr.min} and ₹${LIMITS.budgetInr.max.toLocaleString('en-IN')}.` }
  }
  if (!isRealDate(form.date)) return { ok: false, error: 'Pick the date for the gift exchange.' }
  if (form.date < today) return { ok: false, error: 'Pick a date that is today or later.' }
  if (length(displayName) < LIMITS.displayNameLength.min) return { ok: false, error: 'Enter your name, as the others will see it.' }
  if (length(displayName) > LIMITS.displayNameLength.max) return { ok: false, error: `Keep your name to ${LIMITS.displayNameLength.max} characters.` }
  return { ok: true, value: { name, budgetInr, exchangeDate: form.date, displayName } }
}

/** Trim each wish, drop empty rows, and check the limits. Returns the list to send. */
export function checkWishlist(rows: string[]): Checked<string[]> {
  const items = rows.map((row) => row.trim()).filter((row) => row.length > 0)
  if (items.length > LIMITS.wishlistItems.max) return { ok: false, error: `You can add up to ${LIMITS.wishlistItems.max} wishes.` }
  const tooLong = items.find((item) => length(item) > LIMITS.wishlistItemLength.max)
  if (tooLong !== undefined) return { ok: false, error: `Keep each wish to ${LIMITS.wishlistItemLength.max} characters.` }
  return { ok: true, value: items }
}

/** The wishes after taking one away. The list is never left empty: removing the last one clears it, so there is still a box. */
export function withoutWish(rows: string[], index: number): string[] {
  const next = rows.filter((_, i) => i !== index)
  return next.length > 0 ? next : ['']
}

const WISH_ICONS = ['🎁', '🧸', '📚', '☕', '🧦']

/** A small picture for the nth wish, repeating. Decoration only. */
export function wishIcon(index: number): string {
  return WISH_ICONS[index % WISH_ICONS.length] ?? '🎁'
}

/** Today as YYYY-MM-DD in the person's own time zone (not UTC, which can be a day off). */
export function localToday(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

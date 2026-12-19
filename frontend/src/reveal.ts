import { isCharacterId, type GroupState, type RevealRequest, type RevealResponse } from '@holly-hush/shared'

/**
 * The reveal screen's steps, as a pure state machine. The view only draws the current step and sends events.
 *
 *   ready --open--> confirm (DRAWN only) --confirm--> loading --> revealed | error
 *   ready --open--> loading (LOCKED: no warning, the answer is the same every time)
 *
 * The recipient's name and wishlist live only in the `revealed` step, in component state. Nothing here stores,
 * logs, copies or puts them in a URL. Leaving the screen throws the step away; coming back starts at `ready`.
 */
export type RevealStep =
  | { kind: 'waiting' }
  | { kind: 'ready'; needsConfirm: boolean }
  | { kind: 'confirm' }
  | { kind: 'loading'; confirmed: boolean }
  | { kind: 'revealed'; receiverName: string; receiverCharacter?: string; wishlist: string[] }
  | { kind: 'error'; status: number; code: string; canRetry: boolean; confirmed: boolean }

export type RevealEvent =
  | { type: 'open' }
  | { type: 'confirm' }
  | { type: 'cancel' }
  | { type: 'succeeded'; response: RevealResponse }
  | { type: 'failed'; status: number; code: string }
  | { type: 'retry' }

/** Where the screen starts, from the group's state in the latest status. */
export function initialStep(state: GroupState): RevealStep {
  if (state === 'DRAWN') return { kind: 'ready', needsConfirm: true }
  if (state === 'LOCKED') return { kind: 'ready', needsConfirm: false }
  return { kind: 'waiting' }
}

/** Errors the person can fix by trying again. Anything else (not a member, gone, not drawn) will not change. */
const RETRYABLE = new Set(['VERSION_CONFLICT', 'NETWORK', 'UNKNOWN'])

export function revealReducer(step: RevealStep, event: RevealEvent): RevealStep {
  switch (event.type) {
    case 'open':
      if (step.kind !== 'ready') return step
      return step.needsConfirm ? { kind: 'confirm' } : { kind: 'loading', confirmed: false }
    case 'confirm':
      return step.kind === 'confirm' ? { kind: 'loading', confirmed: true } : step
    case 'cancel':
      return step.kind === 'confirm' ? { kind: 'ready', needsConfirm: true } : step
    case 'succeeded':
      if (step.kind !== 'loading') return step
      return {
        kind: 'revealed',
        receiverName: event.response.receiverName,
        ...(event.response.receiverCharacter ? { receiverCharacter: event.response.receiverCharacter } : {}),
        wishlist: [...event.response.wishlist],
      }
    case 'failed':
      if (step.kind !== 'loading') return step
      // The group was still DRAWN although our status said LOCKED: show the warning instead of an error.
      if (event.code === 'LOCK_CONFIRMATION_REQUIRED') return { kind: 'confirm' }
      if (event.code === 'WRONG_STATE') return { kind: 'waiting' }
      return {
        kind: 'error',
        status: event.status,
        code: event.code,
        canRetry: RETRYABLE.has(event.code) || event.status === 429 || event.status >= 500,
        confirmed: step.confirmed,
      }
    case 'retry':
      // Try again with exactly what the person agreed to before. A missing confirmation comes back as
      // LOCK_CONFIRMATION_REQUIRED, which shows the warning.
      return step.kind === 'error' && step.canRetry ? { kind: 'loading', confirmed: step.confirmed } : step
  }
}

/** The request body: `confirmLock: true` only when the person confirmed the warning. */
export function revealBody(confirmed: boolean): RevealRequest {
  return confirmed ? { confirmLock: true } : {}
}

export function revealPath(groupId: string): string {
  return `/groups/${encodeURIComponent(groupId)}/reveal`
}

/**
 * Checks the answer has the shape we expect before the screen uses it, and keeps only the public fields.
 * Returns null for anything else, which the screen shows as a generic failure.
 */
export function readReveal(json: unknown): RevealResponse | null {
  if (typeof json !== 'object' || json === null) return null
  const { receiverName, receiverCharacter, wishlist, state } = json as Record<string, unknown>
  if (typeof receiverName !== 'string' || receiverName.trim() === '') return null
  if (!Array.isArray(wishlist) || !wishlist.every((item) => typeof item === 'string')) return null
  if (state !== 'LOCKED') return null
  // A character is a fixed id or nothing: anything else is dropped, so the screen never builds a picture address from free text.
  return { receiverName, ...(isCharacterId(receiverCharacter) ? { receiverCharacter } : {}), wishlist: [...wishlist], state }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "2026-12-25" as "25 Dec 2026", without time zones getting involved. Anything else is shown as given. */
export function formatExchangeDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate)
  const month = match ? MONTHS[Number(match[2]) - 1] : undefined
  if (!match || !month) return isoDate
  return `${Number(match[3])} ${month} ${match[1]}`
}

/** "₹1,500" in the Indian grouping, for the budget reminder. */
export function formatBudget(budgetInr: number): string {
  return `₹${budgetInr.toLocaleString('en-IN')}`
}

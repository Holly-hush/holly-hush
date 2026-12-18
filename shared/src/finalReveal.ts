import { LIMITS } from './limits.ts'
import type { GroupState } from './states.ts'

/**
 * The final reveal: when everyone has ticked "I am ready to reveal my pair" (on or after the exchange day), or when
 * the wait is over, the pairs board opens for the whole group. Pure functions, so the backend and the screens agree
 * and tests can set the date. See docs/contract.md, section 2a.
 */

/** India is UTC+5:30 all year (no daylight saving). */
const INDIA_OFFSET_MINUTES = 330

/** Today's date in India, as "YYYY-MM-DD". Always computed on the server from its own clock. */
export function indiaDate(now: Date): string {
  return new Date(now.getTime() + INDIA_OFFSET_MINUTES * 60_000).toISOString().slice(0, 10)
}

/** The date `days` after an ISO date ("2026-12-25" plus 3 is "2026-12-28"). Dates compare correctly as text. */
export function addDays(isoDate: string, days: number): string {
  const t = Date.parse(`${isoDate}T00:00:00Z`)
  if (Number.isNaN(t)) throw new Error('not an ISO date')
  return new Date(t + days * 86_400_000).toISOString().slice(0, 10)
}

export interface RevealWindow {
  /** The exchange day has come (India time): people may tick. */
  dayReached: boolean
  /** The wait is over: the pairs open whether or not everyone ticked. */
  autoOpen: boolean
  /** The first day the pairs open on their own. */
  autoOpensOn: string
}

export function revealWindow(exchangeDate: string, now: Date): RevealWindow {
  const today = indiaDate(now)
  const autoOpensOn = addDays(exchangeDate, LIMITS.finalRevealWaitDays)
  return { dayReached: today >= exchangeDate, autoOpen: today >= autoOpensOn, autoOpensOn }
}

/** True when everyone currently in the group has ticked (and there is somebody). */
export function everyoneReady(ready: readonly boolean[]): boolean {
  return ready.length > 0 && ready.every(Boolean)
}

export function readyCount(ready: readonly boolean[]): number {
  return ready.filter(Boolean).length
}

/**
 * Can the whole group see the pairs? Only once a draw exists, and then when everyone has ticked or the wait is over.
 * Nobody, including the host, has any other way to see them.
 */
export function pairsAreOpen(input: { state: GroupState; ready: readonly boolean[]; exchangeDate: string; now: Date }): boolean {
  if (input.state !== 'DRAWN' && input.state !== 'LOCKED') return false
  return everyoneReady(input.ready) || revealWindow(input.exchangeDate, input.now).autoOpen
}

/**
 * Does this group still count as one of a person's active groups? It stops counting once the pairs have opened, or the wait after the
 * exchange day is over (which opens them anyway), whatever state it is in. So an old group nobody finished cannot block someone forever.
 */
export function groupIsActive(input: { state: GroupState; ready: readonly boolean[]; exchangeDate: string; now: Date }): boolean {
  return !(pairsAreOpen(input) || revealWindow(input.exchangeDate, input.now).autoOpen)
}

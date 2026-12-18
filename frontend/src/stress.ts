import { LIMITS, cryptoRandomInt, type RandomInt } from '@holly-hush/shared'
import { nameOf, labelsFor } from './exclusions.ts'
import { removePerson, type PlayState } from './playground.ts'

/**
 * Stress it: after the draw, and before anyone has peeked, people drop out one at a time (chosen at random) until the
 * group is as small as the rules allow. Each drop-out runs the real repair and the real integrity checks, and one row
 * of counts is kept for it. The rows hold a first name, two counts and one pass/fail flag: never who got whom.
 *
 * Pure: a state goes in, a new state and the rows come out. Randomness is injected (a seeded source in tests). It is
 * only ever used inside the click handler, never inside a React updater.
 */

export interface StressStep {
  /** The made-up person who dropped out. */
  name: string
  /** How many people got a new match, and how many kept theirs. */
  changed: number
  preserved: number
  /** People left after this drop-out. */
  remaining: number
  /** True when all four integrity checks passed after the repair. */
  checksPass: boolean
}

export type StressStop =
  /** The group is down to the smallest size the rules allow. */
  | 'minimum'
  /** Repair could not remove the chosen person without breaking a rule; nothing was changed for them. */
  | 'cannot-repair'
  /** Someone has peeked, so nobody can be removed any more. */
  | 'locked'
  /** There is no draw yet, so there is nothing to stress. */
  | 'not-drawn'

export interface StressResult {
  state: PlayState
  steps: StressStep[]
  stopped: StressStop
}

/** True when the button can do something: the names are drawn, nobody has peeked, and someone can still leave. */
export function canStress(state: PlayState): boolean {
  return state.phase === 'DRAWN' && state.assignment !== null && state.people.length > LIMITS.members.min
}

/** Why the button is off, in plain words. Null when it is on. */
export function stressHelp(state: PlayState): string | null {
  if (state.phase === 'OPEN' || state.assignment === null) return 'Draw the names first.'
  if (state.phase === 'LOCKED') return 'Someone has peeked, so nobody can be removed.'
  if (state.people.length <= LIMITS.members.min) return `A group needs at least ${LIMITS.members.min} people.`
  return null
}

export function stressIt(state: PlayState, randomInt: RandomInt = cryptoRandomInt): StressResult {
  if (state.phase === 'LOCKED') return { state, steps: [], stopped: 'locked' }
  if (state.phase !== 'DRAWN' || state.assignment === null) return { state, steps: [], stopped: 'not-drawn' }

  const steps: StressStep[] = []
  let current = state
  while (current.people.length > LIMITS.members.min) {
    const leaver = current.people[randomInt(current.people.length)]
    if (!leaver) break
    const next = removePerson(current, leaver.memberId, randomInt)
    if (next.notice?.kind !== 'repaired' || !next.checks) {
      // Repair refused (the blocks leave no way to remove this person). Stop here with the last good state.
      return { state: current, steps, stopped: 'cannot-repair' }
    }
    const checks = next.checks
    steps.push({
      name: nameOf(labelsFor(current.people), leaver.memberId),
      changed: next.notice.changed,
      preserved: next.notice.preserved,
      remaining: next.people.length,
      checksPass: checks.everyoneGivesOnce && checks.everyoneReceivesOnce && checks.noSelfPair && checks.noBlockedPair,
    })
    current = next
  }
  return { state: current, steps, stopped: 'minimum' }
}

/** One line over the whole run, counts only. */
export function summarize(steps: readonly StressStep[]): { removed: number; changed: number; allPassed: boolean } {
  return {
    removed: steps.length,
    changed: steps.reduce((sum, s) => sum + s.changed, 0),
    allPassed: steps.every((s) => s.checksPass),
  }
}

/** Plain-language reason a run ended. */
export function describeStop(stopped: StressStop): string {
  switch (stopped) {
    case 'minimum':
      return `Stopped at ${LIMITS.members.min} people, the smallest group allowed.`
    case 'cannot-repair':
      return 'Stopped: the next person could not be removed without breaking a rule. Nothing was changed for them.'
    case 'locked':
      return 'Someone has peeked, so nobody can be removed.'
    case 'not-drawn':
      return 'Draw the names first.'
  }
}

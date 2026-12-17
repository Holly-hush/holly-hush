import {
  LIMITS,
  checkInvariants,
  cryptoRandomInt,
  draw,
  repair,
  type Block,
  type BlockedPair,
  type InvariantReport,
  type RandomInt,
} from '@holly-hush/shared'
import { addPair, labelsFor, nameOf, removePair, type PairProblem, type Person } from './exclusions.ts'

/**
 * The playground: a no-login sandbox that runs the same `draw`, `repair` and `checkInvariants` as the real app,
 * in the browser, with made-up people. It calls no backend and stores nothing (no storage, no cookies, no network),
 * and it follows the real rules so people can try them:
 *
 *   OPEN   set up: add people, block pairs, draw
 *   DRAWN  names are drawn; someone can still drop out, and the draw is repaired (counts only)
 *   LOCKED the first peek locks the group: nobody can be removed any more
 *
 * Every function takes a state and returns a new one, so they are easy to test. Randomness is injected (the
 * cryptographic source by default, a seeded one in tests), and it is only ever used inside the event handlers,
 * never inside a React updater. The draw lives in the state of one screen only and is never shown as a whole:
 * the screen shows the integrity checks (flags and counts) and lets you peek at one made-up person at a time,
 * the way each real person sees only their own match.
 */

export type Phase = 'OPEN' | 'DRAWN' | 'LOCKED'

export type Notice =
  | { kind: 'drawn' }
  /** No valid draw exists. `stuck` are the people who cannot all be given someone. */
  | { kind: 'impossible'; stuck: string[] }
  | { kind: 'too-few' }
  | { kind: 'full' }
  | { kind: 'cannot-repair' }
  | { kind: 'locked' }
  | { kind: 'repaired'; name: string; changed: number; preserved: number }

export interface PlayState {
  phase: Phase
  people: Person[]
  blocks: Block[]
  /** Giver id to recipient id. Kept in this screen's state only, and never shown as a whole. */
  assignment: ReadonlyMap<string, string> | null
  checks: InvariantReport | null
  notice: Notice | null
  /** The made-up person whose own match is on screen, or null. */
  peeking: string | null
  first: string
  second: string
  problem: PairProblem | null
  shake: number
}

/** Twenty made-up festive names: enough for the largest group (`LIMITS.members.max`). */
export const FAKE_NAMES = [
  'Holly', 'Nick', 'Noel', 'Ivy', 'Rudy', 'Carol', 'Frost', 'Jingle', 'Tinsel', 'Berry',
  'Cocoa', 'Ginger', 'Pudding', 'Snowy', 'Comet', 'Cupid', 'Blitzen', 'Dasher', 'Prancer', 'Vixen',
] as const

const person = (index: number): Person => ({ memberId: `p_${index}`, displayName: FAKE_NAMES[index] as string })
const pair = (a: number, b: number): Block => ({ memberAId: `p_${a}`, memberBId: `p_${b}` })

export type PresetName = 'couples' | 'stuck'

export const PRESETS: Record<PresetName, { label: string; people: number; blocks: Block[] }> = {
  couples: { label: 'Two couples', people: 6, blocks: [pair(0, 1), pair(2, 3)] },
  // The first person is blocked with everybody, so nobody is left for them: no valid draw exists.
  stuck: { label: 'No valid draw', people: 4, blocks: [pair(0, 1), pair(0, 2), pair(0, 3)] },
}

export function initialPlayground(preset: PresetName = 'couples'): PlayState {
  const { people, blocks } = PRESETS[preset]
  return {
    phase: 'OPEN',
    people: Array.from({ length: people }, (_, i) => person(i)),
    blocks: blocks.map((b) => ({ ...b })),
    assignment: null,
    checks: null,
    notice: null,
    peeking: null,
    first: '',
    second: '',
    problem: null,
    shake: 0,
  }
}

const toPairs = (blocks: readonly Block[]): BlockedPair[] => blocks.map((b) => [b.memberAId, b.memberBId] as const)
const ids = (people: readonly Person[]): string[] => people.map((p) => p.memberId)

/** Changes to the set-up are only allowed before the draw. */
const editable = (state: PlayState): boolean => state.phase === 'OPEN'

export function pickFirst(state: PlayState, memberId: string): PlayState {
  if (!editable(state)) return state
  return { ...state, first: memberId, second: memberId === state.second ? '' : state.second, problem: null }
}

export function pickSecond(state: PlayState, memberId: string): PlayState {
  if (!editable(state)) return state
  return { ...state, second: memberId, first: memberId === state.first ? '' : state.first, problem: null }
}

/** Blocks the two chosen people from drawing each other, using the same rules as the real exclusion editor. */
export function addBlock(state: PlayState): PlayState {
  if (!editable(state)) return state
  const result = addPair(state.blocks, state.first, state.second, state.people)
  if (!result.ok) return { ...state, problem: result.problem, shake: state.shake + 1 }
  return { ...state, blocks: result.blocks, first: '', second: '', problem: null, notice: null }
}

export function removeBlock(state: PlayState, memberAId: string, memberBId: string): PlayState {
  if (!editable(state)) return state
  return { ...state, blocks: removePair(state.blocks, memberAId, memberBId), problem: null, notice: null }
}

/** Adds the next unused made-up name, up to the real group limit. */
export function addPerson(state: PlayState): PlayState {
  if (!editable(state)) return state
  if (state.people.length >= LIMITS.members.max) return { ...state, notice: { kind: 'full' } }
  const used = new Set(ids(state.people))
  const index = FAKE_NAMES.findIndex((_, i) => !used.has(`p_${i}`))
  if (index < 0) return { ...state, notice: { kind: 'full' } }
  return { ...state, people: [...state.people, person(index)], notice: null }
}

const without = (state: PlayState, memberId: string): Pick<PlayState, 'people' | 'blocks' | 'first' | 'second'> => ({
  people: state.people.filter((p) => p.memberId !== memberId),
  blocks: state.blocks.filter((b) => b.memberAId !== memberId && b.memberBId !== memberId),
  first: state.first === memberId ? '' : state.first,
  second: state.second === memberId ? '' : state.second,
})

/**
 * Removes a person, the way the real app does:
 * OPEN: they are simply gone, and so are their blocks. DRAWN: the draw is repaired with as few changes as possible
 * and only the counts are reported. LOCKED: refused, because someone has already looked.
 */
export function removePerson(state: PlayState, memberId: string, randomInt: RandomInt = cryptoRandomInt): PlayState {
  const leaver = state.people.find((p) => p.memberId === memberId)
  if (!leaver) return state
  if (state.phase === 'LOCKED') return { ...state, notice: { kind: 'locked' } }
  if (state.people.length <= LIMITS.members.min) return { ...state, notice: { kind: 'too-few' } }
  if (state.phase === 'OPEN' || !state.assignment) return { ...state, ...without(state, memberId), problem: null, notice: null }

  const result = repair({
    assignment: state.assignment,
    members: ids(state.people),
    blocked: toPairs(state.blocks),
    leaver: memberId,
    randomInt,
  })
  if (!result.ok) {
    return { ...state, notice: { kind: result.reason === 'TOO_FEW_MEMBERS' ? 'too-few' : 'cannot-repair' } }
  }
  const rest = without(state, memberId)
  return {
    ...state,
    ...rest,
    assignment: result.assignment,
    checks: checkInvariants({ members: ids(rest.people), blocked: toPairs(rest.blocks), assignment: result.assignment }),
    notice: {
      kind: 'repaired',
      name: nameOf(labelsFor(state.people), memberId),
      changed: result.changed,
      preserved: result.preserved,
    },
    peeking: null,
  }
}

/** Draws the names. If the blocks leave no valid draw, nothing changes and the stuck people are named. */
export function drawNames(state: PlayState, randomInt: RandomInt = cryptoRandomInt): PlayState {
  if (!editable(state)) return state
  if (state.people.length < LIMITS.members.min) return { ...state, notice: { kind: 'too-few' } }
  const members = ids(state.people)
  const blocked = toPairs(state.blocks)
  const result = draw({ members, blocked, randomInt })
  if (!result.ok) {
    return { ...state, notice: { kind: 'impossible', stuck: [...result.blockedMemberIds] } }
  }
  return {
    ...state,
    phase: 'DRAWN',
    assignment: result.assignment,
    checks: checkInvariants({ members, blocked, assignment: result.assignment }),
    notice: { kind: 'drawn' },
    first: '',
    second: '',
    problem: null,
  }
}

/** Looks at one made-up person's own match. The first look locks the group, as in the real app. */
export function peekAs(state: PlayState, memberId: string): PlayState {
  if (state.phase === 'OPEN' || !state.assignment) return state
  if (!state.people.some((p) => p.memberId === memberId)) return state
  return { ...state, phase: 'LOCKED', peeking: memberId, notice: null }
}

export function closePeek(state: PlayState): PlayState {
  return state.peeking === null ? state : { ...state, peeking: null }
}

/** What the peek shows: one person's name and their own recipient. Never more. */
export function peekView(state: PlayState): { name: string; receiver: string } | null {
  if (state.peeking === null || !state.assignment) return null
  const receiverId = state.assignment.get(state.peeking)
  if (receiverId === undefined) return null
  const labels = labelsFor(state.people)
  return { name: nameOf(labels, state.peeking), receiver: nameOf(labels, receiverId) }
}

/** The four integrity checks, as plain rows for the screen. Flags only. */
export function checkRows(report: InvariantReport): { label: string; ok: boolean }[] {
  return [
    { label: 'Everyone gives exactly one gift', ok: report.everyoneGivesOnce },
    { label: 'Everyone receives exactly one gift', ok: report.everyoneReceivesOnce },
    { label: 'Nobody draws themselves', ok: report.noSelfPair },
    { label: 'No blocked pair was matched', ok: report.noBlockedPair },
  ]
}

/** One line on what is allowed at each stage. */
export function phaseHelp(phase: Phase): string {
  switch (phase) {
    case 'OPEN':
      return 'Add people, block pairs, then draw.'
    case 'DRAWN':
      return 'Names are drawn. Someone can still drop out, and the draw is repaired.'
    case 'LOCKED':
      return 'Someone has looked at their match. Nobody can be removed now.'
  }
}

/** Plain-language text for what just happened. */
export function describeNotice(notice: Notice, people: readonly Person[]): string {
  const labels = labelsFor(people)
  switch (notice.kind) {
    case 'drawn':
      return 'Names drawn. Check the list below, or peek as one person.'
    case 'impossible': {
      const names = notice.stuck.map((id) => nameOf(labels, id))
      return names.length > 0
        ? `No valid draw exists with these blocks. Stuck: ${names.join(', ')}. Remove a block and try again.`
        : 'No valid draw exists with these blocks. Remove a block and try again.'
    }
    case 'too-few':
      return `A group needs at least ${LIMITS.members.min} people.`
    case 'full':
      return `A group holds at most ${LIMITS.members.max} people.`
    case 'cannot-repair':
      return 'The draw cannot be repaired without this person. Nothing was changed.'
    case 'locked':
      return 'Someone has already seen their match, so people can no longer be removed.'
    case 'repaired':
      return `${notice.name} dropped out. Repaired: ${notice.changed} changed, ${notice.preserved} kept.`
  }
}

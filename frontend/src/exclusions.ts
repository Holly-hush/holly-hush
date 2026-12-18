import { LIMITS, type Block, type SetExclusionsResponse } from '@holly-hush/shared'

/**
 * The one place that builds and checks lists of "must not draw each other" pairs. The exclusion editor uses it now;
 * the later "household" feature will reuse it, so every rule lives here and every function either returns a complete,
 * valid list or says plainly why it cannot. Nothing here ever drops a pair quietly.
 *
 * A block means neither person may draw the other, so (A, B) and (B, A) are the same pair. Everything is pure and
 * works on opaque member ids; names are only for showing.
 */

export interface Person {
  memberId: string
  displayName: string
}

/** Why a pair or a list is not acceptable. `TOO_MANY` says how many pairs would be needed and the limit. */
export type PairProblem =
  | { kind: 'MISSING' }
  | { kind: 'SAME_PERSON' }
  | { kind: 'UNKNOWN_MEMBER' }
  | { kind: 'DUPLICATE' }
  | { kind: 'TOO_MANY'; needed: number; max: number }

export type PairResult = { ok: true; blocks: Block[] } | { ok: false; problem: PairProblem }

export const MAX_PAIRS: number = LIMITS.blockedPairs.max

/** The same text for a pair whichever way round it is written. */
export function pairKey(a: string, b: string): string {
  return a < b ? JSON.stringify([a, b]) : JSON.stringify([b, a])
}

const keyOf = (block: Block): string => pairKey(block.memberAId, block.memberBId)

function knownIds(people: readonly Person[]): Set<string> {
  return new Set(people.map((p) => p.memberId))
}

/** Checks one new pair against the current list. The first problem found is returned. */
export function checkPair(blocks: readonly Block[], a: string, b: string, people: readonly Person[]): PairProblem | null {
  if (a === '' || b === '') return { kind: 'MISSING' }
  if (a === b) return { kind: 'SAME_PERSON' }
  const known = knownIds(people)
  if (!known.has(a) || !known.has(b)) return { kind: 'UNKNOWN_MEMBER' }
  const key = pairKey(a, b)
  if (blocks.some((block) => keyOf(block) === key)) return { kind: 'DUPLICATE' }
  if (blocks.length + 1 > MAX_PAIRS) return { kind: 'TOO_MANY', needed: blocks.length + 1, max: MAX_PAIRS }
  return null
}

/** Adds one pair, in the order given, or says why not. The list passed in is never changed. */
export function addPair(blocks: readonly Block[], a: string, b: string, people: readonly Person[]): PairResult {
  const problem = checkPair(blocks, a, b, people)
  if (problem) return { ok: false, problem }
  return { ok: true, blocks: [...blocks, { memberAId: a, memberBId: b }] }
}

/** Removes a pair whichever way round it was written. A pair that is not there leaves the list as it was. */
export function removePair(blocks: readonly Block[], a: string, b: string): Block[] {
  const key = pairKey(a, b)
  return blocks.filter((block) => keyOf(block) !== key)
}

/**
 * Every problem in a whole list, one entry per kind (for a list that came from the server or was built by hand).
 * An empty answer means the list is acceptable to send.
 */
export function validateBlocks(blocks: readonly Block[], people: readonly Person[]): PairProblem[] {
  const known = knownIds(people)
  const seen = new Set<string>()
  let same = false
  let unknown = false
  let duplicate = false
  for (const block of blocks) {
    if (block.memberAId === block.memberBId) same = true
    else if (!known.has(block.memberAId) || !known.has(block.memberBId)) unknown = true
    const key = keyOf(block)
    if (seen.has(key)) duplicate = true
    seen.add(key)
  }
  const problems: PairProblem[] = []
  if (same) problems.push({ kind: 'SAME_PERSON' })
  if (unknown) problems.push({ kind: 'UNKNOWN_MEMBER' })
  if (duplicate) problems.push({ kind: 'DUPLICATE' })
  if (blocks.length > MAX_PAIRS) problems.push({ kind: 'TOO_MANY', needed: blocks.length, max: MAX_PAIRS })
  return problems
}

/** Every pair of people inside a group of ids, once each: n people make n * (n - 1) / 2 pairs. */
export function pairsWithin(ids: readonly string[]): [string, string][] {
  const unique = [...new Set(ids)]
  const pairs: [string, string][] = []
  for (let i = 0; i < unique.length; i++) {
    for (let j = i + 1; j < unique.length; j++) pairs.push([unique[i] as string, unique[j] as string])
  }
  return pairs
}

/**
 * Blocks everyone in a group of ids from drawing each other (a household). Pairs that are already in the list are
 * kept, not added twice. If the result would go over the limit, nothing is added and the answer says how many pairs
 * the list would need: one household of 11 people alone is 55 pairs, over the limit of 50.
 */
export function addHousehold(blocks: readonly Block[], ids: readonly string[], people: readonly Person[]): PairResult {
  const unique = [...new Set(ids)]
  if (unique.length < 2) return { ok: false, problem: { kind: 'MISSING' } }
  const known = knownIds(people)
  if (unique.some((id) => !known.has(id))) return { ok: false, problem: { kind: 'UNKNOWN_MEMBER' } }
  const have = new Set(blocks.map(keyOf))
  const fresh = pairsWithin(unique).filter(([a, b]) => !have.has(pairKey(a, b)))
  const needed = blocks.length + fresh.length
  if (needed > MAX_PAIRS) return { ok: false, problem: { kind: 'TOO_MANY', needed, max: MAX_PAIRS } }
  return { ok: true, blocks: [...blocks, ...fresh.map(([a, b]) => ({ memberAId: a, memberBId: b }))] }
}

/** The same set of pairs, whatever the order of the list or of each pair. */
export function sameList(a: readonly Block[], b: readonly Block[]): boolean {
  if (a.length !== b.length) return false
  const keys = new Set(a.map(keyOf))
  return keys.size === a.length && b.every((block) => keys.delete(keyOf(block)))
}

/** Plain-language text for a problem, to show next to the pickers. */
export function describeProblem(problem: PairProblem): string {
  switch (problem.kind) {
    case 'MISSING':
      return 'Choose two people.'
    case 'SAME_PERSON':
      return 'Choose two different people.'
    case 'UNKNOWN_MEMBER':
      return 'That person is no longer in the group.'
    case 'DUPLICATE':
      return 'That pair is already on the list.'
    case 'TOO_MANY':
      return `That makes ${problem.needed} pairs, and the limit is ${problem.max}. Remove some pairs first.`
  }
}

/** A name for each member. Two people with the same name get "(2)", "(3)" and so on, so they can be told apart. */
export function labelsFor(people: readonly Person[]): Map<string, string> {
  const counts = new Map<string, number>()
  const labels = new Map<string, string>()
  for (const person of people) {
    const name = person.displayName.trim() || 'Someone'
    const n = (counts.get(name) ?? 0) + 1
    counts.set(name, n)
    labels.set(person.memberId, n === 1 ? name : `${name} (${n})`)
  }
  // The first of a repeated name needs a number too, or "Riya" and "Riya (2)" read as one person and a copy.
  const repeated = new Set([...counts].filter(([, n]) => n > 1).map(([name]) => name))
  for (const person of people) {
    const name = person.displayName.trim() || 'Someone'
    if (repeated.has(name) && labels.get(person.memberId) === name) labels.set(person.memberId, `${name} (1)`)
  }
  return labels
}

export const LEFT_THE_GROUP = 'Someone who left'

export function nameOf(labels: ReadonlyMap<string, string>, memberId: string): string {
  return labels.get(memberId) ?? LEFT_THE_GROUP
}

export interface Choice {
  memberId: string
  label: string
  disabled: boolean
  /** Why it cannot be chosen, when it cannot. */
  note?: string
}

/** The people to offer in a picker. With `other` set, the people who cannot be paired with them are disabled. */
export function choices(people: readonly Person[], blocks: readonly Block[], other: string): Choice[] {
  const labels = labelsFor(people)
  return people.map((person) => {
    const label = nameOf(labels, person.memberId)
    if (other === '') return { memberId: person.memberId, label, disabled: false }
    if (person.memberId === other) return { memberId: person.memberId, label, disabled: true, note: 'same person' }
    if (blocks.some((block) => keyOf(block) === pairKey(person.memberId, other))) {
      return { memberId: person.memberId, label, disabled: true, note: 'already blocked' }
    }
    return { memberId: person.memberId, label, disabled: false }
  })
}

/** How full the list is, from 0 to 1, for the counter ring. */
export function fill(used: number): number {
  return Math.min(1, Math.max(0, used / MAX_PAIRS))
}

export type Meter = 'calm' | 'near' | 'full'

/** The counter turns gold when the list is nearly full (from 80%) and red when it is. */
export function meter(used: number): Meter {
  if (used >= MAX_PAIRS) return 'full'
  return fill(used) >= 0.8 ? 'near' : 'calm'
}

export function exclusionsPath(groupId: string): string {
  return `/groups/${encodeURIComponent(groupId)}/exclusions`
}

/** Checks the answer to a save has the shape we expect, and keeps only its public fields. */
export function readExclusions(json: unknown): SetExclusionsResponse | null {
  if (typeof json !== 'object' || json === null) return null
  const { blocks, version } = json as Record<string, unknown>
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 0) return null
  if (!Array.isArray(blocks) || blocks.length > MAX_PAIRS) return null
  const clean: Block[] = []
  for (const item of blocks) {
    if (typeof item !== 'object' || item === null) return null
    const { memberAId, memberBId } = item as Record<string, unknown>
    if (typeof memberAId !== 'string' || typeof memberBId !== 'string') return null
    clean.push({ memberAId, memberBId })
  }
  return { blocks: clean, version }
}

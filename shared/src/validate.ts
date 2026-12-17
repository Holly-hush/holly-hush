import { LIMITS } from './limits.ts'
import type { BlockedPair, MemberId } from './solver.ts'

/** Key for a pair, in one direction. Add both directions to treat a block as symmetric. */
export function pairKey(a: MemberId, b: MemberId): string {
  return `${a}\u0000${b}`
}

/** Both directions of every block. A block that names the same member twice has no effect. */
export function buildBlockedSet(blocked: readonly BlockedPair[]): Set<string> {
  const set = new Set<string>()
  for (const [a, b] of blocked) {
    set.add(pairKey(a, b))
    set.add(pairKey(b, a))
  }
  return set
}

/**
 * True when the member list and blocks are usable: 3 to 20 members, each id a
 * non-empty string, no duplicates, and every blocked id is a known member.
 */
export function isValidSolverInput(
  members: readonly MemberId[],
  blocked: readonly BlockedPair[],
): boolean {
  if (!Array.isArray(members) || !Array.isArray(blocked)) return false
  if (members.length < LIMITS.members.min || members.length > LIMITS.members.max) return false
  const known = new Set<string>()
  for (const id of members) {
    if (typeof id !== 'string' || id.length === 0 || known.has(id)) return false
    known.add(id)
  }
  for (const pair of blocked) {
    if (!Array.isArray(pair) || pair.length !== 2) return false
    const [a, b] = pair
    if (typeof a !== 'string' || typeof b !== 'string') return false
    if (!known.has(a) || !known.has(b)) return false
  }
  return true
}

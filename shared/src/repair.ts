import { checkInvariants } from './invariants.ts'
import { cryptoRandomInt, shuffled } from './random.ts'
import type { MemberId, RepairInput, RepairResult } from './solver.ts'
import { buildBlockedSet, isValidSolverInput, pairKey } from './validate.ts'

/**
 * Removes one member from an existing draw and changes as few other people's
 * recipients as possible.
 *
 * When the leaver goes, exactly one survivor (`orphan`) loses their recipient and
 * exactly one survivor (`freed`) loses their giver. They may be the same person.
 * The smallest repair is the shortest alternating path from the orphan to the
 * freed recipient, found by breadth-first search over givers: the orphan takes a
 * new recipient, whose current giver takes another, and so on until the freed
 * recipient is taken. Every giver on that path changes; nobody else does. Cycles
 * only add changes, so they are never worth using. If no path exists, no valid
 * draw exists for the survivors at all.
 *
 * Ties between equally short paths are broken with the injected random source.
 * Pure function: nothing is mutated, and the result is never logged or returned
 * by a route (only the counts are).
 */
export function repair(input: RepairInput): RepairResult {
  const { assignment, members, blocked, leaver } = input
  const invalid: RepairResult = { ok: false, reason: 'INVALID_INPUT' }

  if (!isValidSolverInput(members, blocked)) return invalid
  if (typeof leaver !== 'string' || !members.includes(leaver)) return invalid
  if (!(assignment instanceof Map)) return invalid
  // The current draw must itself be valid for the whole group. Never repair on top of garbage.
  if (!checkInvariants({ members, blocked, assignment }).ok) return invalid

  const survivors = members.filter((m) => m !== leaver)
  if (survivors.length < 3) return { ok: false, reason: 'TOO_FEW_MEMBERS' }

  const randomInt = input.randomInt ?? cryptoRandomInt
  const blockedSet = buildBlockedSet(blocked)
  const current = (giver: MemberId): MemberId => assignment.get(giver) as MemberId

  const freed = current(leaver)
  const orphan = survivors.find((s) => current(s) === leaver) as MemberId

  // Who currently gives to each survivor-recipient. Only `freed` has nobody (its giver left).
  const giverOf = new Map<MemberId, MemberId>()
  for (const s of survivors) {
    if (s !== orphan) giverOf.set(current(s), s)
  }

  // Breadth-first over givers. `cameFrom` maps a recipient to the giver who reached it.
  const cameFrom = new Map<MemberId, MemberId>()
  const queue: MemberId[] = [orphan]
  let found = false
  for (let head = 0; head < queue.length && !found; head++) {
    const giver = queue[head] as MemberId
    for (const candidate of shuffled(survivors, randomInt)) {
      if (candidate === giver) continue
      if (blockedSet.has(pairKey(giver, candidate))) continue
      if (cameFrom.has(candidate)) continue
      cameFrom.set(candidate, giver)
      if (candidate === freed) {
        found = true
        break
      }
      const next = giverOf.get(candidate)
      if (next !== undefined) queue.push(next)
    }
  }
  if (!found) return { ok: false, reason: 'CANNOT_REPAIR' }

  // Walk back from the freed recipient to the orphan, giving each giver on the path a new recipient.
  const reassigned = new Map<MemberId, MemberId>()
  let recipient: MemberId = freed
  for (;;) {
    const giver = cameFrom.get(recipient) as MemberId
    reassigned.set(giver, recipient)
    if (giver === orphan) break
    recipient = current(giver) // the recipient this giver was reached through
  }

  const next = new Map<MemberId, MemberId>()
  for (const s of survivors) next.set(s, reassigned.get(s) ?? current(s))

  const affectedMemberIds = survivors.filter((s) => reassigned.has(s))
  return {
    ok: true,
    assignment: next,
    changed: affectedMemberIds.length,
    preserved: survivors.length - affectedMemberIds.length,
    affectedMemberIds,
  }
}

import { cryptoRandomInt, shuffled } from './random.ts'
import type { Assignment, DrawInput, DrawResult, MemberId } from './solver.ts'
import { buildBlockedSet, isValidSolverInput, pairKey } from './validate.ts'

/**
 * Draw: a perfect matching from givers to recipients.
 *
 * Nobody draws themselves, and both directions of every block are forbidden.
 * Randomness comes from the injected RandomInt (cryptographic by default).
 * The order of givers and of each giver's options is shuffled, then augmenting
 * paths (Kuhn's algorithm) find a perfect matching if one exists. This gives a
 * valid draw but makes NO claim that every valid draw is equally likely.
 *
 * Returns a clean failure instead of looping when no draw exists, with the
 * members who cannot all be given a distinct valid receiver. Never mutates its
 * input. Never throws on bad input: it returns INVALID_INPUT.
 */
export function draw(input: DrawInput): DrawResult {
  const { members, blocked } = input
  if (!isValidSolverInput(members, blocked)) {
    return { ok: false, reason: 'INVALID_INPUT', blockedMemberIds: [] }
  }
  const randomInt = input.randomInt ?? cryptoRandomInt
  const blockedSet = buildBlockedSet(blocked)
  const count = members.length

  // For each giver (by index): the recipients they may draw, in shuffled order.
  const options: number[][] = members.map((giver, giverIndex) => {
    const allowed: number[] = []
    members.forEach((recipient, recipientIndex) => {
      if (recipientIndex !== giverIndex && !blockedSet.has(pairKey(giver, recipient))) {
        allowed.push(recipientIndex)
      }
    })
    return shuffled(allowed, randomInt)
  })

  const giverOf: number[] = new Array<number>(count).fill(-1) // recipient index -> giver index
  const giverOrder = shuffled(
    members.map((_, index) => index),
    randomInt,
  )

  const tryAugment = (giver: number, seen: boolean[]): boolean => {
    for (const recipient of options[giver] ?? []) {
      if (seen[recipient]) continue
      seen[recipient] = true
      const current = giverOf[recipient] ?? -1
      if (current === -1 || tryAugment(current, seen)) {
        giverOf[recipient] = giver
        return true
      }
    }
    return false
  }

  const unmatched: number[] = []
  for (const giver of giverOrder) {
    if (!tryAugment(giver, new Array<boolean>(count).fill(false))) {
      unmatched.push(giver)
    }
  }

  if (unmatched.length > 0) {
    return {
      ok: false,
      reason: 'NO_VALID_DRAW',
      blockedMemberIds: findStuckMembers(members, options, giverOf, unmatched),
    }
  }

  const recipientOf: number[] = new Array<number>(count).fill(-1)
  giverOf.forEach((giver, recipient) => {
    recipientOf[giver] = recipient
  })
  const assignment = new Map<MemberId, MemberId>()
  members.forEach((giver, giverIndex) => {
    assignment.set(giver, members[recipientOf[giverIndex] as number] as MemberId)
  })
  const result: Assignment = assignment
  return { ok: true, assignment: result }
}

/**
 * Members who cannot all be matched: starting from each giver left without a
 * recipient, follow every option to its current giver, and so on. Each group
 * found has fewer distinct options than members (a Hall violation). Listed in
 * the original member order. Contains no pairing.
 */
function findStuckMembers(
  members: readonly MemberId[],
  options: readonly number[][],
  giverOf: readonly number[],
  unmatched: readonly number[],
): MemberId[] {
  const stuck = new Set<number>()
  const queue = [...unmatched]
  for (const start of unmatched) stuck.add(start)
  while (queue.length > 0) {
    const giver = queue.shift() as number
    for (const recipient of options[giver] ?? []) {
      const owner = giverOf[recipient] ?? -1
      if (owner !== -1 && !stuck.has(owner)) {
        stuck.add(owner)
        queue.push(owner)
      }
    }
  }
  return members.filter((_, index) => stuck.has(index))
}

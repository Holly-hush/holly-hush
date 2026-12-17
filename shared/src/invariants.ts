import type { InvariantInput, InvariantReport } from './solver.ts'
import { buildBlockedSet, pairKey } from './validate.ts'

/**
 * Checks a draw without revealing it. Returns pass or fail flags and counts
 * only, never a pair. Safe to show on screen.
 *
 * - everyoneGivesOnce: every member is a giver exactly once, and nobody else is.
 * - everyoneReceivesOnce: every member is a recipient exactly once, and nobody else is.
 * - noSelfPair: nobody draws themselves.
 * - noBlockedPair: no pair is blocked, in either direction.
 */
export function checkInvariants(input: InvariantInput): InvariantReport {
  const { members, blocked, assignment } = input
  const memberSet = new Set(members)
  const hasUniqueMembers = memberSet.size === members.length
  const blockedSet = buildBlockedSet(blocked)

  const giversAreMembers = [...assignment.keys()].every((giver) => memberSet.has(giver))
  const everyoneGivesOnce =
    hasUniqueMembers &&
    giversAreMembers &&
    assignment.size === members.length &&
    members.every((member) => assignment.has(member))

  const recipients = [...assignment.values()]
  const recipientSet = new Set(recipients)
  const everyoneReceivesOnce =
    hasUniqueMembers &&
    recipientSet.size === recipients.length &&
    recipients.length === members.length &&
    recipients.every((recipient) => memberSet.has(recipient))

  let noSelfPair = true
  let noBlockedPair = true
  for (const [giver, recipient] of assignment) {
    if (giver === recipient) noSelfPair = false
    if (blockedSet.has(pairKey(giver, recipient))) noBlockedPair = false
  }

  return {
    ok: everyoneGivesOnce && everyoneReceivesOnce && noSelfPair && noBlockedPair,
    everyoneGivesOnce,
    everyoneReceivesOnce,
    noSelfPair,
    noBlockedPair,
    memberCount: members.length,
    assignmentCount: assignment.size,
  }
}

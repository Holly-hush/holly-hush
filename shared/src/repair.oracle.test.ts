import { describe, expect, it } from 'vitest'
import { checkInvariants, createSeededRandomInt, draw, repair, type Assignment, type BlockedPair } from './index.ts'
import { everyBlockSet, listValidDraws, minRepairChanges } from './testing/oracle.ts'

/**
 * Checks every claim about repair against brute force. The oracle tries every
 * valid draw of the survivors and keeps the one that changes the fewest
 * recipients, so "changes as few people as possible" is tested, not assumed.
 */
function checkRepair(
  members: readonly string[],
  blocked: readonly BlockedPair[],
  assignment: Assignment,
  leaver: string,
  seed: number,
): void {
  const survivors = members.filter((m) => m !== leaver)
  const result = repair({ assignment, members, blocked, leaver, randomInt: createSeededRandomInt(seed) })

  if (survivors.length < 3) {
    expect(result).toEqual({ ok: false, reason: 'TOO_FEW_MEMBERS' })
    return
  }
  const best = minRepairChanges(members, blocked, assignment, leaver)
  if (best === null) {
    expect(result).toEqual({ ok: false, reason: 'CANNOT_REPAIR' })
    return
  }
  expect(result.ok).toBe(true)
  if (!result.ok) return

  // Valid for the survivors, and nobody refers to the leaver.
  expect(checkInvariants({ members: survivors, blocked, assignment: result.assignment }).ok).toBe(true)
  // The minimum, exactly.
  expect(result.changed).toBe(best)
  expect(result.preserved).toBe(survivors.length - best)
  // The affected list is exactly who changed, and everyone else kept their recipient.
  const differing = survivors.filter((s) => result.assignment.get(s) !== assignment.get(s))
  expect([...result.affectedMemberIds].sort()).toEqual([...differing].sort())
  expect(differing).toHaveLength(best)
}

describe('repair against the brute-force oracle: every block set, every valid draw, every leaver', () => {
  for (const count of [3, 4, 5]) {
    it(`${count} members`, () => {
      let cases = 0
      let repaired = 0
      let impossible = 0
      for (const { members, blocked } of everyBlockSet(count)) {
        for (const recipients of listValidDraws(members, blocked)) {
          const assignment: Assignment = new Map(members.map((m, i) => [m, recipients[i] as string]))
          for (const leaver of members) {
            checkRepair(members, blocked, assignment, leaver, cases)
            cases++
            if (members.length - 1 >= 3) {
              if (minRepairChanges(members, blocked, assignment, leaver) === null) impossible++
              else repaired++
            }
          }
        }
      }
      expect(cases).toBeGreaterThan(0)
      if (count >= 4) {
        // Both outcomes are exercised, or the test would prove little.
        expect(repaired).toBeGreaterThan(0)
        expect(impossible).toBeGreaterThan(0)
      }
    })
  }
})

/** Repeatable sampling for sizes where trying everything is too slow. */
function sampled(count: number, cases: number, seed: number): void {
  const random = createSeededRandomInt(seed)
  const members = Array.from({ length: count }, (_, i) => `m${i}`)
  let checked = 0
  let attempts = 0
  while (checked < cases && attempts < cases * 20) {
    attempts++
    const blocked: BlockedPair[] = []
    for (let i = 0; i < count; i++) {
      for (let j = i + 1; j < count; j++) {
        if (random(100) < 20) blocked.push([members[i] as string, members[j] as string])
      }
    }
    const first = draw({ members, blocked, randomInt: createSeededRandomInt(random(1_000_000)) })
    if (!first.ok) continue
    const leaver = members[random(count)] as string
    checkRepair(members, blocked, first.assignment, leaver, random(1_000_000))
    checked++
  }
  expect(checked).toBe(cases)
}

describe('repair against the brute-force oracle: sampled larger groups', () => {
  it('6 members, 1500 random cases', () => sampled(6, 1500, 11))
  it('7 members, 600 random cases (the contract\'s upper test size)', () => sampled(7, 600, 12))
})

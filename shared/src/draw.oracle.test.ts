import { describe, expect, it } from 'vitest'
import { createSeededRandomInt, draw, type BlockedPair } from './index.ts'
import { drawExists, listValidDraws } from './testing/oracle.ts'

/**
 * Exhaustive check against the brute-force oracle: for small groups, try EVERY
 * possible set of blocks (each pair of members is either blocked or not) and
 * compare the solver with the oracle. This is stronger than random testing for
 * these sizes, because nothing is left out.
 */
function everyBlockSet(count: number): { members: string[]; blocked: BlockedPair[] }[] {
  const members = Array.from({ length: count }, (_, i) => `m${i}`)
  const pairs: BlockedPair[] = []
  for (let i = 0; i < count; i++) {
    for (let j = i + 1; j < count; j++) {
      pairs.push([members[i] as string, members[j] as string])
    }
  }
  const sets: { members: string[]; blocked: BlockedPair[] }[] = []
  for (let mask = 0; mask < 2 ** pairs.length; mask++) {
    sets.push({ members, blocked: pairs.filter((_, bit) => (mask >> bit) & 1) })
  }
  return sets
}

describe('draw against the brute-force oracle, every block set', () => {
  for (const count of [3, 4, 5]) {
    it(`${count} members: every block set, solver result is exactly one of the valid draws`, () => {
      const cases = everyBlockSet(count)
      let solvable = 0
      let impossible = 0
      for (const { members, blocked } of cases) {
        const valid = listValidDraws(members, blocked)
        for (const seed of [1, 2, 3]) {
          const result = draw({ members, blocked, randomInt: createSeededRandomInt(seed) })
          expect(result.ok).toBe(valid.length > 0)
          if (result.ok) {
            const recipients = members.map((m) => result.assignment.get(m))
            expect(valid).toContainEqual(recipients)
          }
        }
        if (valid.length > 0) solvable++
        else impossible++
      }
      // Both outcomes must actually be exercised, or the test proves little.
      expect(solvable + impossible).toBe(2 ** ((count * (count - 1)) / 2))
      expect(solvable).toBeGreaterThan(0)
      expect(impossible).toBeGreaterThan(0)
    })
  }

  it('6 members: every one of the 32768 block sets agrees on whether a draw exists', () => {
    const cases = everyBlockSet(6)
    expect(cases).toHaveLength(32768)
    let solvable = 0
    for (const { members, blocked } of cases) {
      const result = draw({ members, blocked, randomInt: createSeededRandomInt(7) })
      const exists = drawExists(members, blocked)
      expect(result.ok).toBe(exists)
      if (exists) solvable++
    }
    expect(solvable).toBeGreaterThan(0)
    expect(solvable).toBeLessThan(cases.length)
  })

  it('the solver can produce every valid draw (4 members, no blocks)', () => {
    // 9 valid draws exist for 4 people with no blocks. A fair-enough shuffle reaches them all.
    const members = ['a', 'b', 'c', 'd']
    const valid = listValidDraws(members, [])
    expect(valid).toHaveLength(9)
    const reached = new Set<string>()
    for (let seed = 0; seed < 2000; seed++) {
      const result = draw({ members, blocked: [], randomInt: createSeededRandomInt(seed) })
      if (result.ok) reached.add(JSON.stringify(members.map((m) => result.assignment.get(m))))
    }
    expect(reached.size).toBe(9)
  })
})

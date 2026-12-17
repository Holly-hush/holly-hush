import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
  checkInvariants,
  createSeededRandomInt,
  draw,
  type BlockedPair,
  type DrawResult,
} from './index.ts'

const ids = (count: number): string[] => Array.from({ length: count }, (_, i) => `m${i}`)

/** Independent validity check, written without using checkInvariants. */
function isValidDraw(
  members: readonly string[],
  blocked: readonly BlockedPair[],
  result: DrawResult,
): boolean {
  if (!result.ok) return false
  const { assignment } = result
  if (assignment.size !== members.length) return false
  const recipients = new Set<string>()
  for (const giver of members) {
    const recipient = assignment.get(giver)
    if (recipient === undefined) return false
    if (recipient === giver) return false
    if (!members.includes(recipient)) return false
    if (recipients.has(recipient)) return false
    recipients.add(recipient)
    for (const [x, y] of blocked) {
      if ((x === giver && y === recipient) || (y === giver && x === recipient)) return false
    }
  }
  return recipients.size === members.length
}

/** Brute force: does any valid draw exist? Only for small groups. */
function drawExists(members: readonly string[], blocked: readonly BlockedPair[]): boolean {
  const n = members.length
  const isBlocked = (a: string, b: string) =>
    blocked.some(([x, y]) => (x === a && y === b) || (x === b && y === a))
  const used = new Array<boolean>(n).fill(false)
  const place = (giver: number): boolean => {
    if (giver === n) return true
    for (let recipient = 0; recipient < n; recipient++) {
      if (used[recipient] || recipient === giver) continue
      if (isBlocked(members[giver] as string, members[recipient] as string)) continue
      used[recipient] = true
      if (place(giver + 1)) return true
      used[recipient] = false
    }
    return false
  }
  return place(0)
}

describe('draw: examples', () => {
  it('draws a valid result for three members with no blocks', () => {
    const members = ids(3)
    const result = draw({ members, blocked: [], randomInt: createSeededRandomInt(1) })
    expect(isValidDraw(members, [], result)).toBe(true)
  })

  it('draws a valid result for twenty members', () => {
    const members = ids(20)
    const result = draw({ members, blocked: [], randomInt: createSeededRandomInt(2) })
    expect(isValidDraw(members, [], result)).toBe(true)
  })

  it('works with the default cryptographic RNG', () => {
    const members = ids(8)
    const result = draw({ members, blocked: [['m0', 'm1']] })
    expect(isValidDraw(members, [['m0', 'm1']], result)).toBe(true)
  })

  it('forbids a block in both directions', () => {
    const members = ids(5)
    const blocked: BlockedPair[] = [['m0', 'm1']]
    for (let seed = 0; seed < 200; seed++) {
      const result = draw({ members, blocked, randomInt: createSeededRandomInt(seed) })
      expect(isValidDraw(members, blocked, result)).toBe(true)
      if (result.ok) {
        expect(result.assignment.get('m0')).not.toBe('m1')
        expect(result.assignment.get('m1')).not.toBe('m0')
      }
    }
  })

  it('finds the only draw when blocks force a unique answer', () => {
    // Only a-b and c-d are allowed, so the only draw is a<->b and c<->d.
    const members = ['a', 'b', 'c', 'd']
    const blocked: BlockedPair[] = [
      ['a', 'c'],
      ['a', 'd'],
      ['b', 'c'],
      ['b', 'd'],
    ]
    for (let seed = 0; seed < 20; seed++) {
      const result = draw({ members, blocked, randomInt: createSeededRandomInt(seed) })
      expect(result.ok).toBe(true)
      if (result.ok) {
        expect([...result.assignment.entries()]).toEqual([
          ['a', 'b'],
          ['b', 'a'],
          ['c', 'd'],
          ['d', 'c'],
        ])
      }
    }
  })

  it('allows a two-person swap when nothing forbids it', () => {
    // With three members and no blocks, only 3-cycles exist, so no swaps. With four, swaps may occur.
    const members = ids(4)
    let sawSwap = false
    for (let seed = 0; seed < 300 && !sawSwap; seed++) {
      const result = draw({ members, blocked: [], randomInt: createSeededRandomInt(seed) })
      if (result.ok) {
        sawSwap = members.some(
          (m) => result.assignment.get(result.assignment.get(m) as string) === m,
        )
      }
    }
    expect(sawSwap).toBe(true)
  })

  it('repeats for the same seed and varies across seeds', () => {
    const members = ids(10)
    const run = (seed: number) => {
      const result = draw({ members, blocked: [], randomInt: createSeededRandomInt(seed) })
      return result.ok ? JSON.stringify([...result.assignment.entries()]) : 'failed'
    }
    expect(run(42)).toBe(run(42))
    const distinct = new Set(Array.from({ length: 20 }, (_, seed) => run(seed)))
    expect(distinct.size).toBeGreaterThan(1)
  })

  it('does not change its input', () => {
    const members = Object.freeze(ids(6))
    const blocked = Object.freeze([Object.freeze(['m0', 'm1'] as const)])
    const result = draw({ members, blocked, randomInt: createSeededRandomInt(3) })
    expect(result.ok).toBe(true)
    expect(members).toEqual(ids(6))
    expect(blocked).toEqual([['m0', 'm1']])
  })

  it('treats a block that names the same member twice as having no effect', () => {
    const members = ids(4)
    const result = draw({ members, blocked: [['m0', 'm0']], randomInt: createSeededRandomInt(9) })
    expect(isValidDraw(members, [], result)).toBe(true)
  })
})

describe('draw: invalid input', () => {
  const cases: [string, string[], BlockedPair[]][] = [
    ['two members', ids(2), []],
    ['no members', [], []],
    ['twenty-one members', ids(21), []],
    ['duplicate ids', ['a', 'b', 'a'], []],
    ['empty id', ['a', 'b', ''], []],
    ['unknown id in a block', ids(4), [['m0', 'zzz']]],
  ]
  for (const [name, members, blocked] of cases) {
    it(`rejects ${name} without throwing`, () => {
      const result = draw({ members, blocked, randomInt: createSeededRandomInt(1) })
      expect(result).toEqual({ ok: false, reason: 'INVALID_INPUT', blockedMemberIds: [] })
    })
  }
})

describe('draw: no valid draw', () => {
  it('fails cleanly when one member is blocked from everyone', () => {
    const members = ids(3)
    const result = draw({
      members,
      blocked: [
        ['m0', 'm1'],
        ['m0', 'm2'],
      ],
      randomInt: createSeededRandomInt(1),
    })
    expect(result).toEqual({ ok: false, reason: 'NO_VALID_DRAW', blockedMemberIds: ['m0'] })
  })

  it('reports every member in a stuck group, not just one with no options', () => {
    // a, b and d can each only draw c, so those three cannot all be matched.
    const members = ['a', 'b', 'c', 'd']
    const blocked: BlockedPair[] = [
      ['a', 'b'],
      ['a', 'd'],
      ['b', 'd'],
    ]
    for (let seed = 0; seed < 30; seed++) {
      const result = draw({ members, blocked, randomInt: createSeededRandomInt(seed) })
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.reason).toBe('NO_VALID_DRAW')
        expect(result.blockedMemberIds).toEqual(['a', 'b', 'd'])
      }
    }
  })

  it('returns quickly for a twenty-member group that cannot be drawn', () => {
    const members = ids(20)
    const blocked: BlockedPair[] = members.slice(1).map((m) => ['m0', m])
    const started = Date.now()
    const result = draw({ members, blocked, randomInt: createSeededRandomInt(1) })
    expect(Date.now() - started).toBeLessThan(1000)
    expect(result).toEqual({ ok: false, reason: 'NO_VALID_DRAW', blockedMemberIds: ['m0'] })
  })

  it('never puts a pairing in a failure result', () => {
    const result = draw({
      members: ids(3),
      blocked: [
        ['m0', 'm1'],
        ['m0', 'm2'],
      ],
      randomInt: createSeededRandomInt(1),
    })
    expect(Object.keys(result).sort()).toEqual(['blockedMemberIds', 'ok', 'reason'])
  })
})

/** Random group sizes and random blocks, including blocks that make a draw impossible. */
const scenario = (maxMembers: number) =>
  fc.integer({ min: 3, max: maxMembers }).chain((count) =>
    fc.record({
      count: fc.constant(count),
      pairs: fc.array(
        fc
          .tuple(fc.integer({ min: 0, max: count - 1 }), fc.integer({ min: 0, max: count - 1 }))
          .filter(([a, b]) => a !== b),
        { maxLength: 50 },
      ),
      seed: fc.integer({ min: 0, max: 2 ** 31 }),
    }),
  )

const blockedFrom = (pairs: [number, number][]): BlockedPair[] =>
  pairs.map(([a, b]) => [`m${a}`, `m${b}`])

describe('draw: properties', () => {
  it('every successful draw is valid and passes checkInvariants (up to 20 members)', () => {
    fc.assert(
      fc.property(scenario(20), ({ count, pairs, seed }) => {
        const members = ids(count)
        const blocked = blockedFrom(pairs)
        const result = draw({ members, blocked, randomInt: createSeededRandomInt(seed) })
        if (result.ok) {
          expect(isValidDraw(members, blocked, result)).toBe(true)
          expect(checkInvariants({ members, blocked, assignment: result.assignment }).ok).toBe(true)
        } else {
          expect(result.reason).toBe('NO_VALID_DRAW')
          expect(result.blockedMemberIds.length).toBeGreaterThan(0)
        }
      }),
      { numRuns: 500 },
    )
  })

  it('says "no valid draw" exactly when brute force finds none (up to 7 members)', () => {
    fc.assert(
      fc.property(scenario(7), ({ count, pairs, seed }) => {
        const members = ids(count)
        const blocked = blockedFrom(pairs)
        const result = draw({ members, blocked, randomInt: createSeededRandomInt(seed) })
        expect(result.ok).toBe(drawExists(members, blocked))
      }),
      { numRuns: 1000 },
    )
  })

  it('is repeatable for the same seed', () => {
    fc.assert(
      fc.property(scenario(12), ({ count, pairs, seed }) => {
        const members = ids(count)
        const blocked = blockedFrom(pairs)
        const first = draw({ members, blocked, randomInt: createSeededRandomInt(seed) })
        const second = draw({ members, blocked, randomInt: createSeededRandomInt(seed) })
        expect(second).toEqual(first)
      }),
      { numRuns: 200 },
    )
  })

  it('the stuck members it reports really cannot all be matched', () => {
    fc.assert(
      fc.property(scenario(8), ({ count, pairs, seed }) => {
        const members = ids(count)
        const blocked = blockedFrom(pairs)
        const result = draw({ members, blocked, randomInt: createSeededRandomInt(seed) })
        if (result.ok) return
        const stuck = new Set(result.blockedMemberIds)
        const isBlocked = (a: string, b: string) =>
          blocked.some(([x, y]) => (x === a && y === b) || (x === b && y === a))
        // Options open to the stuck group: anyone other than themselves and not blocked.
        const options = new Set<string>()
        for (const giver of stuck) {
          for (const recipient of members) {
            if (recipient !== giver && !isBlocked(giver, recipient)) options.add(recipient)
          }
        }
        // Hall violation: fewer distinct options than stuck members.
        expect(options.size).toBeLessThan(stuck.size)
      }),
      { numRuns: 500 },
    )
  })
})

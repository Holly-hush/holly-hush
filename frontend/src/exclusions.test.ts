import * as fc from 'fast-check'
import { LIMITS, type Block } from '@holly-hush/shared'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApi } from './api/client.ts'
import { ApiError, apiMessage } from './api/errors.ts'
import type { AppConfig } from './config.ts'
import {
  addHousehold,
  addPair,
  checkPair,
  choices,
  describeProblem,
  exclusionsPath,
  fill,
  labelsFor,
  MAX_PAIRS,
  meter,
  nameOf,
  pairKey,
  pairsWithin,
  readExclusions,
  removePair,
  sameList,
  validateBlocks,
  type Person,
} from './exclusions.ts'

vi.mock('./auth/session.ts', () => ({ session: { token: async () => 'TOKEN', end: vi.fn() } }))

const people = (n: number): Person[] => Array.from({ length: n }, (_, i) => ({ memberId: `m_${i}`, displayName: `Person ${i}` }))
const ids = (n: number) => people(n).map((p) => p.memberId)
const block = (a: string, b: string): Block => ({ memberAId: a, memberBId: b })

describe('the limit comes from shared', () => {
  it('is the shared limit, 50', () => {
    expect(MAX_PAIRS).toBe(LIMITS.blockedPairs.max)
    expect(MAX_PAIRS).toBe(50)
  })
})

describe('pairKey', () => {
  it('is the same whichever way round, and differs for different pairs', () => {
    expect(pairKey('a', 'b')).toBe(pairKey('b', 'a'))
    expect(pairKey('a', 'b')).not.toBe(pairKey('a', 'c'))
  })
  it('does not confuse ids that contain separators', () => {
    expect(pairKey('a|b', 'c')).not.toBe(pairKey('a', 'b|c'))
    expect(pairKey('a,b', 'c')).not.toBe(pairKey('a', 'b,c'))
  })
})

describe('adding one pair', () => {
  const group = people(5)

  it('adds a good pair in the order given and leaves the old list alone', () => {
    const before: Block[] = [block('m_0', 'm_1')]
    const result = addPair(before, 'm_3', 'm_2', group)
    expect(result).toEqual({ ok: true, blocks: [block('m_0', 'm_1'), block('m_3', 'm_2')] })
    expect(before).toEqual([block('m_0', 'm_1')])
  })

  it('refuses a missing person, the same person twice, and someone who is not in the group', () => {
    expect(checkPair([], '', 'm_1', group)).toEqual({ kind: 'MISSING' })
    expect(checkPair([], 'm_1', '', group)).toEqual({ kind: 'MISSING' })
    expect(checkPair([], 'm_1', 'm_1', group)).toEqual({ kind: 'SAME_PERSON' })
    expect(checkPair([], 'm_1', 'm_99', group)).toEqual({ kind: 'UNKNOWN_MEMBER' })
    expect(checkPair([], 'm_99', 'm_1', group)).toEqual({ kind: 'UNKNOWN_MEMBER' })
  })

  it('refuses a duplicate in either order', () => {
    const list = [block('m_0', 'm_1')]
    expect(checkPair(list, 'm_0', 'm_1', group)).toEqual({ kind: 'DUPLICATE' })
    expect(checkPair(list, 'm_1', 'm_0', group)).toEqual({ kind: 'DUPLICATE' })
  })

  it('refuses a 51st pair and says how many it would make', () => {
    const many = people(12)
    const full = pairsWithin(ids(12)).slice(0, MAX_PAIRS).map(([a, b]) => block(a, b))
    expect(full).toHaveLength(50)
    const extra = pairsWithin(ids(12))[50] as [string, string]
    expect(checkPair(full, extra[0], extra[1], many)).toEqual({ kind: 'TOO_MANY', needed: 51, max: 50 })
  })

  it('allows the 50th pair', () => {
    const many = people(12)
    const all = pairsWithin(ids(12))
    const forty9 = all.slice(0, 49).map(([a, b]) => block(a, b))
    const fiftieth = all[49] as [string, string]
    const result = addPair(forty9, fiftieth[0], fiftieth[1], many)
    expect(result.ok && result.blocks.length).toBe(50)
  })
})

describe('removing a pair', () => {
  it('removes it whichever way round it was written, and ignores a pair that is not there', () => {
    const list = [block('m_0', 'm_1'), block('m_2', 'm_3')]
    expect(removePair(list, 'm_1', 'm_0')).toEqual([block('m_2', 'm_3')])
    expect(removePair(list, 'm_0', 'm_1')).toEqual([block('m_2', 'm_3')])
    expect(removePair(list, 'm_0', 'm_3')).toEqual(list)
    expect(list).toHaveLength(2)
  })
})

describe('validating a whole list', () => {
  const group = people(4)

  it('accepts a good list and an empty one', () => {
    expect(validateBlocks([], group)).toEqual([])
    expect(validateBlocks([block('m_0', 'm_1'), block('m_2', 'm_3')], group)).toEqual([])
  })

  it('reports each kind of problem once', () => {
    expect(validateBlocks([block('m_0', 'm_0'), block('m_1', 'm_1')], group)).toEqual([{ kind: 'SAME_PERSON' }])
    expect(validateBlocks([block('m_0', 'm_9')], group)).toEqual([{ kind: 'UNKNOWN_MEMBER' }])
    expect(validateBlocks([block('m_0', 'm_1'), block('m_1', 'm_0')], group)).toEqual([{ kind: 'DUPLICATE' }])
    expect(validateBlocks([block('m_0', 'm_0'), block('m_0', 'm_9'), block('m_1', 'm_2'), block('m_2', 'm_1')], group).map((p) => p.kind)).toEqual([
      'SAME_PERSON',
      'UNKNOWN_MEMBER',
      'DUPLICATE',
    ])
  })

  it('reports a list over the limit with the real count', () => {
    const big = people(12)
    const list = pairsWithin(ids(12)).slice(0, 52).map(([a, b]) => block(a, b))
    expect(validateBlocks(list, big)).toEqual([{ kind: 'TOO_MANY', needed: 52, max: 50 }])
  })
})

describe('households', () => {
  it('lists every pair once: n people make n(n-1)/2 pairs', () => {
    expect(pairsWithin([])).toEqual([])
    expect(pairsWithin(['a'])).toEqual([])
    expect(pairsWithin(['a', 'b', 'c'])).toHaveLength(3)
    expect(pairsWithin(ids(11))).toHaveLength(55)
    expect(pairsWithin(['a', 'a', 'b'])).toEqual([['a', 'b']])
  })

  it('blocks everyone in a household of 4 from each other: 6 pairs', () => {
    const result = addHousehold([], ids(4), people(8))
    expect(result.ok && result.blocks).toHaveLength(6)
    expect(result.ok && validateBlocks(result.blocks, people(8))).toEqual([])
  })

  it('keeps pairs already on the list and does not add them twice', () => {
    const existing = [block('m_1', 'm_0')]
    const result = addHousehold(existing, ids(3), people(5))
    expect(result.ok && result.blocks).toHaveLength(3)
    expect(result.ok && result.blocks[0]).toEqual(block('m_1', 'm_0'))
  })

  it('10 people are 45 pairs, which fits; 11 people are 55, which does not', () => {
    expect(addHousehold([], ids(10), people(12)).ok).toBe(true)
    const eleven = addHousehold([], ids(11), people(12))
    expect(eleven).toEqual({ ok: false, problem: { kind: 'TOO_MANY', needed: 55, max: 50 } })
  })

  it('counts the pairs already on the list towards the limit, and adds none when it is too many', () => {
    const existing = pairsWithin(ids(8)).map(([a, b]) => block(a, b)) // 28 pairs among the first 8
    const result = addHousehold(existing, ['m_8', 'm_9', 'm_10', 'm_11', 'm_12', 'm_13'], people(14)) // 15 more: 43
    expect(result.ok).toBe(true)
    const tooMuch = addHousehold(existing, ids(14).slice(6), people(14)) // 8 people = 28 pairs, 28 + 28 - overlap
    expect(tooMuch.ok).toBe(false)
    if (!tooMuch.ok && tooMuch.problem.kind === 'TOO_MANY') {
      const overlap = pairsWithin(ids(14).slice(6)).filter(([a, b]) => existing.some((e) => pairKey(e.memberAId, e.memberBId) === pairKey(a, b))).length
      expect(tooMuch.problem.needed).toBe(28 + 28 - overlap)
    }
  })

  it('needs two people, who are in the group', () => {
    expect(addHousehold([], ['m_0'], people(3))).toEqual({ ok: false, problem: { kind: 'MISSING' } })
    expect(addHousehold([], [], people(3))).toEqual({ ok: false, problem: { kind: 'MISSING' } })
    expect(addHousehold([], ['m_0', 'm_9'], people(3))).toEqual({ ok: false, problem: { kind: 'UNKNOWN_MEMBER' } })
  })

  it('property: a household either fits exactly or reports the exact count; it never drops a pair', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 14 }),
        fc.array(fc.tuple(fc.integer({ min: 0, max: 13 }), fc.integer({ min: 0, max: 13 })), { maxLength: 30 }),
        (size, rawPairs) => {
          const group = people(14)
          let list: Block[] = []
          for (const [i, j] of rawPairs) {
            const r = addPair(list, `m_${i}`, `m_${j}`, group)
            if (r.ok) list = r.blocks
          }
          const household = ids(14).slice(0, size)
          const result = addHousehold(list, household, group)
          const have = new Set(list.map((b) => pairKey(b.memberAId, b.memberBId)))
          const fresh = pairsWithin(household).filter(([a, b]) => !have.has(pairKey(a, b)))
          if (size < 2) {
            expect(result.ok).toBe(false)
          } else if (list.length + fresh.length <= MAX_PAIRS) {
            expect(result.ok).toBe(true)
            if (result.ok) {
              expect(result.blocks).toHaveLength(list.length + fresh.length)
              expect(validateBlocks(result.blocks, group)).toEqual([])
              for (const [a, b] of pairsWithin(household)) expect(result.blocks.some((x) => pairKey(x.memberAId, x.memberBId) === pairKey(a, b))).toBe(true)
            }
          } else {
            expect(result).toEqual({ ok: false, problem: { kind: 'TOO_MANY', needed: list.length + fresh.length, max: MAX_PAIRS } })
          }
        },
      ),
    )
  })
})

describe('properties of building a list pair by pair', () => {
  const action = fc.oneof(
    fc.tuple(fc.constant('add' as const), fc.integer({ min: -1, max: 14 }), fc.integer({ min: -1, max: 14 })),
    fc.tuple(fc.constant('remove' as const), fc.integer({ min: 0, max: 13 }), fc.integer({ min: 0, max: 13 })),
  )
  const idFor = (i: number) => (i < 0 ? '' : `m_${i}`) // -1 is "nothing chosen"; 14 is not in a group of 14

  it('whatever the host does, the list stays valid, within the limit and without duplicates', () => {
    fc.assert(
      fc.property(fc.array(action, { maxLength: 400 }), (actions) => {
        const group = people(14)
        let list: Block[] = []
        for (const [kind, i, j] of actions) {
          const before = structuredClone(list)
          if (kind === 'add') {
            const result = addPair(list, idFor(i), idFor(j), group)
            expect(list).toEqual(before) // the list passed in is never changed, whether the add worked or not
            if (result.ok) list = result.blocks
          } else {
            list = removePair(list, idFor(i), idFor(j))
          }
          expect(validateBlocks(list, group)).toEqual([])
          expect(list.length).toBeLessThanOrEqual(MAX_PAIRS)
        }
      }),
    )
  })

  it('an add that checkPair accepts always succeeds, and one it refuses never changes the list', () => {
    fc.assert(
      fc.property(fc.array(fc.tuple(fc.integer({ min: -1, max: 9 }), fc.integer({ min: -1, max: 9 })), { maxLength: 80 }), (picks) => {
        const group = people(9)
        let list: Block[] = []
        for (const [i, j] of picks) {
          const problem = checkPair(list, idFor(i), idFor(j), group)
          const result = addPair(list, idFor(i), idFor(j), group)
          expect(result.ok).toBe(problem === null)
          if (result.ok) list = result.blocks
        }
      }),
    )
  })

  it('adding then removing a pair, either way round, restores the list', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 8 }), fc.integer({ min: 0, max: 8 }), fc.boolean(), (i, j, flip) => {
        fc.pre(i !== j)
        const group = people(9)
        const added = addPair([], idFor(i), idFor(j), group)
        expect(added.ok).toBe(true)
        if (added.ok) expect(removePair(added.blocks, idFor(flip ? j : i), idFor(flip ? i : j))).toEqual([])
      }),
    )
  })
})

describe('comparing lists', () => {
  it('ignores the order of the list and of each pair', () => {
    expect(sameList([block('a', 'b'), block('c', 'd')], [block('d', 'c'), block('b', 'a')])).toBe(true)
    expect(sameList([block('a', 'b')], [block('a', 'c')])).toBe(false)
    expect(sameList([block('a', 'b')], [])).toBe(false)
    expect(sameList([], [])).toBe(true)
  })
  it('is not fooled by a repeated pair standing in for a different one', () => {
    expect(sameList([block('a', 'b'), block('a', 'b')], [block('a', 'b'), block('c', 'd')])).toBe(false)
  })
})

describe('names and choices', () => {
  it('shows names as they are, and tells two people with the same name apart', () => {
    const group: Person[] = [
      { memberId: 'x1', displayName: 'Riya' },
      { memberId: 'x2', displayName: 'Aman' },
      { memberId: 'x3', displayName: 'Riya' },
      { memberId: 'x4', displayName: '  ' },
    ]
    const labels = labelsFor(group)
    expect(labels.get('x2')).toBe('Aman')
    expect(labels.get('x1')).toBe('Riya (1)')
    expect(labels.get('x3')).toBe('Riya (2)')
    expect(labels.get('x4')).toBe('Someone')
    expect(new Set(labels.values()).size).toBe(4)
  })

  it('shows "Someone who left" for an id that is no longer a member', () => {
    expect(nameOf(labelsFor(people(2)), 'gone')).toBe('Someone who left')
  })

  it('offers everyone first; then disables the same person and anyone already blocked with the first', () => {
    const group = people(4)
    expect(choices(group, [], '').every((c) => !c.disabled)).toBe(true)
    const list = [block('m_0', 'm_1')]
    const out = choices(group, list, 'm_0')
    expect(out.find((c) => c.memberId === 'm_0')).toMatchObject({ disabled: true, note: 'same person' })
    expect(out.find((c) => c.memberId === 'm_1')).toMatchObject({ disabled: true, note: 'already blocked' })
    expect(out.find((c) => c.memberId === 'm_2')?.disabled).toBe(false)
    expect(choices(group, list, 'm_1').find((c) => c.memberId === 'm_0')).toMatchObject({ disabled: true, note: 'already blocked' })
  })

  it('has plain text for every problem, including the real counts', () => {
    expect(describeProblem({ kind: 'TOO_MANY', needed: 55, max: 50 })).toBe('That makes 55 pairs, and the limit is 50. Remove some pairs first.')
    for (const kind of ['MISSING', 'SAME_PERSON', 'UNKNOWN_MEMBER', 'DUPLICATE'] as const) expect(describeProblem({ kind }).length).toBeGreaterThan(5)
  })
})

describe('the counter', () => {
  it('fills from 0 to 1 and turns gold at 80% and red at the limit', () => {
    expect(fill(0)).toBe(0)
    expect(fill(25)).toBe(0.5)
    expect(fill(50)).toBe(1)
    expect(fill(80)).toBe(1)
    expect(fill(-3)).toBe(0)
    expect(meter(0)).toBe('calm')
    expect(meter(39)).toBe('calm')
    expect(meter(40)).toBe('near')
    expect(meter(49)).toBe('near')
    expect(meter(50)).toBe('full')
  })
})

describe('the answer to a save', () => {
  it('keeps only the public fields', () => {
    expect(readExclusions({ blocks: [{ memberAId: 'a', memberBId: 'b', sub: 'x' }], version: 5, extra: 1 })).toEqual({
      blocks: [{ memberAId: 'a', memberBId: 'b' }],
      version: 5,
    })
  })
  it('refuses a wrong shape', () => {
    for (const bad of [
      null,
      'x',
      {},
      { blocks: [], version: '5' },
      { blocks: [], version: 1.5 },
      { blocks: [], version: -1 },
      { blocks: 'a', version: 1 },
      { blocks: [null], version: 1 },
      { blocks: [{ memberAId: 'a' }], version: 1 },
      { blocks: [{ memberAId: 1, memberBId: 'b' }], version: 1 },
      { blocks: Array.from({ length: 51 }, () => ({ memberAId: 'a', memberBId: 'b' })), version: 1 },
    ]) {
      expect(readExclusions(bad)).toBeNull()
    }
  })
  it('builds and escapes the path', () => {
    expect(exclusionsPath('g_1')).toBe('/groups/g_1/exclusions')
    expect(exclusionsPath('a/b')).toBe('/groups/a%2Fb/exclusions')
  })
})

describe('exclusions API method', () => {
  const config: AppConfig = { apiUrl: 'https://api.example.test', region: 'ap-south-1', clientId: 'client-1' }
  const writes = vi.fn()
  const fakeStorage = () => ({ getItem: () => null, setItem: writes, removeItem: writes, clear: writes, key: () => null, length: 0 })

  beforeEach(() => {
    writes.mockClear()
    vi.stubGlobal('localStorage', fakeStorage())
    vi.stubGlobal('sessionStorage', fakeStorage())
    for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) vi.spyOn(console, level)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  const stubFetch = (status: number, body: unknown) => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }))
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
  }

  it('puts the whole list with the expected version, and returns the checked answer', async () => {
    const fetchMock = stubFetch(200, { blocks: [{ memberAId: 'm_1', memberBId: 'm_2' }], version: 5 })
    const out = await createApi(config).setExclusions('g_1', { expectedVersion: 4, blocks: [block('m_1', 'm_2')] })
    expect(out).toEqual({ blocks: [{ memberAId: 'm_1', memberBId: 'm_2' }], version: 5 })
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api.example.test/groups/g_1/exclusions')
    expect(init.method).toBe('PUT')
    expect(JSON.parse(init.body as string)).toEqual({ expectedVersion: 4, blocks: [{ memberAId: 'm_1', memberBId: 'm_2' }] })
  })

  it('turns an answer of the wrong shape into a plain failure', async () => {
    stubFetch(200, { version: 5 })
    await expect(createApi(config).setExclusions('g_1', { expectedVersion: 4, blocks: [] })).rejects.toMatchObject({ status: 0, code: 'UNKNOWN' })
  })

  it.each([
    [409, 'VERSION_CONFLICT'],
    [409, 'WRONG_STATE'],
    [422, 'VALIDATION_FAILED'],
    [403, 'NOT_HOST'],
  ])('passes the contract error %i %s through, with a plain message', async (status, code) => {
    stubFetch(status, { error: code, message: 'server text with m_1' })
    const err = await createApi(config).setExclusions('g_1', { expectedVersion: 4, blocks: [] }).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err).toMatchObject({ status, code })
    expect(apiMessage(err as ApiError)).not.toContain('m_1')
  })

  it('a save writes nothing to storage and logs nothing', async () => {
    stubFetch(200, { blocks: [], version: 6 })
    await createApi(config).setExclusions('g_1', { expectedVersion: 5, blocks: [] })
    expect(writes).not.toHaveBeenCalled()
    for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) expect(console[level]).not.toHaveBeenCalled()
  })
})

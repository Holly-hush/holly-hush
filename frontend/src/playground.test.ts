import * as fc from 'fast-check'
import { LIMITS, checkInvariants, createSeededRandomInt } from '@holly-hush/shared'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { validateBlocks } from './exclusions.ts'
import {
  FAKE_NAMES,
  PRESETS,
  addBlock,
  addPerson,
  checkRows,
  closePeek,
  describeNotice,
  drawNames,
  initialPlayground,
  peekAs,
  peekView,
  phaseHelp,
  pickFirst,
  pickSecond,
  removeBlock,
  removePerson,
  type Notice,
  type PlayState,
} from './playground.ts'

const rng = (seed: number) => createSeededRandomInt(seed)
const drawn = (seed = 1, preset: 'couples' | 'stuck' = 'couples'): PlayState => drawNames(initialPlayground(preset), rng(seed))
const toPairs = (s: PlayState) => s.blocks.map((b) => [b.memberAId, b.memberBId] as const)

describe('the made-up people', () => {
  it('has enough unique names for the largest group, and no real-looking surnames or emails', () => {
    expect(FAKE_NAMES.length).toBeGreaterThanOrEqual(LIMITS.members.max)
    expect(new Set(FAKE_NAMES).size).toBe(FAKE_NAMES.length)
    for (const name of FAKE_NAMES) expect(name).toMatch(/^[A-Z][a-z]+$/)
  })

  it('starts open, with a valid set-up, for each preset', () => {
    for (const preset of Object.keys(PRESETS) as (keyof typeof PRESETS)[]) {
      const s = initialPlayground(preset)
      expect(s).toMatchObject({ phase: 'OPEN', assignment: null, checks: null, peeking: null, notice: null })
      expect(s.people).toHaveLength(PRESETS[preset].people)
      expect(validateBlocks(s.blocks, s.people)).toEqual([])
      expect(new Set(s.people.map((p) => p.memberId)).size).toBe(s.people.length)
    }
  })
})

describe('setting up', () => {
  it('adds the next unused name up to the real limit, then says the group is full', () => {
    let s = initialPlayground('couples')
    s = addPerson(s)
    expect(s.people).toHaveLength(7)
    expect(s.people[6]?.displayName).toBe(FAKE_NAMES[6])
    while (s.people.length < LIMITS.members.max) s = addPerson(s)
    expect(s.people).toHaveLength(20)
    expect(new Set(s.people.map((p) => p.memberId)).size).toBe(20)
    expect(addPerson(s)).toMatchObject({ notice: { kind: 'full' } })
    expect(addPerson(s).people).toHaveLength(20)
  })

  it('removing a person before the draw also removes their blocks, and clears a picker that named them', () => {
    let s = initialPlayground('couples')
    s = pickFirst(s, 'p_0')
    const out = removePerson(s, 'p_0')
    expect(out.people.map((p) => p.memberId)).not.toContain('p_0')
    expect(out.blocks.every((b) => b.memberAId !== 'p_0' && b.memberBId !== 'p_0')).toBe(true)
    expect(out.blocks).toHaveLength(1)
    expect(out.first).toBe('')
    expect(validateBlocks(out.blocks, out.people)).toEqual([])
  })

  it('will not go below the real minimum group size', () => {
    let s = initialPlayground('couples')
    while (s.people.length > LIMITS.members.min) s = removePerson(s, s.people[0]!.memberId)
    expect(s.people).toHaveLength(3)
    const refused = removePerson(s, s.people[0]!.memberId)
    expect(refused.people).toHaveLength(3)
    expect(refused.notice).toEqual({ kind: 'too-few' })
  })

  it('blocks pairs with the same rules as the real editor, and shakes on a refusal', () => {
    let s = initialPlayground('couples')
    s = addBlock(pickSecond(pickFirst(s, 'p_4'), 'p_5'))
    expect(s.blocks).toHaveLength(3)
    expect(s).toMatchObject({ first: '', second: '', problem: null })
    const dup = addBlock(pickSecond(pickFirst(s, 'p_5'), 'p_4'))
    expect(dup.blocks).toHaveLength(3)
    expect(dup.problem).toEqual({ kind: 'DUPLICATE' })
    expect(dup.shake).toBe(1)
    expect(addBlock(s).problem).toEqual({ kind: 'MISSING' })
    expect(removeBlock(s, 'p_5', 'p_4').blocks).toHaveLength(2)
  })

  it('ignores set-up changes once names are drawn', () => {
    const s = drawn()
    expect(addPerson(s)).toBe(s)
    expect(pickFirst(s, 'p_1')).toBe(s)
    expect(addBlock(s)).toBe(s)
    expect(removeBlock(s, 'p_0', 'p_1')).toBe(s)
    expect(drawNames(s)).toBe(s)
  })
})

describe('drawing', () => {
  it('draws a valid draw, moves to DRAWN, and reports flags and counts only', () => {
    const s = drawn(7)
    expect(s.phase).toBe('DRAWN')
    expect(s.notice).toEqual({ kind: 'drawn' })
    expect(s.checks).toEqual({
      ok: true,
      everyoneGivesOnce: true,
      everyoneReceivesOnce: true,
      noSelfPair: true,
      noBlockedPair: true,
      memberCount: 6,
      assignmentCount: 6,
    })
    expect(checkRows(s.checks!).every((r) => r.ok)).toBe(true)
    expect(checkRows(s.checks!).map((r) => r.label)).toHaveLength(4)
  })

  it('property: every seed and every group size gives a draw that passes all four checks and respects the blocks', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100000 }), fc.integer({ min: 3, max: 20 }), (seed, size) => {
        let s = initialPlayground('couples')
        s = { ...s, people: s.people.slice(0, 0), blocks: [] }
        for (let i = 0; i < size; i++) s = addPerson(s)
        const out = drawNames(s, rng(seed))
        expect(out.phase).toBe('DRAWN')
        expect(out.checks?.ok).toBe(true)
        expect(out.assignment?.size).toBe(size)
      }),
    )
  })

  it('names the stuck person when no valid draw exists, and changes nothing else', () => {
    const start = initialPlayground('stuck')
    const s = drawNames(start, rng(3))
    expect(s.phase).toBe('OPEN')
    expect(s.assignment).toBeNull()
    expect(s.notice).toMatchObject({ kind: 'impossible' })
    expect(s.notice?.kind === 'impossible' && s.notice.stuck).toContain('p_0')
    expect(describeNotice(s.notice!, s.people)).toContain(FAKE_NAMES[0])
    expect(s.people).toEqual(start.people)
    expect(s.blocks).toEqual(start.blocks)
    // Removing one block makes it possible again.
    const fixed = drawNames(removeBlock(s, 'p_0', 'p_1'), rng(3))
    expect(fixed.phase).toBe('DRAWN')
  })

  it('will not draw with fewer than the minimum', () => {
    let s = initialPlayground('couples')
    s = { ...s, people: s.people.slice(0, 2), blocks: [] }
    expect(drawNames(s).notice).toEqual({ kind: 'too-few' })
  })

  it('uses the injected random source: the same seed gives the same draw, other seeds can differ', () => {
    const a = drawn(11)
    const b = drawn(11)
    expect([...a.assignment!]).toEqual([...b.assignment!])
    const seen = new Set<string>()
    for (let seed = 0; seed < 40; seed++) seen.add(JSON.stringify([...drawn(seed).assignment!]))
    expect(seen.size).toBeGreaterThan(1)
  })
})

describe('peeking and the lock', () => {
  it('cannot peek before the draw', () => {
    const s = initialPlayground('couples')
    expect(peekAs(s, 'p_0')).toBe(s)
  })

  it('shows one person their own match, never more, and the first peek locks the group', () => {
    const s = peekAs(drawn(5), 'p_2')
    expect(s.phase).toBe('LOCKED')
    const view = peekView(s)
    expect(view).not.toBeNull()
    expect(Object.keys(view!).sort()).toEqual(['name', 'receiver'])
    expect(view!.name).toBe(FAKE_NAMES[2])
    const receiverId = s.assignment!.get('p_2')!
    expect(view!.receiver).toBe(s.people.find((p) => p.memberId === receiverId)?.displayName)
    expect(view!.receiver).not.toBe(FAKE_NAMES[2])
  })

  it('closing the peek forgets it, but the group stays locked', () => {
    const closed = closePeek(peekAs(drawn(5), 'p_2'))
    expect(peekView(closed)).toBeNull()
    expect(closed.peeking).toBeNull()
    expect(closed.phase).toBe('LOCKED')
  })

  it('ignores a peek at someone who is not there', () => {
    const s = drawn(5)
    expect(peekAs(s, 'p_99')).toBe(s)
  })

  it('refuses removal once locked, and changes nothing', () => {
    const s = peekAs(drawn(5), 'p_2')
    const out = removePerson(s, 'p_0', rng(1))
    expect(out.notice).toEqual({ kind: 'locked' })
    expect(out.people).toEqual(s.people)
    expect([...out.assignment!]).toEqual([...s.assignment!])
    expect(describeNotice(out.notice!, out.people)).toContain('no longer be removed')
  })

  it('every made-up person sees a different person, and everyone is seen exactly once', () => {
    let s = drawn(9)
    const seen: string[] = []
    for (const p of s.people) {
      s = peekAs(s, p.memberId)
      const v = peekView(s)!
      expect(v.receiver).not.toBe(v.name)
      seen.push(v.receiver)
    }
    expect(new Set(seen).size).toBe(s.people.length)
  })
})

describe('dropping out after the draw', () => {
  it('repairs the draw with counts only: changed plus kept equals the people who remain', () => {
    const s = drawn(21)
    const out = removePerson(s, 'p_4', rng(2))
    expect(out.people).toHaveLength(5)
    expect(out.notice).toMatchObject({ kind: 'repaired', name: FAKE_NAMES[4] })
    if (out.notice?.kind === 'repaired') expect(out.notice.changed + out.notice.preserved).toBe(5)
    expect(out.checks?.ok).toBe(true)
    expect(out.checks).toMatchObject({ memberCount: 5, assignmentCount: 5 })
    expect(describeNotice(out.notice!, out.people)).toMatch(/Leo dropped out\. Repaired: \d+ changed, \d+ kept\./)
    expect(out.phase).toBe('DRAWN')
  })

  it('property: dropping people one at a time keeps a valid draw, or is refused with nothing changed, down to the minimum', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100000 }), fc.array(fc.nat({ max: 19 }), { minLength: 40, maxLength: 40 }), (seed, order) => {
        let s = initialPlayground('couples')
        while (s.people.length < 12) s = addPerson(s)
        s = drawNames(s, rng(seed))
        expect(s.phase).toBe('DRAWN')
        let step = 0
        for (;;) {
          // Try the people in a rotated order; stop when nobody can be removed any more.
          const start = order[step++ % order.length] ?? 0
          let removed = false
          for (let k = 0; k < s.people.length && !removed; k++) {
            const leaver = s.people[(start + k) % s.people.length]!
            const before = s
            const after = removePerson(s, leaver.memberId, rng(seed + step + k))
            if (after.notice?.kind === 'repaired') {
              removed = true
              s = after
              expect(s.people).toHaveLength(before.people.length - 1)
              expect(s.notice?.kind === 'repaired' && s.notice.changed + s.notice.preserved).toBe(s.people.length)
              expect(s.checks?.ok).toBe(true)
              expect(validateBlocks(s.blocks, s.people)).toEqual([])
              expect(checkInvariants({ members: s.people.map((p) => p.memberId), blocked: toPairs(s), assignment: s.assignment! }).ok).toBe(true)
            } else {
              // A refusal (too few, or no valid draw for the others) changes nothing but the message.
              expect(['too-few', 'cannot-repair']).toContain(after.notice?.kind)
              expect(after.people).toEqual(before.people)
              expect(after.blocks).toEqual(before.blocks)
              expect([...after.assignment!]).toEqual([...before.assignment!])
            }
          }
          if (!removed) break
        }
        expect(s.people.length).toBeGreaterThanOrEqual(LIMITS.members.min)
      }),
    )
  })

  it('removing someone who leaves the others with no valid draw is refused, and nothing changes', () => {
    // Two couples (p_0-p_1, p_2-p_3) and two more people; when p_0 leaves, p_2 and p_3 can only both give to p_1.
    let s = initialPlayground('couples')
    s = { ...s, people: s.people.slice(0, 4) }
    s = drawNames(s, rng(6))
    expect(s.phase).toBe('DRAWN')
    const out = removePerson(s, 'p_0', rng(6))
    expect(out.notice).toEqual({ kind: 'cannot-repair' })
    expect(out.people).toEqual(s.people)
    expect([...out.assignment!]).toEqual([...s.assignment!])
    expect(describeNotice(out.notice!, out.people)).toBe('The draw cannot be repaired without this person. Nothing was changed.')
  })
  it('at the minimum group size, removal after the draw is refused and changes nothing', () => {
    // Removing anyone from three people would leave two, which is too few for a draw.
    let s = initialPlayground('couples')
    s = { ...s, people: s.people.slice(0, 3), blocks: [] }
    s = drawNames(s, rng(4))
    const out = removePerson(s, 'p_0', rng(4))
    expect(out.notice).toEqual({ kind: 'too-few' })
    expect(out.people).toHaveLength(3)
    expect([...out.assignment!]).toEqual([...s.assignment!])
  })
})

describe('property: any sequence of actions', () => {
  const action = fc.oneof(
    fc.constant({ t: 'add' as const }),
    fc.constant({ t: 'draw' as const }),
    fc.nat({ max: 19 }).map((n) => ({ t: 'remove' as const, n })),
    fc.nat({ max: 19 }).map((n) => ({ t: 'peek' as const, n })),
    fc.constant({ t: 'close' as const }),
    fc.tuple(fc.nat({ max: 19 }), fc.nat({ max: 19 })).map(([a, b]) => ({ t: 'block' as const, a, b })),
  )

  it('keeps the rules: phases only move forward, the draw matches the people, locked means nobody is removed', () => {
    const order = { OPEN: 0, DRAWN: 1, LOCKED: 2 } as const
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 99999 }), fc.array(action, { maxLength: 60 }), (seed, actions) => {
        let s = initialPlayground('couples')
        let n = seed
        for (const a of actions) {
          const before = s
          const pick = (i: number) => s.people[i % s.people.length]!.memberId
          if (a.t === 'add') s = addPerson(s)
          else if (a.t === 'draw') s = drawNames(s, rng(n++))
          else if (a.t === 'remove') s = removePerson(s, pick(a.n), rng(n++))
          else if (a.t === 'peek') s = peekAs(s, pick(a.n))
          else if (a.t === 'close') s = closePeek(s)
          else s = addBlock(pickSecond(pickFirst(s, pick(a.a)), pick(a.b)))

          expect(order[s.phase]).toBeGreaterThanOrEqual(order[before.phase])
          expect(s.people.length).toBeGreaterThanOrEqual(LIMITS.members.min)
          expect(s.people.length).toBeLessThanOrEqual(LIMITS.members.max)
          expect(validateBlocks(s.blocks, s.people)).toEqual([])
          if (before.phase === 'LOCKED') expect(s.people).toEqual(before.people)
          if (s.phase !== 'OPEN') {
            expect(s.checks?.ok).toBe(true)
            expect([...s.assignment!.keys()].sort()).toEqual(s.people.map((p) => p.memberId).sort())
          } else {
            expect(s.assignment).toBeNull()
          }
          if (s.peeking !== null) expect(s.phase).toBe('LOCKED')
        }
      }),
      { numRuns: 150 },
    )
  })
})

describe('text', () => {
  it('has a line for each stage and a plain message for each notice', () => {
    for (const phase of ['OPEN', 'DRAWN', 'LOCKED'] as const) expect(phaseHelp(phase).length).toBeGreaterThan(10)
    const people = initialPlayground().people
    const notices: Notice[] = [
      { kind: 'drawn' },
      { kind: 'impossible', stuck: ['p_0'] },
      { kind: 'impossible', stuck: [] },
      { kind: 'too-few' },
      { kind: 'full' },
      { kind: 'cannot-repair' },
      { kind: 'locked' },
      { kind: 'repaired', name: 'Holly', changed: 1, preserved: 3 },
    ]
    for (const notice of notices) {
      expect(describeNotice(notice, people).length).toBeGreaterThan(10)
    }
    expect(describeNotice({ kind: 'repaired', name: 'Holly', changed: 1, preserved: 3 }, people)).toBe('Holly dropped out. Repaired: 1 changed, 3 kept.')
  })
})

describe('the playground stores and sends nothing', () => {
  const writes = vi.fn()
  const fakeStorage = () => ({ getItem: () => null, setItem: writes, removeItem: writes, clear: writes, key: () => null, length: 0 })
  const fetchMock = vi.fn()

  beforeEach(() => {
    writes.mockClear()
    fetchMock.mockClear()
    vi.stubGlobal('localStorage', fakeStorage())
    vi.stubGlobal('sessionStorage', fakeStorage())
    vi.stubGlobal('fetch', fetchMock)
    for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) vi.spyOn(console, level)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('a whole session writes nothing to storage, makes no request and logs nothing', () => {
    let s = initialPlayground('couples')
    s = addPerson(s)
    s = addBlock(pickSecond(pickFirst(s, 'p_4'), 'p_5'))
    s = drawNames(s, rng(1))
    s = removePerson(s, 'p_3', rng(2))
    s = peekAs(s, 'p_0')
    s = removePerson(s, 'p_1')
    peekView(s)
    expect(s.phase).toBe('LOCKED')
    expect(writes).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
    for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) expect(console[level]).not.toHaveBeenCalled()
  })
})

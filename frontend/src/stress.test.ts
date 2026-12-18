import * as fc from 'fast-check'
import { LIMITS, createSeededRandomInt } from '@holly-hush/shared'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PRESETS, addBlock, addPerson, drawNames, initialPlayground, peekAs, pickFirst, pickSecond, type PlayState } from './playground.ts'
import { canStress, describeStop, stressHelp, stressIt, summarize, type StressStop } from './stress.ts'

const rng = (seed: number) => createSeededRandomInt(seed)
const drawn = (seed = 1, preset: 'couples' | 'stuck' = 'couples'): PlayState => drawNames(initialPlayground(preset), rng(seed))

/** A group of exactly `size` made-up people with the draw done, built through the real actions. */
function drawnGroup(size: number, seed: number, withBlocks = true): PlayState {
  let s = initialPlayground('couples')
  const keep = new Set(s.people.slice(0, size).map((p) => p.memberId))
  s = {
    ...s,
    people: s.people.filter((p) => keep.has(p.memberId)),
    blocks: withBlocks ? s.blocks.filter((b) => keep.has(b.memberAId) && keep.has(b.memberBId)) : [],
  }
  while (s.people.length < size) s = addPerson(s)
  return drawNames(s, rng(seed))
}

describe('when stress-it is allowed', () => {
  it('is off before the draw, on after it, off once someone has peeked, and off at the smallest group', () => {
    const open = initialPlayground()
    expect(canStress(open)).toBe(false)
    expect(stressHelp(open)).toBe('Draw the names first.')

    const s = drawn()
    expect(canStress(s)).toBe(true)
    expect(stressHelp(s)).toBeNull()

    const locked = peekAs(s, 'p_0')
    expect(canStress(locked)).toBe(false)
    expect(stressHelp(locked)).toMatch(/peeked/)

    const small = stressIt(s, rng(2)).state
    expect(small.people).toHaveLength(LIMITS.members.min)
    expect(canStress(small)).toBe(false)
    expect(stressHelp(small)).toMatch(String(LIMITS.members.min))
  })

  it('does nothing before the draw and after a peek, and says why', () => {
    const open = initialPlayground()
    expect(stressIt(open, rng(1))).toEqual({ state: open, steps: [], stopped: 'not-drawn' })
    const locked = peekAs(drawn(), 'p_2')
    const out = stressIt(locked, rng(1))
    expect(out.stopped).toBe('locked')
    expect(out.steps).toEqual([])
    expect(out.state).toBe(locked)
  })
})

describe('a stress run', () => {
  it('removes people one by one down to the smallest group and checks the draw each time', () => {
    const s = drawnGroup(8, 3, false)
    const out = stressIt(s, rng(4))
    expect(out.stopped).toBe('minimum')
    expect(out.steps).toHaveLength(s.people.length - LIMITS.members.min)
    expect(out.state.people).toHaveLength(LIMITS.members.min)
    expect(out.steps.map((x) => x.remaining)).toEqual(out.steps.map((_, i) => s.people.length - 1 - i))
    expect(out.steps.every((x) => x.checksPass)).toBe(true)
    expect(out.state.checks?.ok).toBe(true)
    expect(out.state.phase).toBe('DRAWN')
  })

  it('reports counts that add up: changed plus kept is everyone who is left', () => {
    const out = stressIt(drawnGroup(12, 5), rng(6))
    for (const step of out.steps) {
      expect(step.changed).toBeGreaterThanOrEqual(1)
      expect(step.changed + step.preserved).toBe(step.remaining)
    }
  })

  it('removes each person at most once and never the same name twice', () => {
    const out = stressIt(drawnGroup(15, 7), rng(8))
    const names = out.steps.map((x) => x.name)
    expect(new Set(names).size).toBe(names.length)
    const left = new Set(out.state.people.map((p) => p.displayName))
    for (const name of names) expect(left.has(name)).toBe(false)
  })

  it('is repeatable with the same seed and different with another', () => {
    const s = drawnGroup(10, 9)
    expect(stressIt(s, rng(11)).steps).toEqual(stressIt(s, rng(11)).steps)
    const orders = new Set<string>()
    for (let seed = 1; seed <= 30; seed++) orders.add(stressIt(s, rng(seed)).steps.map((x) => x.name).join(','))
    expect(orders.size).toBeGreaterThan(1)
  })

  it('does not change the state it was given', () => {
    const s = drawnGroup(8, 12)
    const copy = { people: [...s.people], blocks: [...s.blocks], assignment: [...s.assignment!] }
    stressIt(s, rng(13))
    expect([...s.people]).toEqual(copy.people)
    expect([...s.blocks]).toEqual(copy.blocks)
    expect([...s.assignment!]).toEqual(copy.assignment)
  })

  it('keeps blocked pairs of people who are still in the group, and drops the rest', () => {
    const out = stressIt(drawn(14), rng(15))
    const ids = new Set(out.state.people.map((p) => p.memberId))
    for (const b of out.state.blocks) {
      expect(ids.has(b.memberAId)).toBe(true)
      expect(ids.has(b.memberBId)).toBe(true)
    }
    expect(out.state.blocks.length).toBeLessThanOrEqual(PRESETS.couples.blocks.length)
  })

  it('leaves the rows with names and counts only: no ids and no recipients', () => {
    const out = stressIt(drawn(16), rng(17))
    for (const step of out.steps) expect(Object.keys(step).sort()).toEqual(['changed', 'checksPass', 'name', 'preserved', 'remaining'])
    const text = JSON.stringify(out.steps)
    expect(text).not.toMatch(/p_\d|receiver|giver|assignment/i)
  })

  it('stops with the last good state when repair cannot remove the chosen person', () => {
    // Three people blocked so that only one draw works. Removing anyone is already at the minimum, so use four.
    let s = initialPlayground('couples')
    s = { ...s, people: s.people.slice(0, 4), blocks: [] }
    s = addBlock(pickSecond(pickFirst(s, 'p_0'), 'p_1'))
    s = addBlock(pickSecond(pickFirst(s, 'p_2'), 'p_3'))
    s = drawNames(s, rng(1))
    expect(s.phase).toBe('DRAWN')
    const out = stressIt(s, rng(2))
    // Either it reaches the minimum or it stops cleanly; it must never end in a broken draw.
    expect(['minimum', 'cannot-repair'] as StressStop[]).toContain(out.stopped)
    expect(out.state.checks?.ok).toBe(true)
    expect(out.state.people.length).toBeGreaterThanOrEqual(LIMITS.members.min)
  })

  it('summarises counts only', () => {
    expect(summarize([])).toEqual({ removed: 0, changed: 0, allPassed: true })
    expect(
      summarize([
        { name: 'A', changed: 2, preserved: 5, remaining: 7, checksPass: true },
        { name: 'B', changed: 1, preserved: 5, remaining: 6, checksPass: false },
      ]),
    ).toEqual({ removed: 2, changed: 3, allPassed: false })
  })

  it('has plain text for every way a run can end', () => {
    for (const stopped of ['minimum', 'cannot-repair', 'locked', 'not-drawn'] as StressStop[]) {
      expect(describeStop(stopped).length).toBeGreaterThan(10)
    }
  })
})

describe('property: a stress run on any drawn group', () => {
  const sizes = fc.integer({ min: LIMITS.members.min + 1, max: LIMITS.members.max })
  const seeds = fc.integer({ min: 0, max: 99999 })

  it('with the example blocks, always ends with a valid draw: at the minimum or stopped cleanly before it', () => {
    fc.assert(
      fc.property(sizes, seeds, (size, seed) => {
        const s = drawnGroup(size, seed)
        if (s.phase !== 'DRAWN') return
        const out = stressIt(s, rng(seed + 1))
        expect(out.state.people.length).toBeGreaterThanOrEqual(LIMITS.members.min)
        expect(out.steps).toHaveLength(s.people.length - out.state.people.length)
        expect(out.steps.every((x) => x.checksPass)).toBe(true)
        expect(out.state.checks?.ok).toBe(true)
        expect([...out.state.assignment!.keys()].sort()).toEqual(out.state.people.map((p) => p.memberId).sort())
        expect(out.state.phase).toBe('DRAWN')
        expect(['minimum', 'cannot-repair']).toContain(out.stopped)
        if (out.stopped === 'minimum') expect(out.state.people).toHaveLength(LIMITS.members.min)
      }),
      { numRuns: 150 },
    )
  })

  it('with no blocks, always reaches the smallest group', () => {
    fc.assert(
      fc.property(sizes, seeds, (size, seed) => {
        const s = drawnGroup(size, seed, false)
        expect(s.people).toHaveLength(size)
        const out = stressIt(s, rng(seed + 1))
        expect(out.stopped).toBe('minimum')
        expect(out.state.people).toHaveLength(LIMITS.members.min)
        expect(out.steps).toHaveLength(size - LIMITS.members.min)
        expect(out.steps.every((x) => x.checksPass)).toBe(true)
      }),
      { numRuns: 100 },
    )
  })
})

describe('stress-it stores and sends nothing', () => {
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

  it('a run writes nothing to storage, makes no request and logs nothing', () => {
    const out = stressIt(drawnGroup(10, 3), rng(4))
    summarize(out.steps)
    describeStop(out.stopped)
    expect(writes).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
    for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) expect(console[level]).not.toHaveBeenCalled()
  })
})

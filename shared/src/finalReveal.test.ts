import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { LIMITS, addDays, everyoneReady, groupIsActive, indiaDate, pairsAreOpen, readyCount, revealWindow } from './index.ts'

const at = (iso: string) => new Date(iso)

describe('India date', () => {
  it('moves to the next day at 18:30 UTC, which is midnight in India', () => {
    expect(indiaDate(at('2026-12-24T18:29:59Z'))).toBe('2026-12-24')
    expect(indiaDate(at('2026-12-24T18:30:00Z'))).toBe('2026-12-25')
  })

  it('does not depend on the machine time zone: it only reads the instant', () => {
    expect(indiaDate(at('2026-12-25T00:00:00+05:30'))).toBe('2026-12-25')
    expect(indiaDate(at('2026-12-24T23:59:59+05:30'))).toBe('2026-12-24')
  })
})

describe('adding days to a date', () => {
  it('crosses month, year and leap day', () => {
    expect(addDays('2026-12-25', 3)).toBe('2026-12-28')
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(addDays('2028-02-27', 3)).toBe('2028-03-01')
  })

  it('rejects text that is not a date', () => {
    expect(() => addDays('soon', 1)).toThrow()
  })

  it('property: a later day always sorts later as text', () => {
    fc.assert(
      fc.property(fc.date({ min: new Date('2024-01-01'), max: new Date('2035-01-01'), noInvalidDate: true }), fc.integer({ min: 0, max: 400 }), (d, n) => {
        const base = d.toISOString().slice(0, 10)
        expect(addDays(base, n + 1) > addDays(base, n)).toBe(true)
      }),
    )
  })
})

describe('the reveal window', () => {
  const exchange = '2026-12-25'

  it('waits the agreed number of days, and no longer', () => {
    expect(LIMITS.finalRevealWaitDays).toBe(3)
    expect(revealWindow(exchange, at('2026-12-24T12:00:00Z'))).toMatchObject({ dayReached: false, autoOpen: false, autoOpensOn: '2026-12-28' })
    expect(revealWindow(exchange, at('2026-12-25T00:00:00+05:30'))).toMatchObject({ dayReached: true, autoOpen: false })
    expect(revealWindow(exchange, at('2026-12-27T23:59:59+05:30'))).toMatchObject({ dayReached: true, autoOpen: false })
    expect(revealWindow(exchange, at('2026-12-28T00:00:00+05:30'))).toMatchObject({ dayReached: true, autoOpen: true })
  })

  it('property: the day is reached before the pairs open on their own, never the other way round', () => {
    fc.assert(
      fc.property(fc.date({ min: new Date('2026-01-01'), max: new Date('2030-01-01'), noInvalidDate: true }), fc.date({ min: new Date('2026-01-01'), max: new Date('2030-01-01'), noInvalidDate: true }), (now, ex) => {
        const w = revealWindow(ex.toISOString().slice(0, 10), now)
        if (w.autoOpen) expect(w.dayReached).toBe(true)
      }),
    )
  })
})

describe('everyone ready', () => {
  it('needs at least one person and all of them', () => {
    expect(everyoneReady([])).toBe(false)
    expect(everyoneReady([true, true, true])).toBe(true)
    expect(everyoneReady([true, false, true])).toBe(false)
    expect(readyCount([true, false, true])).toBe(2)
  })
})

describe('are the pairs open', () => {
  const before = at('2026-12-26T10:00:00Z')
  const after = at('2026-12-28T10:00:00Z')
  const base = { exchangeDate: '2026-12-25' }

  it('opens when everyone has ticked, even the day after the exchange', () => {
    expect(pairsAreOpen({ ...base, state: 'LOCKED', ready: [true, true, true], now: before })).toBe(true)
  })

  it('stays closed while even one person has not ticked and the wait is not over', () => {
    expect(pairsAreOpen({ ...base, state: 'LOCKED', ready: [true, true, false], now: before })).toBe(false)
  })

  it('opens anyway once the wait is over, ticked or not', () => {
    expect(pairsAreOpen({ ...base, state: 'LOCKED', ready: [false, false, false], now: after })).toBe(true)
    expect(pairsAreOpen({ ...base, state: 'DRAWN', ready: [false, false, false], now: after })).toBe(true)
  })

  it('never opens before a draw exists', () => {
    expect(pairsAreOpen({ ...base, state: 'OPEN', ready: [true, true, true], now: after })).toBe(false)
  })

  it('property: ticking more people never closes the board, and a later date never closes it', () => {
    fc.assert(
      fc.property(fc.array(fc.boolean(), { minLength: 3, maxLength: 20 }), fc.integer({ min: 0, max: 6 }), fc.integer({ min: 0, max: 3 }), (ready, day, extra) => {
        const now = new Date(Date.UTC(2026, 11, 24 + day, 12))
        const later = new Date(Date.UTC(2026, 11, 24 + day + extra, 12))
        const more = ready.map(() => true)
        const open = pairsAreOpen({ ...base, state: 'LOCKED', ready, now })
        if (open) {
          expect(pairsAreOpen({ ...base, state: 'LOCKED', ready: more, now })).toBe(true)
          expect(pairsAreOpen({ ...base, state: 'LOCKED', ready, now: later })).toBe(true)
        }
      }),
    )
  })
})

describe('groupIsActive', () => {
  const now = new Date('2026-12-26T06:00:00Z')
  it('is active before the wait is over', () => {
    expect(groupIsActive({ state: 'OPEN', ready: [false], exchangeDate: '2026-12-25', now })).toBe(true)
    expect(groupIsActive({ state: 'LOCKED', ready: [true, false], exchangeDate: '2026-12-25', now })).toBe(true)
  })
  it('stops once everyone has ticked, or the wait is over', () => {
    expect(groupIsActive({ state: 'LOCKED', ready: [true, true], exchangeDate: '2026-12-25', now })).toBe(false)
    expect(groupIsActive({ state: 'OPEN', ready: [false], exchangeDate: '2026-12-20', now })).toBe(false)
  })
})

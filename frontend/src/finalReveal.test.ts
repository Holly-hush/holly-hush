import { describe, expect, it } from 'vitest'
import { dayView, notYetLine, readPairs, readSetReady, readyLine, waitLine } from './finalReveal.ts'

const reveal = { opensOn: '2026-12-25', autoOpensOn: '2026-12-28', dayReached: true, readyCount: 2, pairsOpen: false }
const base = { state: 'LOCKED' as const, memberCount: 4, me: { memberId: 'm1', role: 'MEMBER' as const, hasWishlist: false, matchUpdated: false, ready: false }, reveal }

describe('final reveal readers', () => {
  it('keeps only the public tick fields', () => {
    const ok = { ready: true, readyCount: 2, memberCount: 3, pairsOpen: false, version: 5 }
    expect(readSetReady({ ...ok, extra: 'x' })).toEqual(ok)
    expect(readSetReady({ ...ok, readyCount: 9 })).toBeNull()
    expect(readSetReady(null)).toBeNull()
  })

  it('accepts a board of first names and drops other fields', () => {
    expect(readPairs({ pairs: [{ giverName: 'Asha', receiverName: 'Ben', memberId: 'm1' }] })).toEqual({ pairs: [{ giverName: 'Asha', receiverName: 'Ben' }] })
  })

  it('rejects an empty, malformed or oversized board', () => {
    expect(readPairs({ pairs: [] })).toBeNull()
    expect(readPairs({ pairs: [{ giverName: 'Asha' }] })).toBeNull()
    expect(readPairs({ pairs: [{ giverName: 'A'.repeat(500), receiverName: 'B' }] })).toBeNull()
    expect(readPairs('x')).toBeNull()
  })
})

describe('the reveal-day card', () => {
  it('is "not yet" before the exchange day', () => {
    expect(dayView({ ...base, reveal: { ...reveal, dayReached: false } })).toEqual({ kind: 'not-yet', opensOn: '2026-12-25' })
  })
  it('lets you tick from the day, with the counts', () => {
    expect(dayView(base)).toEqual({ kind: 'tick', ready: false, readyCount: 2, memberCount: 4, autoOpensOn: '2026-12-28' })
  })
  it('is open once the pairs are open', () => {
    expect(dayView({ ...base, reveal: { ...reveal, pairsOpen: true } })).toEqual({ kind: 'open' })
  })
  it('words the lines in counts only', () => {
    expect(readyLine(2, 4)).toBe('2 of 4 are ready')
    expect(waitLine('2026-12-28')).toContain('at the latest')
    expect(notYetLine('2026-12-25')).toContain('I am ready to reveal my pair')
  })
})

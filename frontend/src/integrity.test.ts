import { describe, expect, it } from 'vitest'
import { allPassed, countLine, integrityPath, integrityRows, readIntegrity } from './integrity.ts'

const good = {
  state: 'DRAWN',
  ok: true,
  checks: { everyoneGivesOnce: true, everyoneReceivesOnce: true, noSelfPair: true, noBlockedPair: true },
  memberCount: 5,
  assignmentCount: 5,
}

describe('integrity answer', () => {
  it('reads a good answer and keeps only the public fields', () => {
    const read = readIntegrity({ ...good, giver: 'm1', pairs: [['m1', 'm2']] })
    expect(read).toEqual(good)
    expect(Object.keys(read as object).sort()).toEqual(['assignmentCount', 'checks', 'memberCount', 'ok', 'state'])
  })
  it('refuses anything that does not have the right shape', () => {
    expect(readIntegrity(null)).toBeNull()
    expect(readIntegrity('x')).toBeNull()
    expect(readIntegrity({ ...good, state: 'OPEN' })).toBeNull()
    expect(readIntegrity({ ...good, ok: 'yes' })).toBeNull()
    expect(readIntegrity({ ...good, checks: { ...good.checks, noSelfPair: 1 } })).toBeNull()
    expect(readIntegrity({ ...good, checks: null })).toBeNull()
    expect(readIntegrity({ ...good, memberCount: 2.5 })).toBeNull()
  })
  it('builds the path from the group id only', () => {
    expect(integrityPath('g 1/2')).toBe('/groups/g%201%2F2/integrity')
  })
})

describe('what the screen shows', () => {
  it('lists the four checks in order', () => {
    expect(integrityRows(good.checks).map((r) => r.label)).toEqual([
      'Everyone gives once',
      'Everyone receives once',
      'Nobody drew themselves',
      'No blocked pair matched',
    ])
  })
  it('says everything passed only when every flag is true', () => {
    expect(allPassed(readIntegrity(good)!)).toBe(true)
    expect(allPassed(readIntegrity({ ...good, ok: false })!)).toBe(false)
    expect(allPassed(readIntegrity({ ...good, checks: { ...good.checks, noBlockedPair: false } })!)).toBe(false)
  })
  it('words the counts', () => {
    expect(countLine(1, 'person', 'people')).toBe('1 person')
    expect(countLine(5, 'person', 'people')).toBe('5 people')
  })
})

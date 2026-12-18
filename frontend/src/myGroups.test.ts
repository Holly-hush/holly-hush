import { describe, expect, it } from 'vitest'
import { readListGroups } from './myGroups.ts'

const row = { groupId: 'g1', name: 'Office', role: 'HOST', state: 'OPEN', exchangeDate: '2026-12-25', memberCount: 4, hostName: 'Asha', active: true }

describe('readListGroups', () => {
  it('keeps only the public fields', () => {
    expect(readListGroups({ groups: [{ ...row, sub: 'secret', assignment: {} }] })).toEqual({ groups: [row] })
  })
  it('accepts an empty list', () => {
    expect(readListGroups({ groups: [] })).toEqual({ groups: [] })
  })
  it('refuses anything malformed', () => {
    expect(readListGroups(null)).toBeNull()
    expect(readListGroups({})).toBeNull()
    expect(readListGroups({ groups: [{ ...row, role: 'ADMIN' }] })).toBeNull()
    expect(readListGroups({ groups: [{ ...row, state: 'DONE' }] })).toBeNull()
    expect(readListGroups({ groups: [{ ...row, memberCount: 0 }] })).toBeNull()
    expect(readListGroups({ groups: [{ ...row, name: '' }] })).toBeNull()
    expect(readListGroups({ groups: [{ ...row, active: 'yes' }] })).toBeNull()
    expect(readListGroups({ groups: Array.from({ length: 51 }, () => row) })).toBeNull()
  })
})

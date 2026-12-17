import { describe, expect, it } from 'vitest'
import { checkInvariants } from './index.ts'

const members = ['a', 'b', 'c', 'd']

describe('checkInvariants', () => {
  it('passes a valid draw and reports counts only', () => {
    const report = checkInvariants({
      members,
      blocked: [['a', 'c']],
      assignment: new Map([
        ['a', 'b'],
        ['b', 'c'],
        ['c', 'd'],
        ['d', 'a'],
      ]),
    })
    expect(report).toEqual({
      ok: true,
      everyoneGivesOnce: true,
      everyoneReceivesOnce: true,
      noSelfPair: true,
      noBlockedPair: true,
      memberCount: 4,
      assignmentCount: 4,
    })
  })

  it('fails a self pair', () => {
    const report = checkInvariants({
      members,
      blocked: [],
      assignment: new Map([
        ['a', 'a'],
        ['b', 'c'],
        ['c', 'd'],
        ['d', 'b'],
      ]),
    })
    expect(report.noSelfPair).toBe(false)
    expect(report.ok).toBe(false)
  })

  it('fails a blocked pair in either direction', () => {
    const base = [
      ['a', 'b'],
      ['b', 'c'],
      ['c', 'd'],
      ['d', 'a'],
    ] as const
    // Block written one way round, assignment goes the other way round.
    expect(
      checkInvariants({ members, blocked: [['b', 'a']], assignment: new Map(base) }).noBlockedPair,
    ).toBe(false)
    expect(
      checkInvariants({ members, blocked: [['a', 'b']], assignment: new Map(base) }).noBlockedPair,
    ).toBe(false)
    expect(
      checkInvariants({ members, blocked: [['a', 'c']], assignment: new Map(base) }).noBlockedPair,
    ).toBe(true)
  })

  it('fails when someone receives twice or nobody receives', () => {
    const report = checkInvariants({
      members,
      blocked: [],
      assignment: new Map([
        ['a', 'b'],
        ['b', 'a'],
        ['c', 'a'],
        ['d', 'b'],
      ]),
    })
    expect(report.everyoneGivesOnce).toBe(true)
    expect(report.everyoneReceivesOnce).toBe(false)
    expect(report.ok).toBe(false)
  })

  it('fails when a member gives nothing', () => {
    const report = checkInvariants({
      members,
      blocked: [],
      assignment: new Map([
        ['a', 'b'],
        ['b', 'c'],
        ['c', 'a'],
      ]),
    })
    expect(report.everyoneGivesOnce).toBe(false)
    expect(report.ok).toBe(false)
    expect(report.assignmentCount).toBe(3)
  })

  it('fails when the assignment names someone who is not a member', () => {
    const report = checkInvariants({
      members,
      blocked: [],
      assignment: new Map([
        ['a', 'b'],
        ['b', 'c'],
        ['c', 'd'],
        ['x', 'a'],
      ]),
    })
    expect(report.everyoneGivesOnce).toBe(false)
    expect(report.ok).toBe(false)
  })

  it('fails when a recipient is not a member', () => {
    const report = checkInvariants({
      members,
      blocked: [],
      assignment: new Map([
        ['a', 'b'],
        ['b', 'c'],
        ['c', 'd'],
        ['d', 'x'],
      ]),
    })
    expect(report.everyoneReceivesOnce).toBe(false)
    expect(report.ok).toBe(false)
  })

  it('fails when the member list has duplicates', () => {
    const report = checkInvariants({
      members: ['a', 'a', 'b'],
      blocked: [],
      assignment: new Map([
        ['a', 'b'],
        ['b', 'a'],
      ]),
    })
    expect(report.ok).toBe(false)
  })

  it('never returns a pair', () => {
    const report = checkInvariants({
      members,
      blocked: [],
      assignment: new Map([
        ['a', 'b'],
        ['b', 'c'],
        ['c', 'd'],
        ['d', 'a'],
      ]),
    })
    expect(Object.keys(report).sort()).toEqual([
      'assignmentCount',
      'everyoneGivesOnce',
      'everyoneReceivesOnce',
      'memberCount',
      'noBlockedPair',
      'noSelfPair',
      'ok',
    ])
  })
})

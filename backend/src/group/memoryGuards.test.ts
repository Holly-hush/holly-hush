import type { GroupState } from '@holly-hush/shared'
import { describe, expect, it } from 'vitest'
import { InMemoryGroupRepository } from './memoryRepository.ts'
import { member, openGroup } from './testkit.ts'
import type { GroupChange } from './types.ts'

// Every change is guarded twice: by the version and by the state. A draw, the first reveal and a join
// all bump the version, so in a normal run the version check alone would also refuse a change that
// arrives in the wrong state, and removing a state check would go unnoticed. These tests hand the
// repository a change whose version MATCHES but whose state is wrong, so each state check has to
// refuse it on its own. (A wishlist edit and a later reveal carry no version at all.)

const assignment = new Map([['m0', 'm1'], ['m1', 'm2'], ['m2', 'm0']])

function groupIn(state: GroupState) {
  const repo = new InMemoryGroupRepository()
  repo.seed(openGroup(3, { state, version: 7 }), state === 'OPEN' ? undefined : assignment)
  return repo
}

async function refused(state: GroupState, change: GroupChange) {
  const repo = groupIn(state)
  const before = JSON.stringify(await repo.get('g1'))
  const result = await repo.commit('g1', change)
  expect(result).toEqual({ ok: false, reason: 'STALE' })
  expect(JSON.stringify(await repo.get('g1'))).toBe(before)
}

describe('in-memory repository: each state guard refuses on its own (the version matches)', () => {
  it('a join into a DRAWN or LOCKED group', async () => {
    for (const state of ['DRAWN', 'LOCKED'] as const) {
      await refused(state, { kind: 'JOIN', expectedVersion: 7, member: member(9) })
    }
  })

  it('new exclusions after the draw', async () => {
    for (const state of ['DRAWN', 'LOCKED'] as const) {
      await refused(state, { kind: 'SET_EXCLUSIONS', expectedVersion: 7, blocks: [{ memberAId: 'm0', memberBId: 'm1' }] })
    }
  })

  it('a second draw', async () => {
    for (const state of ['DRAWN', 'LOCKED'] as const) {
      await refused(state, { kind: 'DRAW', expectedVersion: 7, assignment })
    }
  })

  it('a first reveal of a group that is not DRAWN', async () => {
    for (const state of ['OPEN', 'LOCKED'] as const) {
      await refused(state, { kind: 'FIRST_REVEAL', expectedVersion: 7, memberId: 'm1' })
    }
  })

  it('a wishlist edit after the draw (no version involved)', async () => {
    for (const state of ['DRAWN', 'LOCKED'] as const) {
      await refused(state, { kind: 'SET_WISHLIST', memberId: 'm1', items: ['late idea'] })
    }
  })

  it('a later reveal before the lock (no version involved)', async () => {
    for (const state of ['OPEN', 'DRAWN'] as const) {
      await refused(state, { kind: 'LATER_REVEAL', memberId: 'm1' })
    }
  })

  it('a removal that names the wrong state, or any removal after the lock', async () => {
    const neverRepair = () => {
      throw new Error('repair must not run')
    }
    const cases: [GroupState, 'OPEN' | 'DRAWN'][] = [
      ['DRAWN', 'OPEN'],
      ['OPEN', 'DRAWN'],
      ['LOCKED', 'DRAWN'],
      ['LOCKED', 'OPEN'],
    ]
    for (const [actual, claimed] of cases) {
      const repo = groupIn(actual)
      const before = JSON.stringify(await repo.get('g1'))
      const result = await repo.removeMember('g1', { memberId: 'm2', expectedVersion: 7, state: claimed, repair: neverRepair })
      expect(result).toEqual({ ok: false, reason: 'STALE' })
      expect(JSON.stringify(await repo.get('g1'))).toBe(before)
    }
  })
})

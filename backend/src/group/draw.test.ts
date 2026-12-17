import { describe, expect, it } from 'vitest'
import { ServiceError } from '../errors.ts'
import { drawGroup, setExclusions } from './service.ts'
import { claimsFor, setup } from './testkit.ts'

const host = claimsFor('sub-0')
const code = async (p: Promise<unknown>) => {
  try {
    await p
  } catch (e) {
    if (e instanceof ServiceError) return e
    throw e
  }
  throw new Error('expected a ServiceError')
}

describe('drawGroup', () => {
  it('moves OPEN to DRAWN, bumps the version once, and returns no pairings', async () => {
    const { repo, deps } = await setup(5)
    const response = await drawGroup(deps, host, 'g1', { expectedVersion: 4 })
    expect(response).toEqual({ state: 'DRAWN', version: 5 })
    const stored = await repo.get('g1')
    expect(stored?.state).toBe('DRAWN')
    expect(stored?.version).toBe(5)
  })

  it('refuses non-hosts and outsiders, and writes nothing', async () => {
    const { repo, deps } = await setup(5)
    expect((await code(drawGroup(deps, claimsFor('sub-2'), 'g1', { expectedVersion: 4 }))).code).toBe('NOT_HOST')
    expect((await code(drawGroup(deps, claimsFor('stranger'), 'g1', { expectedVersion: 4 }))).code).toBe('NOT_A_MEMBER')
    expect((await code(drawGroup(deps, undefined, 'g1', { expectedVersion: 4 }))).code).toBe('UNAUTHENTICATED')
    expect((await code(drawGroup(deps, host, 'nope', { expectedVersion: 4 }))).code).toBe('NOT_FOUND')
    expect((await repo.get('g1'))?.state).toBe('OPEN')
  })

  it('a second draw click is WRONG_STATE, even with a stale version', async () => {
    const { deps } = await setup(5)
    await drawGroup(deps, host, 'g1', { expectedVersion: 4 })
    expect((await code(drawGroup(deps, host, 'g1', { expectedVersion: 4 }))).code).toBe('WRONG_STATE')
    expect((await code(drawGroup(deps, host, 'g1', { expectedVersion: 5 }))).code).toBe('WRONG_STATE')
  })

  it('a stale version is VERSION_CONFLICT and writes nothing', async () => {
    const { repo, deps } = await setup(5)
    expect((await code(drawGroup(deps, host, 'g1', { expectedVersion: 3 }))).code).toBe('VERSION_CONFLICT')
    expect((await repo.get('g1'))?.version).toBe(4)
  })

  it('rejects a missing or malformed expectedVersion', async () => {
    const { deps } = await setup(5)
    for (const bad of [undefined, null, '4', 4.5, -1, Number.NaN]) {
      expect((await code(drawGroup(deps, host, 'g1', { expectedVersion: bad }))).code).toBe('VALIDATION_FAILED')
    }
  })

  it('under 3 members is TOO_FEW_MEMBERS', async () => {
    const { deps } = await setup(2)
    expect((await code(drawGroup(deps, host, 'g1', { expectedVersion: 4 }))).code).toBe('TOO_FEW_MEMBERS')
  })

  it('an impossible draw is DRAW_IMPOSSIBLE with opaque ids, and writes nothing', async () => {
    // m1 and m2 are each blocked from everyone but one other person, so someone cannot be matched.
    const blocks = [
      { memberAId: 'm1', memberBId: 'm0' },
      { memberAId: 'm1', memberBId: 'm2' },
      { memberAId: 'm1', memberBId: 'm3' },
    ]
    const { repo, deps } = await setup(4, { blocks })
    const error = await code(drawGroup(deps, host, 'g1', { expectedVersion: 4 }))
    expect(error.code).toBe('DRAW_IMPOSSIBLE')
    expect(error.blockedMemberIds).toContain('m1')
    const after = await repo.get('g1')
    expect(after?.state).toBe('OPEN')
    expect(after?.version).toBe(4)
  })

  it('two hosts clicking Draw at once: exactly one wins, the other changes nothing', async () => {
    const { repo, deps } = await setup(6)
    const results = await Promise.allSettled([
      drawGroup(deps, host, 'g1', { expectedVersion: 4 }),
      drawGroup(deps, host, 'g1', { expectedVersion: 4 }),
    ])
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    const failure = results.find((r) => r.status === 'rejected')
    expect((failure as PromiseRejectedResult).reason).toBeInstanceOf(ServiceError)
    const stored = await repo.get('g1')
    expect(stored?.state).toBe('DRAWN')
    expect(stored?.version).toBe(5)
  })

  it('never exposes the assignment through any read', async () => {
    const { repo, deps } = await setup(5)
    await drawGroup(deps, host, 'g1', { expectedVersion: 4 })
    const stored = await repo.get('g1')
    const text = JSON.stringify(stored)
    expect(Object.keys(stored as object).sort()).toEqual(
      ['blocks', 'budgetInr', 'exchangeDate', 'groupId', 'hostMemberId', 'members', 'name', 'state', 'version'],
    )
    expect(text).not.toMatch(/assignment|recipient|giver/i)
  })
})

describe('setExclusions', () => {
  const blocks = [{ memberAId: 'm1', memberBId: 'm2' }]

  it('replaces the list, bumps the version, and dedupes a repeated pair', async () => {
    const { repo, deps } = await setup(5)
    const response = await setExclusions(deps, host, 'g1', {
      expectedVersion: 4,
      blocks: [...blocks, { memberAId: 'm2', memberBId: 'm1' }],
    })
    expect(response).toEqual({ blocks, version: 5 })
    expect((await repo.get('g1'))?.blocks).toEqual(blocks)
  })

  it('rejects a self-block, an unknown member, and more than 50 blocks, writing nothing', async () => {
    const { repo, deps } = await setup(5)
    const tooMany = Array.from({ length: 51 }, () => ({ memberAId: 'm1', memberBId: 'm2' }))
    for (const bad of [
      [{ memberAId: 'm1', memberBId: 'm1' }],
      [{ memberAId: 'm1', memberBId: 'zzz' }],
      [{ memberAId: 1, memberBId: 'm2' }],
      ['m1'],
      tooMany,
      'not a list',
    ]) {
      expect((await code(setExclusions(deps, host, 'g1', { expectedVersion: 4, blocks: bad }))).code).toBe('VALIDATION_FAILED')
    }
    expect((await repo.get('g1'))?.version).toBe(4)
  })

  it('is host-only, OPEN-only and version-checked', async () => {
    const { deps } = await setup(5)
    expect((await code(setExclusions(deps, claimsFor('sub-3'), 'g1', { expectedVersion: 4, blocks }))).code).toBe('NOT_HOST')
    expect((await code(setExclusions(deps, host, 'g1', { expectedVersion: 9, blocks }))).code).toBe('VERSION_CONFLICT')
    await drawGroup(deps, host, 'g1', { expectedVersion: 4 })
    expect((await code(setExclusions(deps, host, 'g1', { expectedVersion: 5, blocks }))).code).toBe('WRONG_STATE')
  })

  it('a draw after new blocks works, and bumps the version for each step', async () => {
    const { repo, deps } = await setup(4)
    await setExclusions(deps, host, 'g1', { expectedVersion: 4, blocks: [{ memberAId: 'm0', memberBId: 'm1' }] })
    const result = await drawGroup(deps, host, 'g1', { expectedVersion: 5 })
    expect(result.version).toBe(6)
    expect((await repo.get('g1'))?.state).toBe('DRAWN')
  })
})

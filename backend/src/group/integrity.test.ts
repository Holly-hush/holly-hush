import { createSeededRandomInt } from '@holly-hush/shared'
import { describe, expect, it, vi } from 'vitest'
import { ServiceError } from '../errors.ts'
import { InMemoryGroupRepository } from './memoryRepository.ts'
import { checkDraw, drawGroup, revealRecipient } from './service.ts'
import { claimsFor, openGroup, setup } from './testkit.ts'

const code = async (p: Promise<unknown>) => {
  try {
    await p
  } catch (e) {
    if (e instanceof ServiceError) return e
    throw e
  }
  throw new Error('expected a ServiceError')
}

async function drawn(count = 5, patch = {}) {
  const ctx = await setup(count, patch)
  await drawGroup(ctx.deps, claimsFor('sub-0'), 'g1', { expectedVersion: 4 })
  return ctx
}

describe('checkDraw', () => {
  it('says a drawn group is valid, with flags and counts only', async () => {
    const { deps } = await drawn()
    const out = await checkDraw(deps, claimsFor('sub-2'), 'g1')
    expect(out).toEqual({
      state: 'DRAWN',
      ok: true,
      checks: { everyoneGivesOnce: true, everyoneReceivesOnce: true, noSelfPair: true, noBlockedPair: true },
      memberCount: 5,
      assignmentCount: 5,
    })
    expect(Object.keys(out).sort()).toEqual(['assignmentCount', 'checks', 'memberCount', 'ok', 'state'])
  })

  it('answers WRONG_STATE, not a crash, when the draw disappears between the state check and the read', async () => {
    const { repo, deps } = await drawn()
    vi.spyOn(repo, 'inspectDraw').mockImplementation(async (_id, inspect) => inspect({ state: 'OPEN', members: [], blocked: [], assignment: {} } as never) as never)
    expect((await code(checkDraw(deps, claimsFor('sub-2'), 'g1'))).code).toBe('WRONG_STATE')
  })

  it('works the same for the host, a member and after the group is locked, and never writes', async () => {
    const { repo, deps } = await drawn()
    const before = await repo.get('g1')
    expect((await checkDraw(deps, claimsFor('sub-0'), 'g1')).ok).toBe(true)
    await revealRecipient(deps, claimsFor('sub-1'), 'g1', { confirmLock: true })
    const locked = await checkDraw(deps, claimsFor('sub-3'), 'g1')
    expect(locked.state).toBe('LOCKED')
    expect(locked.ok).toBe(true)
    const after = await repo.get('g1')
    expect(after?.version).toBe((before?.version ?? 0) + 1) // only the reveal changed it
    await checkDraw(deps, claimsFor('sub-3'), 'g1')
    expect((await repo.get('g1'))?.version).toBe(after?.version)
  })

  it('names no member, no pair and no id anywhere in the answer', async () => {
    const { deps } = await drawn(6)
    const text = JSON.stringify(await checkDraw(deps, claimsFor('sub-1'), 'g1'))
    expect(text).not.toMatch(/m\d|sub-|Person|gift/)
  })

  it('respects blocks: a drawn group with blocks is still valid', async () => {
    const { deps } = await drawn(6, { blocks: [{ memberAId: 'm1', memberBId: 'm2' }, { memberAId: 'm3', memberBId: 'm4' }] })
    expect((await checkDraw(deps, claimsFor('sub-5'), 'g1')).checks.noBlockedPair).toBe(true)
  })

  it('refuses strangers, a missing group and a group that is not drawn', async () => {
    const { deps } = await setup(5)
    expect((await code(checkDraw(deps, claimsFor('sub-0'), 'g1'))).code).toBe('WRONG_STATE')
    expect((await code(checkDraw(deps, claimsFor('sub-9'), 'g1'))).code).toBe('NOT_A_MEMBER')
    expect((await code(checkDraw(deps, claimsFor('sub-0'), 'nope'))).code).toBe('NOT_FOUND')
    expect((await code(checkDraw(deps, null, 'g1'))).code).toBe('UNAUTHENTICATED')
  })

  it('reports a failed flag when the stored draw is wrong, still without naming anyone', async () => {
    const repo = new InMemoryGroupRepository()
    const core = openGroup(4, { state: 'DRAWN', blocks: [{ memberAId: 'm0', memberBId: 'm1' }] })
    // m0 drew themselves, m1 drew m0 (blocked) and m3 is given twice.
    repo.seed(core, new Map([['m0', 'm0'], ['m1', 'm0'], ['m2', 'm3'], ['m3', 'm3']]))
    const out = await checkDraw({ repo, randomInt: createSeededRandomInt(1) }, claimsFor('sub-2'), 'g1')
    expect(out.ok).toBe(false)
    expect(out.checks).toEqual({ everyoneGivesOnce: true, everyoneReceivesOnce: false, noSelfPair: false, noBlockedPair: false })
    expect(JSON.stringify(out)).not.toMatch(/m\d/)
  })

  it('a drawn group with no stored assignment is an internal error, not an answer', async () => {
    const repo = new InMemoryGroupRepository()
    repo.seed(openGroup(4, { state: 'DRAWN' }))
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(checkDraw({ repo }, claimsFor('sub-1'), 'g1')).rejects.toThrow('no assignment')
    spy.mockRestore()
  })
})

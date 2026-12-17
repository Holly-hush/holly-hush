import { checkInvariants } from '@holly-hush/shared'
import { describe, expect, it } from 'vitest'
import { ServiceError } from '../errors.ts'
import { InMemoryGroupRepository } from './memoryRepository.ts'
import { drawGroup, removeGroupMember, revealRecipient, type Deps } from './service.ts'
import { claimsFor, openGroup, setup } from './testkit.ts'
import { createSeededRandomInt } from '@holly-hush/shared'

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

async function drawn(count = 6, patch = {}) {
  const ctx = await setup(count, patch)
  await drawGroup(ctx.deps, host, 'g1', { expectedVersion: 4 })
  return ctx // version 5, DRAWN
}

describe('removeGroupMember in OPEN', () => {
  it('the host removes a member: version bumps once, their blocks go with them, no repair key', async () => {
    const blocks = [
      { memberAId: 'm2', memberBId: 'm3' },
      { memberAId: 'm1', memberBId: 'm4' },
    ]
    const { repo, deps } = await setup(5, { blocks })
    const res = await removeGroupMember(deps, host, 'g1', 'm2', { expectedVersion: 4 })
    expect(res).toEqual({ removed: true, version: 5 })
    const stored = await repo.get('g1')
    expect(stored?.members.map((m) => m.memberId)).toEqual(['m0', 'm1', 'm3', 'm4'])
    expect(stored?.blocks).toEqual([{ memberAId: 'm1', memberBId: 'm4' }])
    expect(stored?.version).toBe(5)
  })

  it('a member may remove only themselves', async () => {
    const { repo, deps } = await setup(5)
    expect((await code(removeGroupMember(deps, claimsFor('sub-2'), 'g1', 'm3', { expectedVersion: 4 }))).code).toBe('NOT_HOST')
    // Asking to remove the host is also "removing someone else": NOT_HOST, not HOST_CANNOT_LEAVE.
    expect((await code(removeGroupMember(deps, claimsFor('sub-2'), 'g1', 'm0', { expectedVersion: 4 }))).code).toBe('NOT_HOST')
    expect(await removeGroupMember(deps, claimsFor('sub-2'), 'g1', 'm2', { expectedVersion: 4 })).toEqual({ removed: true, version: 5 })
    expect((await repo.get('g1'))?.members).toHaveLength(4)
  })

  it('refuses the host leaving, an unknown member, an outsider and no token, writing nothing', async () => {
    const { repo, deps } = await setup(5)
    expect((await code(removeGroupMember(deps, host, 'g1', 'm0', { expectedVersion: 4 }))).code).toBe('HOST_CANNOT_LEAVE')
    expect((await code(removeGroupMember(deps, host, 'g1', 'zzz', { expectedVersion: 4 }))).code).toBe('NOT_FOUND')
    expect((await code(removeGroupMember(deps, claimsFor('stranger'), 'g1', 'm1', { expectedVersion: 4 }))).code).toBe('NOT_A_MEMBER')
    expect((await code(removeGroupMember(deps, undefined, 'g1', 'm1', { expectedVersion: 4 }))).code).toBe('UNAUTHENTICATED')
    expect((await code(removeGroupMember(deps, host, 'nope', 'm1', { expectedVersion: 4 }))).code).toBe('NOT_FOUND')
    const stored = await repo.get('g1')
    expect(stored?.members).toHaveLength(5)
    expect(stored?.version).toBe(4)
  })

  it('a stale or malformed version writes nothing', async () => {
    const { repo, deps } = await setup(5)
    expect((await code(removeGroupMember(deps, host, 'g1', 'm1', { expectedVersion: 3 }))).code).toBe('VERSION_CONFLICT')
    for (const bad of [undefined, '4', 1.5, -1]) {
      expect((await code(removeGroupMember(deps, host, 'g1', 'm1', { expectedVersion: bad }))).code).toBe('VALIDATION_FAILED')
    }
    expect((await repo.get('g1'))?.version).toBe(4)
  })

  it('refuses a removal that would leave fewer than 3', async () => {
    const { repo, deps } = await setup(3)
    expect((await code(removeGroupMember(deps, host, 'g1', 'm1', { expectedVersion: 4 }))).code).toBe('TOO_FEW_MEMBERS')
    expect((await repo.get('g1'))?.members).toHaveLength(3)
  })
})

describe('removeGroupMember in DRAWN: repair', () => {
  it('repairs the draw in one write and returns counts only', async () => {
    const { repo, deps } = await drawn(6)
    const res = await removeGroupMember(deps, host, 'g1', 'm3', { expectedVersion: 5 })
    expect(Object.keys(res).sort()).toEqual(['removed', 'repair', 'version'])
    expect(res.version).toBe(6)
    expect(Object.keys(res.repair ?? {}).sort()).toEqual(['changed', 'preserved'])
    expect((res.repair?.changed ?? 0) + (res.repair?.preserved ?? 0)).toBe(5)
    expect(res.repair?.changed).toBeGreaterThanOrEqual(1)
    const stored = await repo.get('g1')
    expect(stored?.state).toBe('DRAWN')
    expect(stored?.version).toBe(6)
    expect(stored?.members.map((m) => m.memberId)).not.toContain('m3')
    // Exactly the people whose recipient changed get the private notice.
    expect(stored?.members.filter((m) => m.matchUpdated)).toHaveLength(res.repair?.changed ?? -1)
    // The response never names anyone.
    expect(JSON.stringify(res)).not.toMatch(/m\d|Person|sub-/)
  })

  it('after a repair, everyone still sees one valid draw among the survivors, and nobody gets the leaver', async () => {
    const blocks = [{ memberAId: 'm1', memberBId: 'm2' }]
    const { deps } = await drawn(7, { blocks })
    await removeGroupMember(deps, host, 'g1', 'm4', { expectedVersion: 5 })
    const survivors = ['m0', 'm1', 'm2', 'm3', 'm5', 'm6']
    const assignment = new Map<string, string>()
    for (const id of survivors) {
      const n = id.slice(1)
      const r = await revealRecipient(deps, claimsFor(`sub-${n}`), 'g1', { confirmLock: true })
      expect(r.receiverName).not.toBe('Person 4')
      assignment.set(id, `m${r.receiverName.replace('Person ', '')}`)
    }
    expect(checkInvariants({ members: survivors, blocked: [['m1', 'm2']], assignment }).ok).toBe(true)
  })

  it('a member leaving by themselves is repaired the same way', async () => {
    const { repo, deps } = await drawn(5)
    const res = await removeGroupMember(deps, claimsFor('sub-2'), 'g1', 'm2', { expectedVersion: 5 })
    expect(res.repair).toBeDefined()
    expect((await repo.get('g1'))?.members).toHaveLength(4)
  })

  it('the private notice clears at that person\'s first reveal', async () => {
    const { repo, deps } = await drawn(5)
    await removeGroupMember(deps, host, 'g1', 'm1', { expectedVersion: 5 })
    const flagged = (await repo.get('g1'))?.members.filter((m) => m.matchUpdated) ?? []
    expect(flagged.length).toBeGreaterThan(0)
    const first = flagged[0]!
    await revealRecipient(deps, claimsFor(first.sub), 'g1', { confirmLock: true })
    expect((await repo.get('g1'))?.members.find((m) => m.memberId === first.memberId)?.matchUpdated).toBe(false)
  })

  it('REPAIR_IMPOSSIBLE leaves everything unchanged', async () => {
    // m0 may only draw m1 and be drawn by m1. If m1 leaves, m0 has nobody.
    const blocks = [
      { memberAId: 'm0', memberBId: 'm2' },
      { memberAId: 'm0', memberBId: 'm3' },
    ]
    const repo = new InMemoryGroupRepository()
    repo.seed(
      openGroup(4, { state: 'DRAWN', version: 5, blocks }),
      new Map([['m0', 'm1'], ['m1', 'm0'], ['m2', 'm3'], ['m3', 'm2']]),
    )
    const deps: Deps = { repo, randomInt: createSeededRandomInt(1) }
    const error = await code(removeGroupMember(deps, host, 'g1', 'm1', { expectedVersion: 5 }))
    expect(error.code).toBe('REPAIR_IMPOSSIBLE')
    const stored = await repo.get('g1')
    expect(stored?.version).toBe(5)
    expect(stored?.members).toHaveLength(4)
    expect(stored?.blocks).toHaveLength(2)
    // The draw is untouched: after the lock, m0 still gets m1.
    const result = await revealRecipient(deps, claimsFor('sub-0'), 'g1', { confirmLock: true })
    expect(result.receiverName).toBe('Person 1')
  })

  it('under 3 survivors is TOO_FEW_MEMBERS in a drawn group too', async () => {
    const { repo, deps } = await drawn(3)
    expect((await code(removeGroupMember(deps, host, 'g1', 'm2', { expectedVersion: 5 }))).code).toBe('TOO_FEW_MEMBERS')
    expect((await repo.get('g1'))?.members).toHaveLength(3)
  })
})

describe('removeGroupMember after a reveal', () => {
  it('is refused with LOCKED and changes nothing', async () => {
    const { repo, deps } = await drawn(6)
    await revealRecipient(deps, claimsFor('sub-1'), 'g1', { confirmLock: true })
    const version = (await repo.get('g1'))?.version
    expect((await code(removeGroupMember(deps, host, 'g1', 'm3', { expectedVersion: version }))).code).toBe('LOCKED')
    expect((await code(removeGroupMember(deps, claimsFor('sub-3'), 'g1', 'm3', { expectedVersion: version }))).code).toBe('LOCKED')
    const stored = await repo.get('g1')
    expect(stored?.members).toHaveLength(6)
    expect(stored?.version).toBe(version)
  })
})

describe('removal races', () => {
  for (const order of ['removal first in the call list', 'reveal first in the call list'] as const) {
    it(`removal against the first reveal, ${order}: never a stale recipient, never both`, async () => {
      const { repo, deps } = await drawn(6)
      const doRemove = () => removeGroupMember(deps, host, 'g1', 'm5', { expectedVersion: 5 })
      const doReveal = () => revealRecipient(deps, claimsFor('sub-1'), 'g1', { confirmLock: true })
      const [removal, reveal] =
        order === 'removal first in the call list'
          ? await Promise.allSettled([doRemove(), doReveal()])
          : (await Promise.allSettled([doReveal(), doRemove()])).reverse()
      const stored = await repo.get('g1')

      if (removal!.status === 'fulfilled') {
        // The removal won: the group had not locked yet, and the reveal must reflect the repaired draw.
        expect(stored?.members.map((m) => m.memberId)).not.toContain('m5')
        if (reveal!.status === 'fulfilled') expect((reveal as PromiseFulfilledResult<{ receiverName: string }>).value.receiverName).not.toBe('Person 5')
      } else {
        // The reveal won the lock: the removal must have been turned away, and the roster is intact.
        expect((removal as PromiseRejectedResult).reason).toBeInstanceOf(ServiceError)
        expect(['VERSION_CONFLICT', 'LOCKED']).toContain(((removal as PromiseRejectedResult).reason as ServiceError).code)
        expect(stored?.members).toHaveLength(6)
        expect(stored?.state).toBe('LOCKED')
      }
      // Whatever happened, a repeat reveal gives the same answer as the first.
      if (reveal!.status === 'fulfilled') {
        const again = await revealRecipient(deps, claimsFor('sub-1'), 'g1', {})
        expect(again).toEqual((reveal as PromiseFulfilledResult<unknown>).value)
      }
    })
  }

  it('two removals at the same time: exactly one wins, the other changes nothing', async () => {
    const { repo, deps } = await drawn(7)
    const results = await Promise.allSettled([
      removeGroupMember(deps, host, 'g1', 'm3', { expectedVersion: 5 }),
      removeGroupMember(deps, host, 'g1', 'm4', { expectedVersion: 5 }),
    ])
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    const failure = results.find((r) => r.status === 'rejected') as PromiseRejectedResult
    expect((failure.reason as ServiceError).code).toBe('VERSION_CONFLICT')
    const stored = await repo.get('g1')
    expect(stored?.members).toHaveLength(6)
    expect(stored?.version).toBe(6)
  })

  it('removal against a draw: the draw is refused or the removal is, never a half-state', async () => {
    const { repo, deps } = await setup(6)
    const results = await Promise.allSettled([
      drawGroup(deps, host, 'g1', { expectedVersion: 4 }),
      removeGroupMember(deps, host, 'g1', 'm5', { expectedVersion: 4 }),
    ])
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    const stored = await repo.get('g1')
    expect(stored?.version).toBe(5)
  })
})

import { checkInvariants, createSeededRandomInt } from '@holly-hush/shared'
import { describe, expect, it } from 'vitest'
import { ServiceError } from '../errors.ts'
import { InMemoryGroupRepository } from './memoryRepository.ts'
import { REVEAL_ATTEMPTS, drawGroup, revealRecipient, type Deps } from './service.ts'
import { claimsFor, openGroup, setup } from './testkit.ts'
import type { CommitResult, GroupChange, GroupRepository } from './types.ts'

const code = async (p: Promise<unknown>) => {
  try {
    await p
  } catch (e) {
    if (e instanceof ServiceError) return e
    throw e
  }
  throw new Error('expected a ServiceError')
}

async function drawn(count = 5) {
  const ctx = await setup(count)
  await drawGroup(ctx.deps, claimsFor('sub-0'), 'g1', { expectedVersion: 4 })
  return ctx
}

describe('revealRecipient', () => {
  it('first reveal needs confirmLock, and nothing changes without it', async () => {
    const { repo, deps } = await drawn()
    expect((await code(revealRecipient(deps, claimsFor('sub-1'), 'g1', {}))).code).toBe('LOCK_CONFIRMATION_REQUIRED')
    expect((await code(revealRecipient(deps, claimsFor('sub-1'), 'g1', { confirmLock: 'yes' }))).code).toBe('LOCK_CONFIRMATION_REQUIRED')
    expect((await repo.get('g1'))?.state).toBe('DRAWN')
  })

  it('the first reveal locks the group, bumps the version once, and returns only the caller\'s recipient', async () => {
    const { repo, deps } = await drawn()
    const result = await revealRecipient(deps, claimsFor('sub-1'), 'g1', { confirmLock: true })
    expect(Object.keys(result).sort()).toEqual(['receiverName', 'state', 'wishlist'])
    expect(result.state).toBe('LOCKED')
    expect(result.receiverName).not.toBe('Person 1')
    const stored = await repo.get('g1')
    expect(stored?.state).toBe('LOCKED')
    expect(stored?.version).toBe(6)
  })

  it('repeat reveals return the same result and never bump the version', async () => {
    const { repo, deps } = await drawn()
    const first = await revealRecipient(deps, claimsFor('sub-1'), 'g1', { confirmLock: true })
    const again = await revealRecipient(deps, claimsFor('sub-1'), 'g1', {})
    expect(again).toEqual(first)
    const other = await revealRecipient(deps, claimsFor('sub-2'), 'g1', {})
    expect(other.state).toBe('LOCKED')
    expect((await repo.get('g1'))?.version).toBe(6)
  })

  it('everyone together sees a valid draw: each gives once, receives once, nobody gets themselves', async () => {
    const { deps } = await drawn(7)
    const names = new Map<string, string>()
    for (let i = 0; i < 7; i++) {
      const result = await revealRecipient(deps, claimsFor(`sub-${i}`), 'g1', { confirmLock: true })
      names.set(`m${i}`, `m${result.receiverName.replace('Person ', '')}`)
    }
    const report = checkInvariants({ members: [...names.keys()], blocked: [], assignment: names })
    expect(report.ok).toBe(true)
  })

  it('respects blocks in what people see', async () => {
    const blocks = [{ memberAId: 'm1', memberBId: 'm2' }]
    const ctx = await setup(4, { blocks })
    await drawGroup(ctx.deps, claimsFor('sub-0'), 'g1', { expectedVersion: 4 })
    const a = await revealRecipient(ctx.deps, claimsFor('sub-1'), 'g1', { confirmLock: true })
    const b = await revealRecipient(ctx.deps, claimsFor('sub-2'), 'g1', {})
    expect(a.receiverName).not.toBe('Person 2')
    expect(b.receiverName).not.toBe('Person 1')
  })

  it('refuses an outsider, an OPEN group, a missing group and no token', async () => {
    const open = await setup(5)
    expect((await code(revealRecipient(open.deps, claimsFor('sub-1'), 'g1', { confirmLock: true }))).code).toBe('WRONG_STATE')
    const { deps } = await drawn()
    expect((await code(revealRecipient(deps, claimsFor('stranger'), 'g1', { confirmLock: true }))).code).toBe('NOT_A_MEMBER')
    expect((await code(revealRecipient(deps, claimsFor('sub-1'), 'nope', { confirmLock: true }))).code).toBe('NOT_FOUND')
    expect((await code(revealRecipient(deps, null, 'g1', { confirmLock: true }))).code).toBe('UNAUTHENTICATED')
  })

  it('the host gets only their own recipient: there is no way to ask for another person\'s', async () => {
    const { deps } = await drawn()
    const result = await revealRecipient(deps, claimsFor('sub-0'), 'g1', { confirmLock: true })
    expect(Object.keys(result).sort()).toEqual(['receiverName', 'state', 'wishlist'])
  })

  it('clears the private "match updated" notice at the first reveal', async () => {
    const repo = new InMemoryGroupRepository()
    const members = openGroup(4).members.map((m) => (m.memberId === 'm2' ? { ...m, matchUpdated: true } : m))
    const assignment = new Map([
      ['m0', 'm1'],
      ['m1', 'm2'],
      ['m2', 'm3'],
      ['m3', 'm0'],
    ])
    repo.seed(openGroup(4, { state: 'DRAWN', members }), assignment)
    const deps: Deps = { repo, randomInt: createSeededRandomInt(1) }
    expect((await repo.get('g1'))?.members.find((m) => m.memberId === 'm2')?.matchUpdated).toBe(true)
    const result = await revealRecipient(deps, claimsFor('sub-2'), 'g1', { confirmLock: true })
    expect(result.receiverName).toBe('Person 3')
    expect((await repo.get('g1'))?.members.find((m) => m.memberId === 'm2')?.matchUpdated).toBe(false)
  })

  it('two people revealing first at the same time: both get answers, the lock happens once', async () => {
    const { repo, deps } = await drawn(6)
    const [a, b] = await Promise.all([
      revealRecipient(deps, claimsFor('sub-1'), 'g1', { confirmLock: true }),
      revealRecipient(deps, claimsFor('sub-2'), 'g1', { confirmLock: true }),
    ])
    expect(a.state).toBe('LOCKED')
    expect(b.state).toBe('LOCKED')
    const stored = await repo.get('g1')
    expect(stored?.version).toBe(6)
    expect(stored?.members.filter((m) => m.revealed).map((m) => m.memberId).sort()).toEqual(['m1', 'm2'])
  })

  it('retries when the group changes between the read and the lock, and still returns the right answer', async () => {
    const { repo, deps } = await drawn()
    let injected = false
    const racing: GroupRepository = {
      create: (g) => repo.create(g),
      createWithInvite: (g, i) => repo.createWithInvite(g, i),
      findInvite: (h) => repo.findInvite(h),
      rotateInvite: (id, old, i) => repo.rotateInvite(id, old, i),
      get: (id) => repo.get(id),
      removeMember: (id, req) => repo.removeMember(id, req),
      readRecipient: (id, m) => repo.readRecipient(id, m),
      inspectDraw: (id, inspect) => repo.inspectDraw(id, inspect),
      readPairs: (id, allow) => repo.readPairs(id, allow),
      indexGroup: (s, g) => repo.indexGroup(s, g),
      unindexGroup: (s, g) => repo.unindexGroup(s, g),
      listIndexedGroupIds: (s) => repo.listIndexedGroupIds(s),
      getMany: (ids) => repo.getMany(ids),
      commit: async (id, change: GroupChange): Promise<CommitResult> => {
        if (change.kind === 'FIRST_REVEAL' && !injected) {
          injected = true
          repo.bumpVersion(id) // another request changed the group first
        }
        return repo.commit(id, change)
      },
    }
    const result = await revealRecipient({ ...deps, repo: racing }, claimsFor('sub-1'), 'g1', { confirmLock: true })
    expect(result.state).toBe('LOCKED')
    expect(injected).toBe(true)
  })

  it('gives up with VERSION_CONFLICT only after every retry is used, and never returns a recipient', async () => {
    const { repo, deps } = await drawn()
    let tries = 0
    const racing: GroupRepository = {
      create: (g) => repo.create(g),
      createWithInvite: (g, i) => repo.createWithInvite(g, i),
      findInvite: (h) => repo.findInvite(h),
      rotateInvite: (id, old, i) => repo.rotateInvite(id, old, i),
      get: (id) => repo.get(id),
      removeMember: (id, req) => repo.removeMember(id, req),
      readRecipient: (id, m) => repo.readRecipient(id, m),
      inspectDraw: (id, inspect) => repo.inspectDraw(id, inspect),
      readPairs: (id, allow) => repo.readPairs(id, allow),
      indexGroup: (s, g) => repo.indexGroup(s, g),
      unindexGroup: (s, g) => repo.unindexGroup(s, g),
      listIndexedGroupIds: (s) => repo.listIndexedGroupIds(s),
      getMany: (ids) => repo.getMany(ids),
      commit: async (id, change) => {
        if (change.kind === 'FIRST_REVEAL') {
          tries++
          repo.bumpVersion(id)
        }
        return repo.commit(id, change)
      },
    }
    const error = await code(revealRecipient({ ...deps, repo: racing }, claimsFor('sub-1'), 'g1', { confirmLock: true }))
    expect(error.code).toBe('VERSION_CONFLICT')
    expect(tries).toBe(REVEAL_ATTEMPTS)
    expect((await repo.get('g1'))?.state).toBe('DRAWN')
  })
})

describe('repository privacy', () => {
  it('readRecipient returns nothing until the group is LOCKED', async () => {
    const { repo } = await drawn()
    expect(await repo.readRecipient('g1', 'm1')).toBeNull()
  })

  it('a condition that fails writes nothing', async () => {
    const { repo } = await setup(5)
    const result = await repo.commit('g1', { kind: 'DRAW', expectedVersion: 99, assignment: new Map() })
    expect(result).toEqual({ ok: false, reason: 'STALE' })
    expect((await repo.get('g1'))?.state).toBe('OPEN')
    expect(await repo.commit('missing', { kind: 'LATER_REVEAL', memberId: 'm1' })).toEqual({ ok: false, reason: 'NOT_FOUND' })
  })
})

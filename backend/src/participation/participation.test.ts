import { createSeededRandomInt } from '@holly-hush/shared'
import { describe, expect, it } from 'vitest'
import { ServiceError } from '../errors.ts'
import { InMemoryGroupRepository } from '../group/memoryRepository.ts'
import { drawGroup, setExclusions, type Deps } from '../group/service.ts'
import { claimsFor } from '../group/testkit.ts'
import { hashInviteCode, newInviteCode, normalizeInviteCode } from './codes.ts'
import { createGroup, createInvite, getGroupStatus, getWishlist, join, putWishlist } from './service.ts'

const NOW = new Date('2026-12-17T06:00:00Z')

function world(now: () => Date = () => NOW) {
  const repo = new InMemoryGroupRepository()
  const deps: Deps = { repo, randomInt: createSeededRandomInt(7), now }
  return { repo, deps }
}

const asHost = claimsFor('sub-host')
const validCreate = { name: 'Winter Santa 2026', budgetInr: 500, exchangeDate: '2026-12-25', displayName: 'Asha' }

async function code(promise: Promise<unknown>): Promise<string> {
  try {
    await promise
  } catch (err) {
    if (err instanceof ServiceError) return err.code
    throw err
  }
  return 'NO_ERROR'
}

async function created() {
  const w = world()
  const out = await createGroup(w.deps, asHost, validCreate)
  return { ...w, ...out }
}

describe('invite codes', () => {
  it('are 12 symbols shown as three groups, from an alphabet without look-alikes', () => {
    const random = createSeededRandomInt(1)
    for (let i = 0; i < 200; i++) {
      const c = newInviteCode(random)
      expect(c).toMatch(/^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/)
      expect(normalizeInviteCode(c)).toHaveLength(12)
    }
  })

  it('ignore case, dashes and spaces, and reject anything else', () => {
    expect(normalizeInviteCode(' abcd-efgh jk2m ')).toBe('ABCDEFGHJK2M')
    for (const bad of ['', 'ABCD', 'ABCD-EFGH-JK2', 'ABCD-EFGH-JK2MM', 'ABCD-EFGH-JK0M', 'IIII-LLLL-OOOO', 42, null, undefined]) {
      expect(normalizeInviteCode(bad)).toBeNull()
    }
  })

  it('hash to a stable value that does not contain the code', () => {
    const h = hashInviteCode('ABCDEFGHJK2M')
    expect(h).toBe(hashInviteCode('ABCDEFGHJK2M'))
    expect(h).toMatch(/^[0-9a-f]{64}$/)
    expect(h).not.toContain('ABCD')
  })
})

describe('create group', () => {
  it('makes the caller host and first member, with a 48 hour invite shown once', async () => {
    const { repo, deps, groupId, inviteCode, inviteExpiresAt } = await created()
    expect(inviteExpiresAt).toBe('2026-12-19T06:00:00Z')
    const stored = await repo.get(groupId)
    expect(stored?.state).toBe('OPEN')
    expect(stored?.version).toBe(1)
    expect(stored?.members).toHaveLength(1)
    expect(stored?.hostMemberId).toBe(stored?.members[0]?.memberId)
    // Only the hash is stored, never the code.
    expect(stored?.inviteHash).toBe(hashInviteCode(normalizeInviteCode(inviteCode) as string))
    expect(JSON.stringify(stored)).not.toContain(inviteCode.replace(/-/g, ''))
    expect((await getGroupStatus(deps, asHost, groupId)).me.role).toBe('HOST')
  })

  it('ids are opaque and not the sub', async () => {
    const { repo, groupId } = await created()
    const stored = await repo.get(groupId)
    expect(groupId).toMatch(/^g_[a-z0-9]{16}$/)
    expect(stored?.hostMemberId).toMatch(/^m_[a-z0-9]{12}$/)
    expect(JSON.stringify([groupId, stored?.hostMemberId])).not.toContain('sub-host')
  })

  it.each([
    ['empty name', { name: '   ' }],
    ['61-character name', { name: 'x'.repeat(61) }],
    ['name not a string', { name: 5 }],
    ['budget 0', { budgetInr: 0 }],
    ['budget 100001', { budgetInr: 100001 }],
    ['budget with paise', { budgetInr: 99.5 }],
    ['budget as text', { budgetInr: '500' }],
    ['not a date', { exchangeDate: 'Christmas' }],
    ['impossible date', { exchangeDate: '2026-02-30' }],
    ['empty display name', { displayName: '' }],
    ['41-character display name', { displayName: 'y'.repeat(41) }],
  ])('rejects %s with VALIDATION_FAILED and writes nothing', async (_label, patch) => {
    const { repo, deps } = world()
    expect(await code(createGroup(deps, asHost, { ...validCreate, ...patch }))).toBe('VALIDATION_FAILED')
    expect(await repo.get('anything')).toBeNull()
  })

  it('accepts the limits exactly', async () => {
    const { deps } = world()
    const out = await createGroup(deps, asHost, {
      name: 'n'.repeat(60),
      budgetInr: 100000,
      exchangeDate: '2026-12-25',
      displayName: 'd'.repeat(40),
    })
    expect(out.state).toBe('OPEN')
  })

  it('refuses a caller with no verified sub', async () => {
    const { deps } = world()
    expect(await code(createGroup(deps, {}, validCreate))).toBe('UNAUTHENTICATED')
    expect(await code(createGroup(deps, undefined, validCreate))).toBe('UNAUTHENTICATED')
  })
})

describe('join', () => {
  it('adds the caller as a member and bumps the version', async () => {
    const { repo, deps, groupId, inviteCode } = await created()
    const out = await join(deps, claimsFor('sub-2'), { inviteCode, displayName: 'Priya' })
    expect(out.groupId).toBe(groupId)
    expect(out.memberId).toMatch(/^m_/)
    const stored = await repo.get(groupId)
    expect(stored?.version).toBe(2)
    expect(stored?.members.map((m) => m.displayName)).toEqual(['Asha', 'Priya'])
  })

  it('accepts the code typed in lower case without dashes', async () => {
    const { deps, inviteCode } = await created()
    const typed = inviteCode.toLowerCase().replace(/-/g, ' ')
    expect((await join(deps, claimsFor('sub-2'), { inviteCode: typed, displayName: 'P' })).memberId).toMatch(/^m_/)
  })

  it('refuses an unknown, malformed or missing code with INVITE_INVALID', async () => {
    const { deps } = await created()
    for (const bad of ['ZZZZ-ZZZZ-ZZZZ', 'nope', '', undefined, 12]) {
      expect(await code(join(deps, claimsFor('sub-2'), { inviteCode: bad, displayName: 'P' }))).toBe('INVITE_INVALID')
    }
  })

  it('refuses an expired code, using the clock and not the database TTL', async () => {
    let clock = NOW
    const w = world(() => clock)
    const { inviteCode } = await createGroup(w.deps, asHost, validCreate)
    clock = new Date('2026-12-19T05:59:59Z')
    expect((await join(w.deps, claimsFor('sub-2'), { inviteCode, displayName: 'P' })).memberId).toMatch(/^m_/)
    clock = new Date('2026-12-19T06:00:00Z')
    expect(await code(join(w.deps, claimsFor('sub-3'), { inviteCode, displayName: 'Q' }))).toBe('INVITE_INVALID')
  })

  it('refuses a second join by the same person, including the host', async () => {
    const { deps, inviteCode } = await created()
    await join(deps, claimsFor('sub-2'), { inviteCode, displayName: 'P' })
    expect(await code(join(deps, claimsFor('sub-2'), { inviteCode, displayName: 'P' }))).toBe('ALREADY_MEMBER')
    expect(await code(join(deps, asHost, { inviteCode, displayName: 'Asha again' }))).toBe('ALREADY_MEMBER')
  })

  it('two simultaneous joins by the same person add them once', async () => {
    const { repo, deps, groupId, inviteCode } = await created()
    const results = await Promise.allSettled([
      join(deps, claimsFor('sub-2'), { inviteCode, displayName: 'P' }),
      join(deps, claimsFor('sub-2'), { inviteCode, displayName: 'P' }),
    ])
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    const failure = results.find((r) => r.status === 'rejected') as PromiseRejectedResult
    expect((failure.reason as ServiceError).code).toBe('ALREADY_MEMBER')
    expect((await repo.get(groupId))?.members.filter((m) => m.sub === 'sub-2')).toHaveLength(1)
  })

  it('two simultaneous joins by different people both get in, one version each', async () => {
    const { repo, deps, groupId, inviteCode } = await created()
    await Promise.all([
      join(deps, claimsFor('sub-2'), { inviteCode, displayName: 'P' }),
      join(deps, claimsFor('sub-3'), { inviteCode, displayName: 'Q' }),
    ])
    const stored = await repo.get(groupId)
    expect(stored?.members).toHaveLength(3)
    expect(stored?.version).toBe(3)
  })

  it('stops at 20 members with GROUP_FULL', async () => {
    const { repo, deps, groupId, inviteCode } = await created()
    for (let i = 1; i < 20; i++) await join(deps, claimsFor(`sub-${i}`), { inviteCode, displayName: `P${i}` })
    expect((await repo.get(groupId))?.members).toHaveLength(20)
    expect(await code(join(deps, claimsFor('sub-21'), { inviteCode, displayName: 'late' }))).toBe('GROUP_FULL')
    expect((await repo.get(groupId))?.members).toHaveLength(20)
  })

  it('is refused once the group is drawn, and the roster stays as drawn', async () => {
    const { repo, deps, groupId, inviteCode } = await created()
    await join(deps, claimsFor('sub-2'), { inviteCode, displayName: 'P' })
    await join(deps, claimsFor('sub-3'), { inviteCode, displayName: 'Q' })
    await drawGroup(deps, asHost, groupId, { expectedVersion: 3 })
    expect(await code(join(deps, claimsFor('sub-4'), { inviteCode, displayName: 'R' }))).toBe('WRONG_STATE')
    expect((await repo.get(groupId))?.members).toHaveLength(3)
  })

  it('a join that lands after the host read the roster makes the draw fail with VERSION_CONFLICT', async () => {
    const { deps, groupId, inviteCode } = await created()
    await join(deps, claimsFor('sub-2'), { inviteCode, displayName: 'P' })
    await join(deps, claimsFor('sub-3'), { inviteCode, displayName: 'Q' })
    // The host's screen showed version 3. Someone joins before the host presses Draw.
    await join(deps, claimsFor('sub-4'), { inviteCode, displayName: 'R' })
    expect(await code(drawGroup(deps, asHost, groupId, { expectedVersion: 3 }))).toBe('VERSION_CONFLICT')
    expect((await drawGroup(deps, asHost, groupId, { expectedVersion: 4 })).state).toBe('DRAWN')
  })

  it('validates the display name', async () => {
    const { deps, inviteCode } = await created()
    expect(await code(join(deps, claimsFor('sub-2'), { inviteCode, displayName: '' }))).toBe('VALIDATION_FAILED')
    expect(await code(join(deps, claimsFor('sub-2'), { inviteCode, displayName: 'z'.repeat(41) }))).toBe('VALIDATION_FAILED')
  })
})

describe('invite rotation', () => {
  it('a new invite replaces the old one, which stops working', async () => {
    const { repo, deps, groupId, inviteCode: first } = await created()
    const second = await createInvite(deps, asHost, groupId)
    expect(second.inviteCode).not.toBe(first)
    expect(await code(join(deps, claimsFor('sub-2'), { inviteCode: first, displayName: 'P' }))).toBe('INVITE_INVALID')
    expect((await join(deps, claimsFor('sub-2'), { inviteCode: second.inviteCode, displayName: 'P' })).groupId).toBe(groupId)
    expect(await repo.findInvite(hashInviteCode(normalizeInviteCode(first) as string))).toBeNull()
  })

  it('an old invite item that was never deleted still cannot be used, because the group item decides', async () => {
    const { repo, deps, groupId, inviteCode: first } = await created()
    const oldHash = hashInviteCode(normalizeInviteCode(first) as string)
    const oldRecord = (await repo.findInvite(oldHash))!
    await createInvite(deps, asHost, groupId)
    // Simulate a lookup item that outlived its rotation (for example a failed cleanup).
    const leaky = { ...repo, get: (id: string) => repo.get(id), findInvite: async () => oldRecord, commit: repo.commit.bind(repo), indexGroup: repo.indexGroup.bind(repo), listIndexedGroupIds: repo.listIndexedGroupIds.bind(repo), getMany: repo.getMany.bind(repo) }
    expect(await code(join({ ...deps, repo: leaky as unknown as Deps['repo'] }, claimsFor('sub-2'), { inviteCode: first, displayName: 'P' }))).toBe(
      'INVITE_INVALID',
    )
    expect((await repo.get(groupId))?.members).toHaveLength(1)
  })

  it('does not change the version', async () => {
    const { repo, deps, groupId } = await created()
    await createInvite(deps, asHost, groupId)
    expect((await repo.get(groupId))?.version).toBe(1)
  })

  it('is host only, and only while OPEN', async () => {
    const { deps, groupId, inviteCode } = await created()
    await join(deps, claimsFor('sub-2'), { inviteCode, displayName: 'P' })
    await join(deps, claimsFor('sub-3'), { inviteCode, displayName: 'Q' })
    expect(await code(createInvite(deps, claimsFor('sub-2'), groupId))).toBe('NOT_HOST')
    expect(await code(createInvite(deps, claimsFor('outsider'), groupId))).toBe('NOT_A_MEMBER')
    expect(await code(createInvite(deps, asHost, 'g_missing'))).toBe('NOT_FOUND')
    await drawGroup(deps, asHost, groupId, { expectedVersion: 3 })
    expect(await code(createInvite(deps, asHost, groupId))).toBe('WRONG_STATE')
  })
})

describe('group status', () => {
  async function full() {
    const w = await created()
    const p = await join(w.deps, claimsFor('sub-2'), { inviteCode: w.inviteCode, displayName: 'Priya' })
    await putWishlist(w.deps, claimsFor('sub-2'), w.groupId, { items: ['secret-gift-idea'] })
    return { ...w, p }
  }

  it('shows members, counts and flags, and never a wishlist, a sub or an assignment', async () => {
    const { deps, groupId } = await full()
    const status = await getGroupStatus(deps, claimsFor('sub-2'), groupId)
    expect(status.memberCount).toBe(2)
    expect(status.me.role).toBe('MEMBER')
    expect(status.members.map((m) => m.hasWishlist)).toEqual([false, true])
    const text = JSON.stringify(status)
    expect(text).not.toMatch(/secret-gift-idea|sub-|"sub"|assignment|"wishlist"|"items"/i)
    expect(Object.keys(status.members[0]!).sort()).toEqual(['displayName', 'hasWishlist', 'memberId'])
  })

  it('shows blocks to the host only', async () => {
    const { deps, groupId, p } = await full()
    const hostView = await getGroupStatus(deps, asHost, groupId)
    expect(hostView.blocks).toEqual([])
    const stored = await deps.repo.get(groupId)
    await setExclusions(deps, asHost, groupId, {
      expectedVersion: stored!.version,
      blocks: [{ memberAId: stored!.hostMemberId, memberBId: p.memberId }],
    })
    expect((await getGroupStatus(deps, asHost, groupId)).blocks).toHaveLength(1)
    const memberView = await getGroupStatus(deps, claimsFor('sub-2'), groupId)
    expect('blocks' in memberView).toBe(false)
  })

  it('refuses outsiders with NOT_A_MEMBER and unknown groups with NOT_FOUND', async () => {
    const { deps, groupId } = await full()
    expect(await code(getGroupStatus(deps, claimsFor('outsider'), groupId))).toBe('NOT_A_MEMBER')
    expect(await code(getGroupStatus(deps, asHost, 'g_missing'))).toBe('NOT_FOUND')
  })
})

describe('wishlist', () => {
  async function joined() {
    const w = await created()
    await join(w.deps, claimsFor('sub-2'), { inviteCode: w.inviteCode, displayName: 'Priya' })
    return w
  }

  it('saves the caller own list, trims items, and does not bump the version', async () => {
    const { repo, deps, groupId } = await joined()
    const before = (await repo.get(groupId))!.version
    const out = await putWishlist(deps, claimsFor('sub-2'), groupId, { items: ['  Coffee mug ', 'Sketchbook'] })
    expect(out.items).toEqual(['Coffee mug', 'Sketchbook'])
    expect((await getWishlist(deps, claimsFor('sub-2'), groupId)).items).toEqual(['Coffee mug', 'Sketchbook'])
    expect((await repo.get(groupId))!.version).toBe(before)
  })

  it('never shows one person another person list', async () => {
    const { deps, groupId } = await joined()
    await putWishlist(deps, claimsFor('sub-2'), groupId, { items: ['mine'] })
    expect((await getWishlist(deps, asHost, groupId)).items).toEqual([])
    expect(await code(getWishlist(deps, claimsFor('outsider'), groupId))).toBe('NOT_A_MEMBER')
    expect(await code(putWishlist(deps, claimsFor('outsider'), groupId, { items: ['x'] }))).toBe('NOT_A_MEMBER')
  })

  it.each([
    ['six items', { items: ['a', 'b', 'c', 'd', 'e', 'f'] }],
    ['an empty item', { items: ['ok', '  '] }],
    ['a 101-character item', { items: ['x'.repeat(101)] }],
    ['a non-string item', { items: [5] }],
    ['not a list', { items: 'mug' }],
    ['no items', { items: undefined }],
  ])('rejects %s with VALIDATION_FAILED', async (_label, body) => {
    const { deps, groupId } = await joined()
    expect(await code(putWishlist(deps, claimsFor('sub-2'), groupId, body))).toBe('VALIDATION_FAILED')
  })

  it('accepts five items of 100 characters, and an empty list', async () => {
    const { deps, groupId } = await joined()
    const five = Array.from({ length: 5 }, (_, i) => String(i).repeat(100))
    expect((await putWishlist(deps, claimsFor('sub-2'), groupId, { items: five })).items).toHaveLength(5)
    expect((await putWishlist(deps, claimsFor('sub-2'), groupId, { items: [] })).items).toEqual([])
  })

  it('freezes at the draw: a later edit is refused and the stored list is unchanged', async () => {
    const { deps, groupId, inviteCode } = await joined()
    await join(deps, claimsFor('sub-3'), { inviteCode, displayName: 'Q' })
    await putWishlist(deps, claimsFor('sub-2'), groupId, { items: ['before'] })
    await drawGroup(deps, asHost, groupId, { expectedVersion: 3 })
    expect(await code(putWishlist(deps, claimsFor('sub-2'), groupId, { items: ['after'] }))).toBe('WRONG_STATE')
    expect((await getWishlist(deps, claimsFor('sub-2'), groupId)).items).toEqual(['before'])
  })

  it('an edit that loses the race against the draw is refused too', async () => {
    const { repo, deps, groupId, inviteCode } = await joined()
    await join(deps, claimsFor('sub-3'), { inviteCode, displayName: 'Q' })
    await putWishlist(deps, claimsFor('sub-2'), groupId, { items: ['before'] })
    // The edit reads the group as OPEN, then the draw lands before the edit is written.
    const racing = {
      ...repo,
      get: (id: string) => repo.get(id),
      commit: async (id: string, change: Parameters<typeof repo.commit>[1]) => {
        if (change.kind === 'SET_WISHLIST') await drawGroup({ ...deps }, asHost, groupId, { expectedVersion: 3 })
        return repo.commit(id, change)
      },
    } as unknown as Deps['repo']
    expect(await code(putWishlist({ ...deps, repo: racing }, claimsFor('sub-2'), groupId, { items: ['after'] }))).toBe('WRONG_STATE')
    expect((await getWishlist(deps, claimsFor('sub-2'), groupId)).items).toEqual(['before'])
  })
})

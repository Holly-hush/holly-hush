import type { GroupStatus } from '@holly-hush/shared'
import * as fc from 'fast-check'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { request } from './api/client.ts'
import type { AppConfig } from './config.ts'
import {
  blockedNames,
  describeRepair,
  drawBlocker,
  drawBody,
  drawPath,
  drawReducer,
  nextHint,
  readBlockedIds,
  readDraw,
  readRemove,
  removeBlocker,
  removeBody,
  removePath,
  removeReducer,
  stages,
  wishlistProgress,
  type DrawStep,
  type RemoveStep,
} from './dashboard.ts'

function status(over: Partial<GroupStatus> = {}, role: 'HOST' | 'MEMBER' = 'HOST'): GroupStatus {
  const members = [
    { memberId: 'm_1', displayName: 'Asha', hasWishlist: true },
    { memberId: 'm_2', displayName: 'Riya', hasWishlist: true },
    { memberId: 'm_3', displayName: 'Dev', hasWishlist: false },
    { memberId: 'm_4', displayName: 'Meera', hasWishlist: true },
  ]
  return {
    groupId: 'g_1',
    name: 'Winter Santa',
    budgetInr: 500,
    exchangeDate: '2026-12-25',
    state: 'OPEN',
    version: 4,
    memberCount: members.length,
    members,
    me: { memberId: 'm_1', role, hasWishlist: true, matchUpdated: false, ready: false },
    reveal: { opensOn: '2026-12-25', autoOpensOn: '2026-12-28', dayReached: false, readyCount: 0, pairsOpen: false },
    ...over,
  }
}

describe('paths and bodies', () => {
  it('encodes ids and sends only the version', () => {
    expect(drawPath('g/1')).toBe('/groups/g%2F1/draw')
    expect(removePath('g_1', 'm 2')).toBe('/groups/g_1/members/m%202/remove')
    expect(drawBody(7)).toEqual({ expectedVersion: 7 })
    expect(removeBody(7)).toEqual({ expectedVersion: 7 })
  })
})

describe('who can draw', () => {
  it('lets the host draw an open group of three or more', () => {
    expect(drawBlocker(status())).toBeNull()
  })
  it('refuses a member, a drawn group and a group of two', () => {
    expect(drawBlocker(status({}, 'MEMBER'))).toBe('NOT_HOST')
    expect(drawBlocker(status({ state: 'DRAWN' }))).toBe('NOT_OPEN')
    expect(drawBlocker(status({ memberCount: 2 }))).toBe('TOO_FEW')
  })
})

describe('who can be removed', () => {
  it('allows the host to remove another person while OPEN or DRAWN', () => {
    expect(removeBlocker(status(), 'm_2')).toBeNull()
    expect(removeBlocker(status({ state: 'DRAWN' }), 'm_2')).toBeNull()
  })
  it('never allows removal once locked, of the host, or by a member', () => {
    expect(removeBlocker(status({ state: 'LOCKED' }), 'm_2')).toBe('LOCKED')
    expect(removeBlocker(status(), 'm_1')).toBe('IS_HOST')
    expect(removeBlocker(status({}, 'MEMBER'), 'm_2')).toBe('NOT_HOST')
  })
  it('refuses a removal that would leave a drawn group under three', () => {
    expect(removeBlocker(status({ state: 'DRAWN', memberCount: 3 }), 'm_2')).toBe('TOO_FEW')
  })
  it('after a reveal, removal is refused for everyone (property)', () => {
    fc.assert(
      fc.property(fc.constantFrom('m_1', 'm_2', 'm_3', 'm_4', 'm_x'), fc.constantFrom<'HOST' | 'MEMBER'>('HOST', 'MEMBER'), (id, role) => {
        expect(removeBlocker(status({ state: 'LOCKED' }, role), id)).not.toBeNull()
      }),
    )
  })
})

describe('the journey strip', () => {
  it('marks done, now and next', () => {
    expect(stages('OPEN').map((s) => s.status)).toEqual(['now', 'next', 'next'])
    expect(stages('DRAWN').map((s) => s.status)).toEqual(['done', 'now', 'next'])
    expect(stages('LOCKED').map((s) => s.status)).toEqual(['done', 'done', 'now'])
  })
  it('says something useful for each stage', () => {
    expect(nextHint(status({ memberCount: 2, members: status().members.slice(0, 2) }))).toMatch(/invite/i)
    expect(nextHint(status())).toMatch(/1 person has no wishlist/)
    expect(nextHint(status({ members: status().members.map((m) => ({ ...m, hasWishlist: true })) }))).toMatch(/time to draw/i)
    expect(nextHint(status({ state: 'DRAWN' }))).toMatch(/remove a dropout/)
    expect(nextHint(status({ state: 'LOCKED' }))).toMatch(/locked/)
  })
  it('counts wishlists', () => {
    expect(wishlistProgress(status().members)).toEqual({ ready: 3, total: 4 })
  })
})

describe('the draw steps', () => {
  const run = (events: Parameters<typeof drawReducer>[1][], from: DrawStep = { kind: 'idle' }) => events.reduce(drawReducer, from)

  it('asks first, then works, then goes back to idle on success', () => {
    expect(run([{ type: 'ask' }]).kind).toBe('confirm')
    expect(run([{ type: 'ask' }, { type: 'go' }]).kind).toBe('working')
    expect(run([{ type: 'ask' }, { type: 'go' }, { type: 'done' }]).kind).toBe('idle')
  })
  it('does not draw without asking', () => {
    expect(run([{ type: 'go' }]).kind).toBe('idle')
  })
  it('keeps the blocked ids of an impossible draw', () => {
    const step = run([{ type: 'ask' }, { type: 'go' }, { type: 'failed', status: 422, code: 'DRAW_IMPOSSIBLE', blockedMemberIds: ['m_2'] }])
    expect(step).toEqual({ kind: 'impossible', blockedMemberIds: ['m_2'] })
    expect(run([{ type: 'ask' }], step).kind).toBe('confirm')
  })
  it('shows other failures as errors and ignores a failure when nothing was running', () => {
    expect(run([{ type: 'ask' }, { type: 'go' }, { type: 'failed', status: 409, code: 'VERSION_CONFLICT' }])).toEqual({ kind: 'error', status: 409, code: 'VERSION_CONFLICT' })
    expect(run([{ type: 'failed', status: 500, code: 'X' }]).kind).toBe('idle')
  })
  it('cannot be started twice while working', () => {
    expect(run([{ type: 'ask' }], { kind: 'working' }).kind).toBe('working')
  })
})

describe('the remove steps', () => {
  const run = (events: Parameters<typeof removeReducer>[1][], from: RemoveStep = { kind: 'idle' }) => events.reduce(removeReducer, from)

  it('asks, works and reports the counts', () => {
    const step = run([{ type: 'ask', memberId: 'm_2' }, { type: 'go' }, { type: 'done', name: 'Riya', counts: { changed: 1, preserved: 3 } }])
    expect(step).toEqual({ kind: 'done', name: 'Riya', counts: { changed: 1, preserved: 3 } })
  })
  it('reports an open-group removal without counts', () => {
    expect(run([{ type: 'ask', memberId: 'm_2' }, { type: 'go' }, { type: 'done', name: 'Riya' }])).toEqual({ kind: 'done', name: 'Riya' })
  })
  it('removes nobody without a confirmation, and ignores a second ask while working', () => {
    expect(run([{ type: 'go' }]).kind).toBe('idle')
    expect(run([{ type: 'ask', memberId: 'm_3' }], { kind: 'working', memberId: 'm_2' })).toEqual({ kind: 'working', memberId: 'm_2' })
  })
  it('can change its mind', () => {
    expect(run([{ type: 'ask', memberId: 'm_2' }, { type: 'cancel' }]).kind).toBe('idle')
  })
  it('keeps the failure for the right person', () => {
    expect(run([{ type: 'ask', memberId: 'm_2' }, { type: 'go' }, { type: 'failed', status: 409, code: 'LOCKED' }])).toEqual({
      kind: 'error',
      memberId: 'm_2',
      status: 409,
      code: 'LOCKED',
    })
  })
})

describe('repair counts in words', () => {
  it('uses counts only', () => {
    expect(describeRepair({ changed: 1, preserved: 3 })).toBe('1 person got a new match, 3 kept theirs.')
    expect(describeRepair({ changed: 2, preserved: 1 })).toBe('2 people got a new match, 1 kept theirs.')
    expect(describeRepair({ changed: 0, preserved: 4 })).toBe('Nobody needed a new match, 4 kept theirs.')
  })
})

describe('blocked names', () => {
  it('names known people and ignores ids that are not in the group', () => {
    expect(blockedNames(status(), ['m_2', 'm_zzz', 'm_3'])).toEqual(['Riya', 'Dev'])
  })
  it('tells two people with the same name apart', () => {
    const s = status({ members: [{ memberId: 'a', displayName: 'Riya', hasWishlist: true }, { memberId: 'b', displayName: 'Riya', hasWishlist: true }] })
    expect(blockedNames(s, ['a', 'b'])).toEqual(['Riya (1)', 'Riya (2)'])
  })
})

describe('checking the answers', () => {
  it('accepts a draw answer and keeps only the state and version', () => {
    expect(readDraw({ state: 'DRAWN', version: 6, extra: 'x' })).toEqual({ state: 'DRAWN', version: 6 })
    expect(readDraw({ state: 'OPEN', version: 6 })).toBeNull()
    expect(readDraw({ state: 'DRAWN', version: -1 })).toBeNull()
    expect(readDraw(null)).toBeNull()
  })
  it('accepts a remove answer and drops anything but the counts', () => {
    expect(readRemove({ removed: true, version: 7, repair: { changed: 1, preserved: 3, who: ['m_2'] }, assignments: {} })).toEqual({
      removed: true,
      version: 7,
      repair: { changed: 1, preserved: 3 },
    })
    expect(readRemove({ removed: true, version: 7 })).toEqual({ removed: true, version: 7 })
    expect(readRemove({ removed: false, version: 7 })).toBeNull()
    expect(readRemove({ removed: true, version: 7, repair: { changed: 'x', preserved: 1 } })).toBeNull()
    expect(readRemove('no')).toBeNull()
  })
  it('keeps only string ids from a failed draw, never more than a group can hold', () => {
    expect(readBlockedIds({ blockedMemberIds: ['m_1', 5, null, 'm_2'] })).toEqual(['m_1', 'm_2'])
    expect(readBlockedIds({})).toEqual([])
    expect(readBlockedIds(null)).toEqual([])
    expect(readBlockedIds({ blockedMemberIds: Array.from({ length: 99 }, (_, i) => `m_${i}`) })).toHaveLength(20)
  })
  it('never lets a pairing through the checks (property)', () => {
    fc.assert(
      fc.property(fc.dictionary(fc.string(), fc.jsonValue()), (extra) => {
        const out = readRemove({ ...extra, removed: true, version: 1 })
        expect(out).not.toBeNull()
        expect(Object.keys(out ?? {}).every((k) => ['removed', 'version', 'repair'].includes(k))).toBe(true)
      }),
    )
  })
})

describe('a failed draw through the API client', () => {
  const config: AppConfig = { apiUrl: 'https://api.example.test', region: 'ap-south-1', clientId: 'c' }
  afterEach(() => vi.unstubAllGlobals())
  const fail = (body: unknown) => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status: 422 })))

  it('carries the blocked ids of DRAW_IMPOSSIBLE and nothing else from the body', async () => {
    fail({ error: 'DRAW_IMPOSSIBLE', message: 'x', blockedMemberIds: ['m_1', 'm_2'], pairs: [['m_1', 'm_2']] })
    const err = await request(config, async () => 'T', () => {}, 'POST', '/groups/g/draw', {}).catch((e: unknown) => e)
    expect(err).toMatchObject({ status: 422, code: 'DRAW_IMPOSSIBLE', blockedMemberIds: ['m_1', 'm_2'] })
    expect(Object.keys(err as object).sort()).toEqual(['blockedMemberIds', 'code', 'name', 'status'])
  })

  it('ignores blockedMemberIds on any other error', async () => {
    fail({ error: 'TOO_FEW_MEMBERS', blockedMemberIds: ['m_1'] })
    const err = await request(config, async () => 'T', () => {}, 'POST', '/groups/g/draw', {}).catch((e: unknown) => e)
    expect(err).toMatchObject({ code: 'TOO_FEW_MEMBERS', blockedMemberIds: [] })
  })
})

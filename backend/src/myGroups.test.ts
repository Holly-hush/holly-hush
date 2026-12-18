import { createSeededRandomInt } from '@holly-hush/shared'
import { describe, expect, it } from 'vitest'
import { handler, type HttpApiEvent } from './handler.ts'
import { InMemoryGroupRepository } from './group/memoryRepository.ts'
import type { Deps } from './group/service.ts'

function makeEvent(method: string, path: string, sub: string | null, body?: unknown): HttpApiEvent {
  return {
    body: body === undefined ? undefined : JSON.stringify(body),
    requestContext: { http: { method, path }, ...(sub ? { authorizer: { jwt: { claims: { sub } } } } : {}) },
  }
}

function world() {
  const repo = new InMemoryGroupRepository()
  const deps: Deps = { repo, randomInt: createSeededRandomInt(5), now: () => new Date('2026-12-17T06:00:00Z') }
  const call = async (method: string, path: string, sub: string | null, body?: unknown) => {
    const res = await handler(makeEvent(method, path, sub, body), deps)
    return { status: res.statusCode, text: res.body, json: JSON.parse(res.body) as Record<string, any> }
  }
  return { repo, call }
}

const create = (call: ReturnType<typeof world>['call'], sub: string, name: string, exchangeDate: string, displayName = 'Asha') =>
  call('POST', '/groups', sub, { name, budgetInr: 500, exchangeDate, displayName })

describe('GET /groups (my groups)', () => {
  it('lists every group a person hosts and every group they were invited to', async () => {
    const { call } = world()
    const a = await create(call, 'sub-asha', 'Office', '2026-12-25')
    const b = await create(call, 'sub-asha', 'Family', '2026-12-31')
    const c = await create(call, 'sub-ravi', 'Friends', '2026-12-28', 'Ravi')
    const code = c.json['inviteCode'] as string
    expect((await call('POST', '/join', 'sub-asha', { inviteCode: code, displayName: 'Asha' })).status).toBe(200)

    const mine = await call('GET', '/groups', 'sub-asha')
    expect(mine.status).toBe(200)
    const groups = mine.json['groups'] as Record<string, any>[]
    // Newest exchange date first.
    expect(groups.map((g) => g['name'])).toEqual(['Family', 'Friends', 'Office'])
    expect(groups.map((g) => g['role'])).toEqual(['HOST', 'MEMBER', 'HOST'])
    expect(groups.find((g) => g['name'] === 'Friends')).toMatchObject({ hostName: 'Ravi', memberCount: 2, state: 'OPEN', exchangeDate: '2026-12-28' })
    expect(groups.map((g) => g['groupId']).sort()).toEqual([a.json['groupId'], b.json['groupId'], c.json['groupId']].sort())

    // Ravi sees only his own.
    const ravi = (await call('GET', '/groups', 'sub-ravi')).json['groups'] as Record<string, any>[]
    expect(ravi.map((g) => g['name'])).toEqual(['Friends'])
    expect(ravi[0]?.['role']).toBe('HOST')
  })

  it('is empty for someone in no group, and needs a token', async () => {
    const { call } = world()
    expect((await call('GET', '/groups', 'sub-nobody')).json).toEqual({ groups: [] })
    const noToken = await call('GET', '/groups', null)
    expect(noToken.status).toBe(401)
  })

  it('returns only the allowed fields: no sub, member ids, wishlist, assignment, invite or pairs', async () => {
    const { call } = world()
    const c = await create(call, 'sub-asha', 'Office', '2026-12-25')
    await call('PUT', `/groups/${c.json['groupId']}/me/wishlist`, 'sub-asha', { items: ['secret wish text'] })
    const res = await call('GET', '/groups', 'sub-asha')
    const row = (res.json['groups'] as Record<string, unknown>[])[0] as Record<string, unknown>
    expect(Object.keys(row).sort()).toEqual(['exchangeDate', 'groupId', 'hostName', 'memberCount', 'name', 'role', 'state'])
    for (const banned of ['sub-asha', 'secret wish text', 'assignment', 'inviteCode', 'memberId', 'giverName', 'receiverName']) {
      expect(res.text).not.toContain(banned)
    }
  })

  it('never lists a group where the person is no longer a member, even if the index still names it', async () => {
    const { repo, call } = world()
    const c = await create(call, 'sub-asha', 'Office', '2026-12-25')
    // The index says sub-eve is in this group, but she never joined.
    await repo.indexGroup('sub-eve', c.json['groupId'] as string)
    expect((await call('GET', '/groups', 'sub-eve')).json).toEqual({ groups: [] })
    // And the stale entry was cleaned up.
    expect(await repo.listIndexedGroupIds('sub-eve')).toEqual([])
  })

  it('drops an index entry for a group that no longer exists', async () => {
    const { repo, call } = world()
    await repo.indexGroup('sub-asha', 'g_gone')
    expect((await call('GET', '/groups', 'sub-asha')).json).toEqual({ groups: [] })
    expect(await repo.listIndexedGroupIds('sub-asha')).toEqual([])
  })

  it('finds a group made before the list existed once its member opens it', async () => {
    const { repo, call } = world()
    const c = await create(call, 'sub-asha', 'Office', '2026-12-25')
    await repo.unindexGroup('sub-asha', c.json['groupId'] as string) // as if created by the older code
    expect((await call('GET', '/groups', 'sub-asha')).json).toEqual({ groups: [] })
    expect((await call('GET', `/groups/${c.json['groupId']}`, 'sub-asha')).status).toBe(200)
    expect(((await call('GET', '/groups', 'sub-asha')).json['groups'] as unknown[]).length).toBe(1)
  })

  it('still creates and joins when the index write fails', async () => {
    const { repo, call } = world()
    repo.indexGroup = async () => {
      throw new Error('index down')
    }
    const c = await create(call, 'sub-asha', 'Office', '2026-12-25')
    expect(c.status).toBe(201)
    const j = await call('POST', '/join', 'sub-ravi', { inviteCode: c.json['inviteCode'], displayName: 'Ravi' })
    expect(j.status).toBe(200)
  })

  it('caps the list', async () => {
    const { call } = world()
    for (let i = 0; i < 53; i++) await create(call, 'sub-asha', `G${String(i).padStart(2, '0')}`, '2026-12-25')
    expect(((await call('GET', '/groups', 'sub-asha')).json['groups'] as unknown[]).length).toBe(50)
  })
})

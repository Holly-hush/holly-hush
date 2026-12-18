import { createSeededRandomInt } from '@holly-hush/shared'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { handler, type HttpApiEvent } from './handler.ts'
import { MAX_BODY_BYTES } from './groupRoutes.ts'
import { InMemoryGroupRepository } from './group/memoryRepository.ts'
import type { Deps } from './group/service.ts'

function makeEvent(method: string, path: string, sub: string | null, body?: unknown): HttpApiEvent {
  return {
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    requestContext: {
      http: { method, path },
      ...(sub ? { authorizer: { jwt: { claims: { sub } } } } : {}),
    },
  }
}

function world() {
  const repo = new InMemoryGroupRepository()
  const deps: Deps = { repo, randomInt: createSeededRandomInt(11), now: () => new Date('2026-12-17T06:00:00Z') }
  const call = async (method: string, path: string, sub: string | null, body?: unknown) => {
    const res = await handler(makeEvent(method, path, sub, body), deps)
    return { status: res.statusCode, text: res.body, json: JSON.parse(res.body) as Record<string, any> }
  }
  return { repo, call }
}

afterEach(() => vi.restoreAllMocks())

describe('participation routes through the handler', () => {
  it('runs create, invite, join, wishlist and status end to end, then the draw side takes over', async () => {
    const { call } = world()
    const created = await call('POST', '/groups', 'sub-host', {
      name: 'Winter Santa 2026',
      budgetInr: 500,
      exchangeDate: '2026-12-25',
      displayName: 'Asha',
    })
    expect(created.status).toBe(201)
    const { groupId, inviteCode } = created.json as { groupId: string; inviteCode: string }
    expect(created.json['version']).toBe(1)

    const second = await call('POST', '/groups/' + groupId + '/invite', 'sub-host')
    expect(second.status).toBe(201)
    const live = second.json['inviteCode'] as string

    expect((await call('POST', '/join', 'sub-2', { inviteCode, displayName: 'Priya' })).json['error']).toBe('INVITE_INVALID')
    const joined2 = await call('POST', '/join', 'sub-2', { inviteCode: live, displayName: 'Priya' })
    expect(joined2.status).toBe(200)
    expect(Object.keys(joined2.json).sort()).toEqual(['groupId', 'memberId'])
    expect((await call('POST', '/join', 'sub-3', { inviteCode: live, displayName: 'Ravi' })).status).toBe(200)

    const saved = await call('PUT', `/groups/${groupId}/me/wishlist`, 'sub-2', { items: ['Coffee mug'] })
    expect(saved).toMatchObject({ status: 200, json: { items: ['Coffee mug'] } })
    expect((await call('GET', `/groups/${groupId}/me/wishlist`, 'sub-2')).json['items']).toEqual(['Coffee mug'])

    const status = await call('GET', `/groups/${groupId}`, 'sub-2')
    expect(status.status).toBe(200)
    expect(status.json['version']).toBe(3)
    expect(status.json['memberCount']).toBe(3)
    expect(status.text).not.toMatch(/Coffee mug|sub-|"sub"/)

    // M5 routes use what M4 created: draw with the version the status showed.
    const drawn = await call('POST', `/groups/${groupId}/draw`, 'sub-host', { expectedVersion: 3 })
    expect(drawn.json).toEqual({ state: 'DRAWN', version: 4 })
    expect((await call('PUT', `/groups/${groupId}/me/wishlist`, 'sub-2', { items: ['late'] })).json['error']).toBe('WRONG_STATE')
  })

  it('an outsider gets 403 on status, wishlist and invite, and 404 for a group that does not exist', async () => {
    const { call } = world()
    const { json } = await call('POST', '/groups', 'sub-host', {
      name: 'G',
      budgetInr: 1,
      exchangeDate: '2026-12-25',
      displayName: 'A',
    })
    const id = json['groupId'] as string
    for (const [method, path, body] of [
      ['GET', `/groups/${id}`, undefined],
      ['GET', `/groups/${id}/me/wishlist`, undefined],
      ['PUT', `/groups/${id}/me/wishlist`, { items: [] }],
      ['POST', `/groups/${id}/invite`, undefined],
    ] as const) {
      const res = await call(method, path, 'outsider', body)
      expect(res.status).toBe(403)
      expect(res.json['error']).toBe('NOT_A_MEMBER')
    }
    expect((await call('GET', '/groups/g_nope', 'sub-host')).status).toBe(404)
  })

  it('treats a request with no verified claims as UNAUTHENTICATED (401)', async () => {
    const { call } = world()
    for (const [method, path, body] of [
      ['POST', '/groups', { name: 'G', budgetInr: 1, exchangeDate: '2026-12-25', displayName: 'A' }],
      ['POST', '/join', { inviteCode: 'ABCD-EFGH-JK2M', displayName: 'A' }],
      ['GET', '/groups/g1', undefined],
    ] as const) {
      const res = await call(method, path, null, body)
      expect(res.status).toBe(401)
      expect(res.json['error']).toBe('UNAUTHENTICATED')
    }
  })

  it('ignores any identity in the body or URL: the sub comes only from the claims', async () => {
    const { call } = world()
    const created = await call('POST', '/groups', 'sub-host', {
      name: 'G',
      budgetInr: 1,
      exchangeDate: '2026-12-25',
      displayName: 'A',
      sub: 'sub-evil',
      memberId: 'm_forged',
      hostMemberId: 'm_forged',
    })
    const id = created.json['groupId'] as string
    expect((await call('GET', `/groups/${id}`, 'sub-evil')).status).toBe(403)
    const status = await call('GET', `/groups/${id}`, 'sub-host')
    expect(status.json['me'].memberId).not.toBe('m_forged')
    expect(status.json['me'].role).toBe('HOST')
  })

  it('rejects malformed, oversized and non-object bodies with 422', async () => {
    const { call } = world()
    expect((await call('POST', '/groups', 'sub-host', '{not json')).status).toBe(422)
    expect((await call('POST', '/groups', 'sub-host', '[1,2]')).status).toBe(422)
    expect((await call('POST', '/join', 'sub-host', 'x'.repeat(MAX_BODY_BYTES + 1))).status).toBe(422)
    expect((await call('POST', '/groups', 'sub-host', {})).json['error']).toBe('VALIDATION_FAILED')
  })

  it('an unexpected failure returns a fixed 500, logs only the error type, and leaks no wishlist', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {})
    const broken: Deps = {
      repo: {
        create: async () => {},
        createWithInvite: async () => {
          throw new Error('wishlist: secret-gift-idea for m1')
        },
        findInvite: async () => null,
        rotateInvite: async () => ({ ok: false }),
        removeMember: async () => ({ ok: false, reason: 'STALE' }),
        get: async () => null,
        commit: async () => ({ ok: false, reason: 'STALE' }),
        readRecipient: async () => null,
        inspectDraw: async () => null,
        readPairs: async () => null,
        indexGroup: async () => {},
        unindexGroup: async () => {},
        listIndexedGroupIds: async () => [],
        getMany: async () => [],
      },
    }
    const res = await handler(
      makeEvent('POST', '/groups', 'sub-host', { name: 'G', budgetInr: 1, exchangeDate: '2026-12-25', displayName: 'A' }),
      broken,
    )
    expect(res.statusCode).toBe(500)
    expect(JSON.parse(res.body)).toEqual({ error: 'INTERNAL_ERROR', message: 'Something went wrong' })
    expect(err).toHaveBeenCalledWith('unexpected error', 'Error')
    expect(JSON.stringify(err.mock.calls)).not.toMatch(/secret-gift-idea|m1/)
  })

  it('does not serve group routes with the wrong method', async () => {
    const { call } = world()
    expect((await call('DELETE', '/groups/g1', 'sub-host')).status).toBe(404)
    expect((await call('GET', '/join', 'sub-host')).status).toBe(404)
    expect((await call('PUT', '/groups', 'sub-host', {})).status).toBe(404)
  })
})

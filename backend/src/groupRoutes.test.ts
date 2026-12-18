import { checkInvariants, createSeededRandomInt } from '@holly-hush/shared'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { handler, type HttpApiEvent } from './handler.ts'
import { MAX_BODY_BYTES } from './groupRoutes.ts'
import { InMemoryGroupRepository } from './group/memoryRepository.ts'
import type { Deps } from './group/service.ts'
import { openGroup } from './group/testkit.ts'

function makeEvent(method: string, path: string, sub: string | null, body?: unknown): HttpApiEvent {
  return {
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    requestContext: {
      http: { method, path },
      ...(sub ? { authorizer: { jwt: { claims: { sub } } } } : {}),
    },
  }
}

async function world(count = 5, patch = {}) {
  const repo = new InMemoryGroupRepository()
  await repo.create(openGroup(count, patch))
  const deps: Deps = { repo, randomInt: createSeededRandomInt(3) }
  const call = async (method: string, path: string, sub: string | null, body?: unknown) => {
    const res = await handler(makeEvent(method, path, sub, body), deps)
    return { status: res.statusCode, text: res.body, json: JSON.parse(res.body) as Record<string, unknown> }
  }
  return { repo, call }
}

afterEach(() => vi.restoreAllMocks())

describe('group routes through the handler', () => {
  it('runs the whole core flow: exclusions, draw, reveal, lock', async () => {
    const { call } = await world(5)
    const ex = await call('PUT', '/groups/g1/exclusions', 'sub-0', { expectedVersion: 4, blocks: [{ memberAId: 'm1', memberBId: 'm2' }] })
    expect(ex.status).toBe(200)
    expect(ex.json['version']).toBe(5)

    const drawn = await call('POST', '/groups/g1/draw', 'sub-0', { expectedVersion: 5 })
    expect(drawn.status).toBe(200)
    expect(drawn.json).toEqual({ state: 'DRAWN', version: 6 })

    const noConfirm = await call('POST', '/groups/g1/reveal', 'sub-1', {})
    expect(noConfirm.status).toBe(409)
    expect(noConfirm.json['error']).toBe('LOCK_CONFIRMATION_REQUIRED')

    const names = new Map<string, string>()
    for (let i = 0; i < 5; i++) {
      const res = await call('POST', '/groups/g1/reveal', `sub-${i}`, i === 0 ? { confirmLock: true } : undefined)
      expect(res.status).toBe(200)
      expect(Object.keys(res.json).sort()).toEqual(['receiverName', 'state', 'wishlist'])
      names.set(`m${i}`, `m${String(res.json['receiverName']).replace('Person ', '')}`)
    }
    const report = checkInvariants({
      members: [...names.keys()],
      blocked: [['m1', 'm2']],
      assignment: names,
    })
    expect(report.ok).toBe(true)
  })

  it('no response and no log line contains a token sub, and draw returns no member ids', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const err = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { call } = await world(4)
    const texts: string[] = []
    texts.push((await call('POST', '/groups/g1/draw', 'sub-0', { expectedVersion: 4 })).text)
    texts.push((await call('POST', '/groups/g1/draw', 'sub-0', { expectedVersion: 4 })).text)
    texts.push((await call('POST', '/groups/g1/reveal', 'sub-2', { confirmLock: true })).text)
    texts.push((await call('POST', '/groups/g1/reveal', 'stranger', { confirmLock: true })).text)
    const all = texts.join('\n')
    expect(all).not.toMatch(/sub-\d|stranger/)
    expect(texts[0]).not.toMatch(/m\d/)
    expect(log).not.toHaveBeenCalled()
    expect(err).not.toHaveBeenCalled()
  })

  it('a missing token is UNAUTHENTICATED, in our error shape', async () => {
    const { call } = await world()
    const res = await call('POST', '/groups/g1/draw', null, { expectedVersion: 4 })
    expect(res.status).toBe(401)
    expect(res.json['error']).toBe('UNAUTHENTICATED')
  })

  it('maps errors to the contract statuses', async () => {
    const { call } = await world(5)
    expect((await call('POST', '/groups/g1/draw', 'sub-3', { expectedVersion: 4 })).status).toBe(403)
    expect((await call('POST', '/groups/g1/draw', 'sub-0', { expectedVersion: 1 })).json['error']).toBe('VERSION_CONFLICT')
    expect((await call('POST', '/groups/zzz/draw', 'sub-0', { expectedVersion: 4 })).status).toBe(404)
    expect((await call('POST', '/groups/g1/reveal', 'sub-1', { confirmLock: true })).json['error']).toBe('WRONG_STATE')
  })

  it('DRAW_IMPOSSIBLE returns blockedMemberIds and nothing else about the draw', async () => {
    const blocks = [
      { memberAId: 'm1', memberBId: 'm0' },
      { memberAId: 'm1', memberBId: 'm2' },
      { memberAId: 'm1', memberBId: 'm3' },
    ]
    const { call } = await world(4, { blocks })
    const res = await call('POST', '/groups/g1/draw', 'sub-0', { expectedVersion: 4 })
    expect(res.status).toBe(422)
    expect(res.json['error']).toBe('DRAW_IMPOSSIBLE')
    expect(res.json['blockedMemberIds']).toContain('m1')
    expect(Object.keys(res.json).sort()).toEqual(['blockedMemberIds', 'error', 'message'])
  })

  it('rejects a body that is not a JSON object, or is too big, with VALIDATION_FAILED', async () => {
    const { call } = await world()
    for (const bad of ['{not json', '[1,2]', '"text"', 'null', 'x'.repeat(MAX_BODY_BYTES + 1)]) {
      const res = await call('POST', '/groups/g1/draw', 'sub-0', bad)
      expect(res.status).toBe(422)
      expect(res.json['error']).toBe('VALIDATION_FAILED')
    }
  })

  it('does not match odd paths or methods', async () => {
    const { call } = await world()
    for (const [method, path] of [
      ['GET', '/groups/g1/draw'],
      ['POST', '/groups/g1/exclusions'],
      ['POST', '/groups//draw'],
      ['POST', '/groups/g1/draw/extra'],
      ['POST', '/groups/g 1/draw'],
    ] as const) {
      expect((await call(method, path, 'sub-0', { expectedVersion: 4 })).status).toBe(404)
    }
  })

  it('an unexpected failure returns a fixed 500 and logs only the error type', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {})
    const broken: Deps = {
      repo: {
        create: async () => {},
        createWithInvite: async () => {},
        findInvite: async () => null,
        rotateInvite: async () => ({ ok: false }),
        get: async () => {
          throw new Error('secret m1 gives to m2')
        },
        commit: async () => ({ ok: false, reason: 'STALE' }),
        removeMember: async () => ({ ok: false, reason: 'STALE' }),
        readRecipient: async () => null,
        inspectDraw: async () => null,
        readPairs: async () => null,
        indexGroup: async () => {},
        unindexGroup: async () => {},
        listIndexedGroupIds: async () => [],
        getMany: async () => [],
      },
    }
    const res = await handler(makeEvent('POST', '/groups/g1/draw', 'sub-0', { expectedVersion: 4 }), broken)
    expect(res.statusCode).toBe(500)
    expect(res.body).not.toMatch(/secret|m1|m2/)
    expect(err).toHaveBeenCalledWith('unexpected error', 'Error')
  })

  it('draw, then draw again at the same time, never leaves two draws', async () => {
    const { repo, call } = await world(6)
    const [a, b] = await Promise.all([
      call('POST', '/groups/g1/draw', 'sub-0', { expectedVersion: 4 }),
      call('POST', '/groups/g1/draw', 'sub-0', { expectedVersion: 4 }),
    ])
    expect([a.status, b.status].sort()).toEqual([200, 409])
    expect((await repo.get('g1'))?.version).toBe(5)
  })
})

describe('remove route through the handler', () => {
  it('a drawn group: the host removes a member, only counts come back, and wrong methods are not served', async () => {
    const { call } = await world(6)
    await call('POST', '/groups/g1/draw', 'sub-0', { expectedVersion: 4 })
    const res = await call('POST', '/groups/g1/members/m3/remove', 'sub-0', { expectedVersion: 5 })
    expect(res.status).toBe(200)
    expect(Object.keys(res.json).sort()).toEqual(['removed', 'repair', 'version'])
    expect(res.text).not.toMatch(/m\d|sub-/)
    expect((await call('GET', '/groups/g1/members/m3/remove', 'sub-0')).status).toBe(404)
    expect((await call('POST', '/groups/g1/members//remove', 'sub-0', { expectedVersion: 5 })).status).toBe(404)
    expect((await call('POST', '/groups/g1/members/m4/remove', null, { expectedVersion: 6 })).status).toBe(401)
  })

  it('maps the removal errors to the contract statuses', async () => {
    const { call } = await world(5)
    expect((await call('POST', '/groups/g1/members/m0/remove', 'sub-0', { expectedVersion: 4 })).json['error']).toBe('HOST_CANNOT_LEAVE')
    expect((await call('POST', '/groups/g1/members/m2/remove', 'sub-3', { expectedVersion: 4 })).status).toBe(403)
    expect((await call('POST', '/groups/g1/members/zzz/remove', 'sub-0', { expectedVersion: 4 })).status).toBe(404)
    await call('POST', '/groups/g1/draw', 'sub-0', { expectedVersion: 4 })
    await call('POST', '/groups/g1/reveal', 'sub-1', { confirmLock: true })
    const locked = await call('POST', '/groups/g1/members/m2/remove', 'sub-0', { expectedVersion: 5 })
    expect(locked.status).toBe(409)
    expect(locked.json['error']).toBe('LOCKED')
  })
})
describe('GET /groups/{id}/integrity through the handler', () => {
  it('answers a member with flags and counts, and refuses the rest with the contract errors', async () => {
    const { call } = await world(5)
    expect((await call('GET', '/groups/g1/integrity', 'sub-1')).json['error']).toBe('WRONG_STATE')
    await call('POST', '/groups/g1/draw', 'sub-0', { expectedVersion: 4 })
    const ok = await call('GET', '/groups/g1/integrity', 'sub-1')
    expect(ok.status).toBe(200)
    expect(ok.json).toEqual({
      state: 'DRAWN',
      ok: true,
      checks: { everyoneGivesOnce: true, everyoneReceivesOnce: true, noSelfPair: true, noBlockedPair: true },
      memberCount: 5,
      assignmentCount: 5,
    })
    expect(ok.text).not.toMatch(/sub-|m\d/)
    expect((await call('GET', '/groups/g1/integrity', 'stranger')).status).toBe(403)
    expect((await call('GET', '/groups/nope/integrity', 'sub-1')).status).toBe(404)
    expect((await call('GET', '/groups/g1/integrity', null)).status).toBe(401)
    // Only GET reads it.
    expect((await call('POST', '/groups/g1/integrity', 'sub-1', {})).status).toBe(404)
  })
})

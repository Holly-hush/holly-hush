import { createSeededRandomInt } from '@holly-hush/shared'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { handler, type HttpApiEvent } from './handler.ts'
import { InMemoryGroupRepository } from './group/memoryRepository.ts'
import type { Deps } from './group/service.ts'
import { openGroup } from './group/testkit.ts'

const event = (method: string, path: string, sub: string | null, body?: unknown): HttpApiEvent => ({
  body: body === undefined ? undefined : JSON.stringify(body),
  requestContext: { http: { method, path }, ...(sub ? { authorizer: { jwt: { claims: { sub } } } } : {}) },
})

async function world(count = 4) {
  const repo = new InMemoryGroupRepository()
  await repo.create(openGroup(count))
  const clock = { now: new Date('2026-12-25T10:00:00+05:30') }
  const deps: Deps = { repo, randomInt: createSeededRandomInt(5), now: () => clock.now }
  const call = async (method: string, path: string, sub: string | null, body?: unknown) => {
    const res = await handler(event(method, path, sub, body), deps)
    return { status: res.statusCode, text: res.body, json: JSON.parse(res.body) as Record<string, any> }
  }
  return { call, clock }
}

afterEach(() => vi.restoreAllMocks())

describe('the final reveal through the handler', () => {
  it('runs the whole flow: draw, lock, tick everyone, then the board', async () => {
    const { call } = await world(4)
    expect((await call('POST', '/groups/g1/draw', 'sub-0', { expectedVersion: 4 })).status).toBe(200)
    expect((await call('POST', '/groups/g1/reveal', 'sub-1', { confirmLock: true })).status).toBe(200)

    for (let i = 0; i < 3; i++) {
      const res = await call('PUT', '/groups/g1/me/ready', `sub-${i}`, { ready: true })
      expect(res.status).toBe(200)
      expect(Object.keys(res.json).sort()).toEqual(['memberCount', 'pairsOpen', 'ready', 'readyCount', 'version'])
      expect(res.json['pairsOpen']).toBe(false)
    }
    expect((await call('GET', '/groups/g1/pairs', 'sub-0')).json['error']).toBe('WRONG_STATE')

    const last = await call('PUT', '/groups/g1/me/ready', 'sub-3', { ready: true })
    expect(last.json).toMatchObject({ readyCount: 4, memberCount: 4, pairsOpen: true })

    const board = await call('GET', '/groups/g1/pairs', 'sub-2')
    expect(board.status).toBe(200)
    expect(Object.keys(board.json)).toEqual(['pairs'])
    expect(board.json['pairs']).toHaveLength(4)
    expect(board.text).not.toMatch(/sub-|"m\d"|memberId|wishlist/)
  })

  it('maps the errors to the contract statuses', async () => {
    const { call, clock } = await world(4)
    await call('POST', '/groups/g1/draw', 'sub-0', { expectedVersion: 4 })
    expect((await call('PUT', '/groups/g1/me/ready', 'sub-0', { ready: true })).json['error']).toBe('WRONG_STATE') // not locked yet
    await call('POST', '/groups/g1/reveal', 'sub-1', { confirmLock: true })

    clock.now = new Date('2026-12-24T12:00:00Z')
    const early = await call('PUT', '/groups/g1/me/ready', 'sub-0', { ready: true })
    expect([early.status, early.json['error']]).toEqual([409, 'REVEAL_DAY_NOT_REACHED'])

    clock.now = new Date('2026-12-25T10:00:00+05:30')
    const stranger = await call('PUT', '/groups/g1/me/ready', 'sub-99', { ready: true })
    expect([stranger.status, stranger.json['error']]).toEqual([403, 'NOT_A_MEMBER'])
    const bad = await call('PUT', '/groups/g1/me/ready', 'sub-0', { ready: 'yes' })
    expect([bad.status, bad.json['error']]).toEqual([422, 'VALIDATION_FAILED'])
    const noBody = await call('PUT', '/groups/g1/me/ready', 'sub-0')
    expect([noBody.status, noBody.json['error']]).toEqual([422, 'VALIDATION_FAILED'])
    expect((await call('PUT', '/groups/g1/me/ready', null, { ready: true })).status).toBe(401)
    expect((await call('GET', '/groups/g1/pairs', 'sub-99')).status).toBe(403)
    expect((await call('GET', '/groups/nope/pairs', 'sub-0')).status).toBe(404)
  })

  it('does not serve the wrong methods or odd paths', async () => {
    const { call } = await world(4)
    for (const [m, p] of [
      ['GET', '/groups/g1/me/ready'],
      ['POST', '/groups/g1/me/ready'],
      ['PUT', '/groups/g1/pairs'],
      ['POST', '/groups/g1/pairs'],
      ['GET', '/groups/g1/pairs/extra'],
      ['PUT', '/groups//me/ready'],
    ] as const) {
      expect((await call(m, p, 'sub-0', { ready: true })).status, `${m} ${p}`).toBe(404)
    }
  })

  it('the board opens by itself after the wait, and the status says so, with no one ticked', async () => {
    const { call, clock } = await world(4)
    await call('POST', '/groups/g1/draw', 'sub-0', { expectedVersion: 4 })
    await call('POST', '/groups/g1/reveal', 'sub-1', { confirmLock: true })
    clock.now = new Date('2026-12-28T00:00:00+05:30')
    const status = await call('GET', '/groups/g1', 'sub-2')
    expect(status.json['reveal']).toMatchObject({ pairsOpen: true, readyCount: 0 })
    expect((await call('GET', '/groups/g1/pairs', 'sub-2')).json['pairs']).toHaveLength(4)
  })

  it('logs nothing while the board is read', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((l) => vi.spyOn(console, l).mockImplementation(() => {}))
    const { call, clock } = await world(4)
    await call('POST', '/groups/g1/draw', 'sub-0', { expectedVersion: 4 })
    await call('POST', '/groups/g1/reveal', 'sub-1', { confirmLock: true })
    clock.now = new Date('2026-12-28T00:00:00+05:30')
    await call('GET', '/groups/g1/pairs', 'sub-0')
    for (const s of spies) expect(s).not.toHaveBeenCalled()
  })
})

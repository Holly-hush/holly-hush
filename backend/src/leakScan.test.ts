import { createSeededRandomInt } from '@holly-hush/shared'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { InMemoryGroupRepository } from './group/memoryRepository.ts'
import type { Deps } from './group/service.ts'
import { handler, type HttpApiEvent } from './handler.ts'

/**
 * M7 leak scan. Runs whole groups through the real handler (every route, success and failure),
 * records every response and every console line, and then checks:
 *  - nobody's `sub`, no assignment, no pairing appears anywhere it should not,
 *  - every response has exactly the keys the contract names (an allow-list, not a deny-list),
 *  - each wishlist appears only to its owner and, after the lock, to exactly one other person: their giver,
 *  - an unexpected internal error returns a fixed body and logs only the error's type.
 * The same checks can be pointed at the deployed API once it exists; this is the in-memory version.
 */

interface Seen {
  label: string
  method: string
  path: string
  caller: string | null
  status: number
  text: string
  json: Record<string, unknown>
}

const NOW = new Date('2026-12-17T06:00:00Z')
const seen: Seen[] = []
let logs: string[] = []

function makeEvent(method: string, path: string, sub: string | null, body?: unknown): HttpApiEvent {
  return {
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    requestContext: {
      http: { method, path },
      ...(sub ? { authorizer: { jwt: { claims: { sub } } } } : {}),
    },
  }
}

function world(deps?: Deps) {
  const repo = new InMemoryGroupRepository()
  const live: Deps = deps ?? { repo, randomInt: createSeededRandomInt(5), now: () => NOW }
  const call = async (label: string, method: string, path: string, sub: string | null, body?: unknown) => {
    const res = await handler(makeEvent(method, path, sub, body), live)
    const entry: Seen = { label, method, path, caller: sub, status: res.statusCode, text: res.body, json: JSON.parse(res.body) as Record<string, unknown> }
    seen.push(entry)
    return entry
  }
  return { repo, call }
}

beforeEach(() => {
  seen.length = 0
  logs = []
  for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) {
    vi.spyOn(console, level).mockImplementation((...args: unknown[]) => {
      logs.push(args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '))
    })
  }
})
afterEach(() => vi.restoreAllMocks())

const NAMES = ['Asha', 'Priya', 'Ravi', 'Meera', 'Kabir', 'Isha'] as const
const subOf = (name: string) => `sub-${name.toLowerCase()}`
const tokensOf = (name: string) => [`WISH-${name.toUpperCase()}-alpha`, `WISH-${name.toUpperCase()}-beta`]

/** A full group of six: create, invite, join, wishlists, status, exclusions, draw, reveal, plus refused requests. */
async function groupOfSix(call: ReturnType<typeof world>['call']) {
  const created = await call('create', 'POST', '/groups', subOf('Asha'), {
    name: 'Winter Santa 2026',
    budgetInr: 500,
    exchangeDate: '2026-12-25',
    displayName: 'Asha',
  })
  const groupId = created.json['groupId'] as string
  const rotated = await call('invite', 'POST', `/groups/${groupId}/invite`, subOf('Asha'))
  const code = rotated.json['inviteCode'] as string
  const ids: Record<string, string> = {}
  for (const name of NAMES.slice(1)) {
    const out = await call('join', 'POST', '/join', subOf(name), { inviteCode: code, displayName: name })
    ids[name] = out.json['memberId'] as string
  }
  const hostStatus = await call('status', 'GET', `/groups/${groupId}`, subOf('Asha'))
  ids['Asha'] = (hostStatus.json['me'] as { memberId: string }).memberId
  for (const name of NAMES) await call('wishlist-put', 'PUT', `/groups/${groupId}/me/wishlist`, subOf(name), { items: tokensOf(name) })
  for (const name of NAMES) {
    await call('wishlist-get', 'GET', `/groups/${groupId}/me/wishlist`, subOf(name))
    await call('status', 'GET', `/groups/${groupId}`, subOf(name))
  }
  const version = (await call('status', 'GET', `/groups/${groupId}`, subOf('Asha'))).json['version'] as number
  const excl = await call('exclusions', 'PUT', `/groups/${groupId}/exclusions`, subOf('Asha'), {
    expectedVersion: version,
    blocks: [{ memberAId: ids['Priya'], memberBId: ids['Ravi'] }],
  })
  const drawn = await call('draw', 'POST', `/groups/${groupId}/draw`, subOf('Asha'), { expectedVersion: excl.json['version'] })
  for (const name of NAMES) await call('status', 'GET', `/groups/${groupId}`, subOf(name))
  // Refused requests: every one of these is a response too.
  await call('refused', 'GET', `/groups/${groupId}`, 'sub-outsider')
  await call('refused', 'GET', `/groups/${groupId}/me/wishlist`, 'sub-outsider')
  await call('refused', 'POST', `/groups/${groupId}/reveal`, 'sub-outsider', { confirmLock: true })
  await call('refused', 'POST', `/groups/${groupId}/draw`, 'sub-outsider', { expectedVersion: 1 })
  await call('refused', 'POST', `/groups/${groupId}/draw`, subOf('Priya'), { expectedVersion: drawn.json['version'] })
  await call('refused', 'POST', `/groups/${groupId}/members/${ids['Ravi']}/remove`, subOf('Priya'), { expectedVersion: drawn.json['version'] })
  await call('refused', 'PUT', `/groups/${groupId}/me/wishlist`, subOf('Priya'), { items: ['too late'] })
  await call('refused', 'POST', `/groups/${groupId}/reveal`, subOf('Priya'), {})
  await call('refused', 'POST', '/join', subOf('Priya'), { inviteCode: code, displayName: 'again' })
  await call('refused', 'POST', '/join', 'sub-late', { inviteCode: 'AAAA-AAAA-AAAA', displayName: 'Late' })
  await call('refused', 'GET', '/groups/g_doesnotexist', subOf('Asha'))
  await call('refused', 'POST', `/groups/${groupId}/draw`, subOf('Asha'), '{ not json')
  await call('refused', 'POST', `/groups/${groupId}/draw`, subOf('Asha'), 'x'.repeat(20_000))
  await call('refused', 'GET', `/groups/${groupId}`, null)
  for (const name of NAMES) await call('reveal', 'POST', `/groups/${groupId}/reveal`, subOf(name), { confirmLock: true })
  for (const name of NAMES) await call('reveal', 'POST', `/groups/${groupId}/reveal`, subOf(name), {})
  await call('refused', 'POST', `/groups/${groupId}/members/${ids['Ravi']}/remove`, subOf('Asha'), { expectedVersion: 99 })
  await call('refused', 'PUT', `/groups/${groupId}/exclusions`, subOf('Asha'), { expectedVersion: 99, blocks: [] })
  return { groupId, ids, code }
}

/** A group of five: drawn, then one person removed and the draw repaired, then everyone reveals. */
async function groupWithRepair(call: ReturnType<typeof world>['call']) {
  const created = await call('create', 'POST', '/groups', 'sub-h2', { name: 'Second', budgetInr: 300, exchangeDate: '2026-12-24', displayName: 'Hana' })
  const groupId = created.json['groupId'] as string
  const code = created.json['inviteCode'] as string
  const ids: Record<string, string> = {}
  for (const name of ['Jo', 'Kim', 'Lee', 'Max']) {
    const out = await call('join', 'POST', '/join', `sub-${name.toLowerCase()}2`, { inviteCode: code, displayName: name })
    ids[name] = out.json['memberId'] as string
  }
  const status = await call('status', 'GET', `/groups/${groupId}`, 'sub-h2')
  const drawn = await call('draw', 'POST', `/groups/${groupId}/draw`, 'sub-h2', { expectedVersion: status.json['version'] })
  const removed = await call('remove', 'POST', `/groups/${groupId}/members/${ids['Lee']}/remove`, 'sub-h2', { expectedVersion: drawn.json['version'] })
  for (const sub of ['sub-h2', 'sub-jo2', 'sub-kim2', 'sub-max2']) await call('status', 'GET', `/groups/${groupId}`, sub)
  await call('refused', 'GET', `/groups/${groupId}`, 'sub-lee2') // the removed person is now an outsider
  for (const sub of ['sub-h2', 'sub-jo2', 'sub-kim2', 'sub-max2']) await call('reveal', 'POST', `/groups/${groupId}/reveal`, sub, { confirmLock: true })
  return { groupId, removed }
}

// ---------------------------------------------------------------------------------------------

const keysOf = (value: unknown, out = new Set<string>()): Set<string> => {
  if (Array.isArray(value)) value.forEach((v) => keysOf(v, out))
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      out.add(k)
      keysOf(v, out)
    }
  }
  return out
}
const sorted = (o: object) => Object.keys(o).sort()
const FORBIDDEN_KEYS = ['sub', 'assignment', 'giver', 'giverId', 'recipient', 'recipientId', 'receiverId', 'inviteHash', 'token']
const ERROR_KEYS = [['error', 'message']]

describe('leak scan: a full six-person group and a group with a repair, through every route', () => {
  it('no response carries a sub, an assignment key, or a pairing key, and only reveals carry a recipient name', async () => {
    const { call } = world()
    await groupOfSix(call)
    await groupWithRepair(call)
    expect(seen.length).toBeGreaterThan(70)
    for (const r of seen) {
      expect(r.text, `${r.label} ${r.method} ${r.path}`).not.toMatch(/sub-/)
      const keys = keysOf(r.json)
      for (const forbidden of FORBIDDEN_KEYS) expect(keys.has(forbidden), `${r.label}: key ${forbidden}`).toBe(false)
      const isReveal = r.path.endsWith('/reveal') && r.status === 200
      expect(keys.has('receiverName'), `${r.label} ${r.path}: receiverName outside a reveal`).toBe(isReveal)
    }
  })

  it('every response has exactly the keys the contract names', async () => {
    const { call } = world()
    await groupOfSix(call)
    await groupWithRepair(call)
    for (const r of seen) {
      const tag = `${r.label} ${r.method} ${r.path} ${r.status}`
      if (r.status >= 400) {
        expect(ERROR_KEYS.map((k) => k.join())).toContain(sorted(r.json).join()) // a draw-impossible error would add ids; none occurs here
        continue
      }
      if (r.method === 'POST' && r.path === '/groups') expect(sorted(r.json), tag).toEqual(['groupId', 'inviteCode', 'inviteExpiresAt', 'state', 'version'])
      else if (r.path.endsWith('/invite')) expect(sorted(r.json), tag).toEqual(['inviteCode', 'inviteExpiresAt'])
      else if (r.path === '/join') expect(sorted(r.json), tag).toEqual(['groupId', 'memberId'])
      else if (r.path.endsWith('/me/wishlist')) expect(sorted(r.json), tag).toEqual(['items'])
      else if (r.path.endsWith('/exclusions')) expect(sorted(r.json), tag).toEqual(['blocks', 'version'])
      else if (r.path.endsWith('/draw')) expect(sorted(r.json), tag).toEqual(['state', 'version'])
      else if (r.path.endsWith('/reveal')) expect(sorted(r.json), tag).toEqual(['receiverName', 'state', 'wishlist'])
      else if (r.path.endsWith('/remove')) {
        expect(['removed', 'repair', 'version'].filter((k) => k in r.json).sort(), tag).toEqual(sorted(r.json))
        if ('repair' in r.json) expect(sorted(r.json['repair'] as object), tag).toEqual(['changed', 'preserved'])
      } else {
        // group status
        const status = r.json as { members: object[]; me: object; blocks?: object[] }
        const isHost = (status.me as { role: string }).role === 'HOST'
        const expected = ['budgetInr', 'exchangeDate', 'groupId', 'me', 'memberCount', 'members', 'name', 'state', 'version', ...(isHost ? ['blocks'] : [])].sort()
        expect(sorted(r.json), tag).toEqual(expected)
        for (const m of status.members) expect(sorted(m), tag).toEqual(['displayName', 'hasWishlist', 'memberId'])
        expect(sorted(status.me), tag).toEqual(['hasWishlist', 'matchUpdated', 'memberId', 'role'])
        for (const b of status.blocks ?? []) expect(sorted(b), tag).toEqual(['memberAId', 'memberBId'])
      }
    }
  })

  it('each wishlist reaches its owner and, after the lock, only that owner\'s giver; each person is someone\'s recipient exactly once', async () => {
    const { call } = world()
    await groupOfSix(call)
    for (const name of NAMES) {
      const where = seen.filter((r) => tokensOf(name).some((t) => r.text.includes(t)))
      const allowed = where.every(
        (r) =>
          (r.path.endsWith('/me/wishlist') && r.caller === subOf(name)) || // the owner's own list
          (r.path.endsWith('/reveal') && r.status === 200), // or a reveal
      )
      expect(allowed, `${name}'s wishlist appeared somewhere it should not`).toBe(true)
      const revealCallers = new Set(where.filter((r) => r.path.endsWith('/reveal')).map((r) => r.caller))
      expect(revealCallers.size, `${name}'s wishlist went to ${revealCallers.size} people`).toBe(1)
      expect(revealCallers.has(subOf(name)), `${name} saw their own wishlist as a recipient`).toBe(false)
      // And exactly one person was told this name as their recipient.
      const toldName = new Set(seen.filter((r) => r.path.endsWith('/reveal') && r.status === 200 && r.json['receiverName'] === name).map((r) => r.caller))
      expect(toldName.size, `${name} was named to ${toldName.size} people`).toBe(1)
    }
  })

  it('the host gets only their own recipient: no response to the host names more than one', async () => {
    const { call } = world()
    await groupOfSix(call)
    const toHost = seen.filter((r) => r.caller === subOf('Asha') && r.path.endsWith('/reveal') && r.status === 200)
    expect(new Set(toHost.map((r) => r.json['receiverName'])).size).toBe(1)
  })

  it('blocks are shown to the host only, and no one is told the repair\'s details beyond two counts', async () => {
    const { call } = world()
    await groupOfSix(call)
    const { removed } = await groupWithRepair(call)
    for (const r of seen.filter((x) => x.status === 200 && x.method === 'GET' && /\/groups\/[^/]+$/.test(x.path))) {
      const me = r.json['me'] as { role: string }
      expect('blocks' in r.json, `${r.caller}`).toBe(me.role === 'HOST')
    }
    expect(Object.keys(removed.json['repair'] as object).sort()).toEqual(['changed', 'preserved'])
    expect(typeof (removed.json['repair'] as { changed: number }).changed).toBe('number')
  })

  it('error responses are fixed text: no id, name, wishlist or invite code is ever echoed', async () => {
    const { call } = world()
    const { groupId, ids, code } = await groupOfSix(call)
    const echoed = [groupId, code, ...Object.values(ids), ...NAMES.flatMap((n) => [n, ...tokensOf(n)])]
    for (const r of seen.filter((x) => x.status >= 400)) {
      for (const secret of echoed) expect(r.text.includes(secret), `${r.label} ${r.status} echoed ${secret.slice(0, 4)}…`).toBe(false)
    }
    expect(seen.filter((x) => x.status >= 400).length).toBeGreaterThan(10)
  })

  it('normal use writes nothing to the log', async () => {
    const { call } = world()
    await groupOfSix(call)
    await groupWithRepair(call)
    expect(logs).toEqual([])
  })
})

describe('leak scan: an unexpected internal error', () => {
  class LeakyError extends Error {
    override name = 'LeakyError'
  }

  it('returns a fixed 500 body and logs only the error type, even when its message holds a sub and a pairing', async () => {
    const secret = 'sub-asha m_secret1 -> m_secret2 WISH-RAVI-alpha'
    class BrokenRepo extends InMemoryGroupRepository {
      override async get(): Promise<never> {
        throw new LeakyError(secret)
      }
    }
    const deps: Deps = { repo: new BrokenRepo(), randomInt: createSeededRandomInt(2), now: () => NOW }
    const { call } = world(deps)
    for (const [method, path, body] of [
      ['GET', '/groups/g_x', undefined],
      ['POST', '/groups/g_x/draw', { expectedVersion: 1 }],
      ['POST', '/groups/g_x/reveal', { confirmLock: true }],
      ['POST', '/groups/g_x/members/m_y/remove', { expectedVersion: 1 }],
      ['PUT', '/groups/g_x/me/wishlist', { items: ['a'] }],
    ] as const) {
      const r = await call('broken', method, path, 'sub-asha', body)
      expect(r.status).toBe(500)
      expect(r.json).toEqual({ error: 'INTERNAL_ERROR', message: r.json['message'] })
      expect(r.text).not.toContain('sub-')
      expect(r.text).not.toContain('secret')
      expect(r.text).not.toContain('WISH')
    }
    expect(logs.length).toBe(5)
    for (const line of logs) expect(line).toBe('unexpected error LeakyError')
    expect(logs.join('\n')).not.toMatch(/sub-|secret|WISH|->/)
  })
})

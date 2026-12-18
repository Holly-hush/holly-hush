import { describe, expect, it, vi } from 'vitest'
import { ServiceError } from '../errors.ts'
import { drawGroup, getPairs, revealRecipient, setReady, type Deps } from './service.ts'
import { getGroupStatus } from '../participation/service.ts'
import { claimsFor, setup } from './testkit.ts'

/** The exchange day in testkit groups is 2026-12-25 (India time). */
const DAY_BEFORE = new Date('2026-12-24T12:00:00Z')
const EXCHANGE_DAY = new Date('2026-12-25T09:00:00+05:30')
const DAY_AFTER = new Date('2026-12-26T12:00:00+05:30')
const TWO_DAYS_AFTER = new Date('2026-12-27T20:00:00+05:30')
const THREE_DAYS_AFTER = new Date('2026-12-28T00:00:00+05:30')

const code = async (p: Promise<unknown>) => {
  try {
    await p
    return 'ok'
  } catch (e) {
    return e instanceof ServiceError ? e.code : `other:${String(e)}`
  }
}

/** Five people, drawn, and the first reveal done so the group is LOCKED. `clock` is the server's date. */
async function lockedGroup(count = 5) {
  const { repo, deps } = await setup(count)
  const clock = { now: EXCHANGE_DAY }
  const withClock: Deps = { ...deps, now: () => clock.now }
  await drawGroup(withClock, claimsFor('sub-0'), 'g1', { expectedVersion: 4 })
  await revealRecipient(withClock, claimsFor('sub-1'), 'g1', { confirmLock: true })
  return { repo, deps: withClock, clock }
}

const tick = (deps: Deps, n: number, ready = true) => setReady(deps, claimsFor(`sub-${n}`), 'g1', { ready })

describe('ticking "I am ready to reveal my pair"', () => {
  it('is refused before the group is locked, and before the exchange day', async () => {
    const { deps } = await setup(5)
    await drawGroup(deps, claimsFor('sub-0'), 'g1', { expectedVersion: 4 })
    expect(await code(tick({ ...deps, now: () => EXCHANGE_DAY }, 1))).toBe('WRONG_STATE') // DRAWN: nobody has looked yet

    const { deps: locked, clock } = await lockedGroup()
    clock.now = DAY_BEFORE
    expect(await code(tick(locked, 1))).toBe('REVEAL_DAY_NOT_REACHED')
  })

  it('counts each tick, and the same tick twice changes nothing', async () => {
    const { deps, repo } = await lockedGroup()
    const first = await tick(deps, 0)
    expect(first).toMatchObject({ ready: true, readyCount: 1, memberCount: 5, pairsOpen: false })
    const again = await tick(deps, 0)
    expect(again).toMatchObject({ ready: true, readyCount: 1, pairsOpen: false, version: first.version })
    expect((await repo.get('g1'))!.version).toBe(first.version)
  })

  it('can be taken back until the board opens', async () => {
    const { deps } = await lockedGroup()
    await tick(deps, 0)
    await tick(deps, 1)
    expect(await tick(deps, 1, false)).toMatchObject({ ready: false, readyCount: 1 })
  })

  it('only changes the caller\'s own flag, taken from the token', async () => {
    const { deps, repo } = await lockedGroup()
    await tick(deps, 2)
    const flags = (await repo.get('g1'))!.members.map((m) => m.ready === true)
    expect(flags).toEqual([false, false, true, false, false])
  })

  it('refuses a stranger and a value that is not true or false', async () => {
    const { deps } = await lockedGroup()
    expect(await code(setReady(deps, claimsFor('someone-else'), 'g1', { ready: true }))).toBe('NOT_A_MEMBER')
    expect(await code(setReady(deps, claimsFor('sub-0'), 'g1', { ready: 'yes' }))).toBe('VALIDATION_FAILED')
    expect(await code(setReady(deps, claimsFor('sub-0'), 'g1', { ready: undefined }))).toBe('VALIDATION_FAILED')
    expect(await code(setReady(deps, null, 'g1', { ready: true }))).toBe('UNAUTHENTICATED')
  })

  it('the last tick opens the board straight away, even the day after the exchange', async () => {
    const { deps, clock } = await lockedGroup()
    clock.now = DAY_AFTER
    for (const n of [0, 1, 2, 3]) expect(await tick(deps, n)).toMatchObject({ pairsOpen: false })
    expect(await tick(deps, 4)).toMatchObject({ readyCount: 5, memberCount: 5, pairsOpen: true })
  })

  it('cannot be taken back, or added to, once the board is open', async () => {
    const { deps } = await lockedGroup()
    for (const n of [0, 1, 2, 3, 4]) await tick(deps, n)
    expect(await code(tick(deps, 3, false))).toBe('WRONG_STATE')
    expect(await code(tick(deps, 3, true))).toBe('WRONG_STATE')
  })

  it('is refused once the wait is over, because the board is already open', async () => {
    const { deps, clock } = await lockedGroup()
    clock.now = THREE_DAYS_AFTER
    expect(await code(tick(deps, 0))).toBe('WRONG_STATE')
  })

  it('three people ticking at the same moment all get counted', async () => {
    const { deps } = await lockedGroup()
    const results = await Promise.all([tick(deps, 0), tick(deps, 2), tick(deps, 3)])
    expect(results.every((r) => r.ready)).toBe(true)
    const status = await getGroupStatus(deps, claimsFor('sub-0'), 'g1')
    expect(status.reveal.readyCount).toBe(3)
  })

  it('an untick that crosses the last tick loses: the board stays open', async () => {
    const { deps, repo } = await lockedGroup(3)
    await tick(deps, 0)
    await tick(deps, 1)
    // Person 2 ticks last while person 1 tries to take their tick back at the same moment.
    const [last, undo] = await Promise.all([tick(deps, 2), tick(deps, 1, false).catch((e: unknown) => e)])
    expect(last.pairsOpen).toBe(true)
    // Either the untick ran first (then the last tick is not the last and the board stays shut) or it was refused.
    const final = (await repo.get('g1'))!.members.map((m) => m.ready === true)
    if (undo instanceof ServiceError) expect(final).toEqual([true, true, true])
  })
})

describe('the pairs board', () => {
  it('stays closed to everyone, the host included, until everyone has ticked', async () => {
    const { deps } = await lockedGroup()
    for (const n of [0, 1, 2, 3]) await tick(deps, n)
    for (const n of [0, 1, 2, 3, 4]) expect(await code(getPairs(deps, claimsFor(`sub-${n}`), 'g1'))).toBe('WRONG_STATE')
  })

  it('is refused to a stranger, and for a group that does not exist', async () => {
    const { deps } = await lockedGroup()
    for (const n of [0, 1, 2, 3, 4]) await tick(deps, n)
    expect(await code(getPairs(deps, claimsFor('someone-else'), 'g1'))).toBe('NOT_A_MEMBER')
    expect(await code(getPairs(deps, claimsFor('sub-0'), 'nope'))).toBe('NOT_FOUND')
  })

  it('shows every pair, first names only, once everyone has ticked, to the host and to each member', async () => {
    const { deps } = await lockedGroup()
    for (const n of [0, 1, 2, 3, 4]) await tick(deps, n)
    const seen: string[] = []
    for (const n of [0, 1, 2, 3, 4]) {
      const out = await getPairs(deps, claimsFor(`sub-${n}`), 'g1')
      expect(Object.keys(out)).toEqual(['pairs'])
      expect(out.pairs).toHaveLength(5)
      for (const p of out.pairs) expect(Object.keys(p).sort()).toEqual(['giverName', 'receiverName'])
      expect(JSON.stringify(out)).not.toMatch(/sub-|"m\d"|memberId|wishlist|gift \d/)
      seen.push(JSON.stringify(out))
    }
    expect(new Set(seen).size).toBe(1) // everyone sees the same board
    const { pairs } = JSON.parse(seen[0]!) as { pairs: { giverName: string; receiverName: string }[] }
    expect(new Set(pairs.map((p) => p.giverName)).size).toBe(5)
    expect(new Set(pairs.map((p) => p.receiverName)).size).toBe(5)
    expect(pairs.every((p) => p.giverName !== p.receiverName)).toBe(true)
  })

  it('the board agrees with what each person saw on their own reveal', async () => {
    const { deps } = await lockedGroup()
    const own = new Map<string, string>()
    for (const n of [0, 1, 2, 3, 4]) {
      const r = await revealRecipient(deps, claimsFor(`sub-${n}`), 'g1', { confirmLock: true })
      own.set(`Person ${n}`, r.receiverName)
    }
    for (const n of [0, 1, 2, 3, 4]) await tick(deps, n)
    const { pairs } = await getPairs(deps, claimsFor('sub-0'), 'g1')
    for (const p of pairs) expect(own.get(p.giverName)).toBe(p.receiverName)
  })

  it('opens on its own after the wait, with nobody ticked, but not a day earlier', async () => {
    const { deps, clock } = await lockedGroup()
    clock.now = TWO_DAYS_AFTER
    expect(await code(getPairs(deps, claimsFor('sub-0'), 'g1'))).toBe('WRONG_STATE')
    clock.now = THREE_DAYS_AFTER
    expect((await getPairs(deps, claimsFor('sub-0'), 'g1')).pairs).toHaveLength(5)
  })

  it('opens after the wait even if nobody ever looked (still DRAWN), but never for a group with no draw', async () => {
    const { deps } = await setup(5)
    await drawGroup(deps, claimsFor('sub-0'), 'g1', { expectedVersion: 4 })
    const late = { ...deps, now: () => THREE_DAYS_AFTER }
    expect((await getPairs(late, claimsFor('sub-3'), 'g1')).pairs).toHaveLength(5)

    const { deps: fresh } = await setup(5)
    expect(await code(getPairs({ ...fresh, now: () => THREE_DAYS_AFTER }, claimsFor('sub-0'), 'g1'))).toBe('WRONG_STATE')
  })

  it('never logs or throws a name pair', async () => {
    const spy = (['log', 'info', 'warn', 'error', 'debug'] as const).map((l) => vi.spyOn(console, l))
    const { deps } = await lockedGroup()
    for (const n of [0, 1, 2, 3, 4]) await tick(deps, n)
    await getPairs(deps, claimsFor('sub-0'), 'g1')
    for (const s of spy) expect(s).not.toHaveBeenCalled()
    vi.restoreAllMocks()
  })
})

describe('what the group status says about the final reveal', () => {
  it('shows counts and your own tick, never who else has ticked', async () => {
    const { deps, clock } = await lockedGroup()
    clock.now = DAY_AFTER
    await tick(deps, 2)
    await tick(deps, 3)
    const mine = await getGroupStatus(deps, claimsFor('sub-2'), 'g1')
    expect(mine.me.ready).toBe(true)
    expect(mine.reveal).toEqual({ opensOn: '2026-12-25', autoOpensOn: '2026-12-28', dayReached: true, readyCount: 2, pairsOpen: false })
    const other = await getGroupStatus(deps, claimsFor('sub-0'), 'g1')
    expect(other.me.ready).toBe(false)
    expect(JSON.stringify(mine)).not.toMatch(/"ready":\s*(true|false)[^}]*"memberId":\s*"m[23]"/)
    for (const m of mine.members) expect(Object.keys(m).sort()).toEqual(['displayName', 'hasWishlist', 'memberId'])
  })

  it('says the day has not come before the exchange date', async () => {
    const { deps, clock } = await lockedGroup()
    clock.now = DAY_BEFORE
    const s = await getGroupStatus(deps, claimsFor('sub-0'), 'g1')
    expect(s.reveal).toMatchObject({ dayReached: false, pairsOpen: false, readyCount: 0 })
  })

  it('tells everyone the board is open once the wait is over', async () => {
    const { deps, clock } = await lockedGroup()
    clock.now = THREE_DAYS_AFTER
    expect((await getGroupStatus(deps, claimsFor('sub-4'), 'g1')).reveal.pairsOpen).toBe(true)
  })
})

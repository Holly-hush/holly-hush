import { describe, expect, it } from 'vitest'
import { CHARACTER_IDS } from '@holly-hush/shared'
import { ServiceError } from '../errors.ts'
import { drawGroup, getPairs, revealRecipient, setReady, type Deps } from './service.ts'
import { getGroupStatus, putCharacter } from '../participation/service.ts'
import { claimsFor, setup } from './testkit.ts'

const EXCHANGE_DAY = new Date('2026-12-25T09:00:00+05:30')

const code = async (p: Promise<unknown>) => {
  try {
    await p
    return 'ok'
  } catch (e) {
    return e instanceof ServiceError ? e.code : `other:${String(e)}`
  }
}

const pick = (deps: Deps, n: number, character: unknown, groupId = 'g1') =>
  putCharacter(deps, claimsFor(`sub-${n}`), groupId, { character })

describe('choosing a character', () => {
  it('saves the caller\'s own character and shows it to every member, and only for the person who chose', async () => {
    const { deps } = await setup(4)
    expect(await pick(deps, 1, 'bell')).toEqual({ character: 'bell' })
    for (const n of [0, 1, 2, 3]) {
      const status = await getGroupStatus(deps, claimsFor(`sub-${n}`), 'g1')
      const byName = Object.fromEntries(status.members.map((m) => [m.displayName, m]))
      expect(byName['Person 1']?.character).toBe('bell')
      for (const other of ['Person 0', 'Person 2', 'Person 3']) expect('character' in (byName[other] ?? {})).toBe(false)
    }
  })

  it('accepts every fixed id, and null clears it again', async () => {
    const { deps } = await setup(3)
    for (const id of CHARACTER_IDS) expect(await pick(deps, 0, id)).toEqual({ character: id })
    expect(await pick(deps, 0, null)).toEqual({ character: null })
    const status = await getGroupStatus(deps, claimsFor('sub-0'), 'g1')
    expect('character' in (status.members[0] ?? {})).toBe(false)
  })

  it('refuses anything that is not a fixed id, and writes nothing', async () => {
    const { deps, repo } = await setup(3)
    await pick(deps, 0, 'star')
    for (const bad of ['dragon', 'Star', '', ' star', 'star ', 5, true, undefined, {}, ['star'], 'x'.repeat(5000)]) {
      expect(await code(pick(deps, 0, bad))).toBe('VALIDATION_FAILED')
    }
    expect((await repo.get('g1'))!.members[0]!.character).toBe('star')
  })

  it('is refused to a stranger and for a group that does not exist; a member cannot change anyone else', async () => {
    const { deps, repo } = await setup(3)
    expect(await code(putCharacter(deps, claimsFor('someone-else'), 'g1', { character: 'bell' }))).toBe('NOT_A_MEMBER')
    expect(await code(pick(deps, 0, 'bell', 'nope'))).toBe('NOT_FOUND')
    // Identity comes from the token: person 1 can only ever change person 1, whatever else the request says.
    await putCharacter(deps, claimsFor('sub-1'), 'g1', { character: 'tree', memberId: 'm0', sub: 'sub-0' } as never)
    const members = (await repo.get('g1'))!.members
    expect(members[1]!.character).toBe('tree')
    expect(members[0]!.character).toBeUndefined()
  })

  it('works in every state and never changes the version', async () => {
    const { deps, repo } = await setup(4)
    const clock = { now: EXCHANGE_DAY }
    const withClock: Deps = { ...deps, now: () => clock.now }
    const versionOf = async () => (await repo.get('g1'))!.version
    let v = await versionOf()
    expect(await pick(withClock, 0, 'bell')).toEqual({ character: 'bell' })
    expect(await versionOf()).toBe(v)
    await drawGroup(withClock, claimsFor('sub-0'), 'g1', { expectedVersion: v })
    v = await versionOf()
    expect(await pick(withClock, 1, 'tree')).toEqual({ character: 'tree' })
    expect(await versionOf()).toBe(v)
    await revealRecipient(withClock, claimsFor('sub-1'), 'g1', { confirmLock: true })
    v = await versionOf()
    expect(await pick(withClock, 2, 'star')).toEqual({ character: 'star' })
    expect(await versionOf()).toBe(v)
    expect((await repo.get('g1'))!.state).toBe('LOCKED')
  })

  it('shows up on the pairs board and on a reveal, and still adds no ids, subs or wishlists', async () => {
    const { deps } = await setup(4)
    const withClock: Deps = { ...deps, now: () => EXCHANGE_DAY }
    await pick(withClock, 0, 'bell')
    await pick(withClock, 2, 'tree')
    await drawGroup(withClock, claimsFor('sub-0'), 'g1', { expectedVersion: 4 })
    const mine = await revealRecipient(withClock, claimsFor('sub-1'), 'g1', { confirmLock: true })
    expect(Object.keys(mine).sort()).toEqual(['receiverCharacter', 'receiverName', 'state', 'wishlist'].filter((k) => k !== 'receiverCharacter' || 'receiverCharacter' in mine).sort())
    for (const n of [0, 1, 2, 3]) await setReady(withClock, claimsFor(`sub-${n}`), 'g1', { ready: true })
    const out = await getPairs(withClock, claimsFor('sub-3'), 'g1')
    const chars = new Map(out.pairs.flatMap((p) => [[p.giverName, p.giverCharacter], [p.receiverName, p.receiverCharacter]] as const))
    expect(chars.get('Person 0')).toBe('bell')
    expect(chars.get('Person 2')).toBe('tree')
    for (const p of out.pairs) {
      expect(Object.keys(p).every((k) => ['giverName', 'receiverName', 'giverCharacter', 'receiverCharacter'].includes(k))).toBe(true)
      if (p.giverName === 'Person 1' || p.giverName === 'Person 3') expect('giverCharacter' in p).toBe(false)
    }
    expect(JSON.stringify(out)).not.toMatch(/sub-|"m\d"|memberId|wishlist|gift \d/)
  })
})

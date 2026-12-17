import { checkInvariants, createSeededRandomInt, type Assignment } from '@holly-hush/shared'
import { describe, expect, it } from 'vitest'
import { ServiceError } from '../errors.ts'
import { createGroup, getGroupStatus, join, putWishlist } from '../participation/service.ts'
import { InMemoryGroupRepository } from './memoryRepository.ts'
import { drawGroup, removeGroupMember, revealRecipient, setExclusions, type Deps } from './service.ts'
import { claimsFor, setup } from './testkit.ts'

/**
 * M7: many operations fired at the same time, in a different order and with different
 * delays for every seed. After each run the group must still be one consistent, valid draw
 * that nobody saw a stale version of. Only error codes the contract allows may appear, and
 * never an unexpected (non-ServiceError) failure.
 */

const SEEDS = 300
const ticks = async (n: number): Promise<void> => {
  for (let i = 0; i < n; i++) await Promise.resolve()
}

function shuffle<T>(items: readonly T[], rng: (max: number) => number): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = rng(i + 1)
    const a = out[i] as T
    out[i] = out[j] as T
    out[j] = a
  }
  return out
}

const ALLOWED_CODES = new Set([
  'VERSION_CONFLICT',
  'LOCKED',
  'NOT_A_MEMBER',
  'NOT_FOUND',
  'TOO_FEW_MEMBERS',
  'REPAIR_IMPOSSIBLE',
  'WRONG_STATE',
  'ALREADY_MEMBER',
  'GROUP_FULL',
])

interface Outcome {
  kind: 'remove' | 'reveal' | 'join' | 'wishlist' | 'exclusions' | 'draw'
  who: string
  ok: boolean
  value?: unknown
  /** The ServiceError code when the call was refused. */
  code?: string
}

async function settle(kind: Outcome['kind'], who: string, run: () => Promise<unknown>): Promise<Outcome> {
  try {
    return { kind, who, ok: true, value: await run() }
  } catch (err) {
    // An unexpected error (not a ServiceError) is a bug: fail the whole run with its message.
    if (!(err instanceof ServiceError)) throw err
    expect(ALLOWED_CODES.has(err.code), `unexpected code ${err.code} from ${kind}`).toBe(true)
    return { kind, who, ok: false, code: err.code }
  }
}

/** Everyone left reveals; returns each person's recipient as an id, and checks it is one valid draw. */
async function finalCheck(
  deps: Deps,
  repo: InMemoryGroupRepository,
  earlierReveals: Outcome[],
  removedIds: string[],
): Promise<void> {
  const stored = await repo.get('g1')
  if (!stored) throw new Error('group vanished')
  const idByName = new Map(stored.members.map((m) => [m.displayName, m.memberId]))
  const assignment = new Map<string, string>()
  const finalName = new Map<string, string>()
  for (const m of stored.members) {
    // confirmLock is ignored once LOCKED, and locks a group that is still DRAWN.
    const res = await revealRecipient(deps, claimsFor(m.sub), 'g1', { confirmLock: true })
    finalName.set(m.memberId, res.receiverName)
    const receiverId = idByName.get(res.receiverName)
    expect(receiverId, 'a recipient who is not in the group').toBeDefined()
    assignment.set(m.memberId, receiverId as string)
    // The wishlist shown is the recipient's, not someone else's.
    const recipient = stored.members.find((x) => x.memberId === receiverId)
    expect(res.wishlist).toEqual([...(recipient?.wishlist ?? [])])
  }
  const after = await repo.get('g1')
  expect(after?.state).toBe('LOCKED')
  const report = checkInvariants({
    members: stored.members.map((m) => m.memberId),
    blocked: stored.blocks.map((b) => [b.memberAId, b.memberBId] as const),
    assignment: assignment as Assignment,
  })
  expect(report.ok, JSON.stringify(report)).toBe(true)
  // Nobody was ever told a person who has since left, and nobody saw an answer that later changed.
  const removedNames = new Set(removedIds)
  for (const early of earlierReveals.filter((o) => o.ok)) {
    const earlyName = (early.value as { receiverName: string }).receiverName
    expect(finalName.get(early.who), 'a first answer changed afterwards').toBe(earlyName)
    expect(removedNames.has(idByName.get(earlyName) ?? ''), 'told a person who had left').toBe(false)
  }
}

describe('draw-side races, randomised (removals, first reveals and repeat reveals at once)', () => {
  it(`keeps one valid draw and stable answers across ${SEEDS} seeded interleavings`, async () => {
    let removals = 0
    let lostToReveal = 0
    let runsWithTwoRemovals = 0
    for (let seed = 1; seed <= SEEDS; seed++) {
      const rng = createSeededRandomInt(seed * 7919 + 13)
      const n = 5 + rng(4)
      const blockCount = rng(2)
      const blocks = blockCount === 1 ? [{ memberAId: 'm1', memberBId: 'm2' }] : []
      const { repo, deps } = await setup(n, { blocks })
      deps.randomInt = createSeededRandomInt(seed)
      await drawGroup(deps, claimsFor('sub-0'), 'g1', { expectedVersion: 4 })

      const ids = Array.from({ length: n }, (_, i) => i)
      const leavers = shuffle(ids.slice(1), rng).slice(0, rng(3))
      const ops: (() => Promise<Outcome>)[] = []
      for (const [position, i] of leavers.entries()) {
        const byHost = rng(2) === 0
        // A later leaver starts later, so two removals can follow one another instead of colliding.
        const delay = rng(3) + position * (4 + rng(16))
        ops.push(async () => {
          await ticks(delay)
          // The version is read fresh, so two removals can both succeed one after the other,
          // and a removal can really lose to a reveal that locks the group in between.
          return settle('remove', `m${i}`, async () => {
            const who = claimsFor(byHost ? 'sub-0' : `sub-${i}`)
            const { version } = await getGroupStatus(deps, who, 'g1')
            return removeGroupMember(deps, who, 'g1', `m${i}`, { expectedVersion: version })
          })
        })
      }
      // Some runs have no reveal at all, so removals can win one after the other.
      const revealers = shuffle(ids, rng).slice(0, rng(n))
      for (const i of revealers) {
        ops.push(async () => {
          await ticks(rng(14))
          return settle('reveal', `m${i}`, () => revealRecipient(deps, claimsFor(`sub-${i}`), 'g1', { confirmLock: true }))
        })
      }
      // Repeat reveals by the same people while the rest happens.
      for (const i of revealers.slice(0, 2)) {
        ops.push(async () => {
          await ticks(rng(16))
          return settle('reveal', `m${i}`, () => revealRecipient(deps, claimsFor(`sub-${i}`), 'g1', { confirmLock: true }))
        })
      }

      const outcomes = await Promise.all(shuffle(ops, rng).map((run) => run()))
      const removedOk = outcomes.filter((o) => o.kind === 'remove' && o.ok).map((o) => o.who)
      const revealsOk = outcomes.filter((o) => o.kind === 'reveal' && o.ok)
      removals += removedOk.length
      if (removedOk.length >= 2) runsWithTwoRemovals++
      // A removal refused because a reveal had locked the group first (not because of another removal).
      if (revealsOk.length > 0) {
        lostToReveal += outcomes.filter((o) => o.kind === 'remove' && !o.ok && (o.code === 'LOCKED' || o.code === 'VERSION_CONFLICT')).length
      }

      const stored = await repo.get('g1')
      expect(stored?.members.map((m) => m.memberId).sort(), `seed ${seed}: roster`).toEqual(
        ids.map((i) => `m${i}`).filter((id) => !removedOk.includes(id)).sort(),
      )
      expect(['DRAWN', 'LOCKED']).toContain(stored?.state)
      if (revealsOk.length > 0) expect(stored?.state, `seed ${seed}`).toBe('LOCKED')
      // Version accounting: the draw is 5, then one per removal, then one for the lock.
      expect(stored?.version, `seed ${seed}: version`).toBe(5 + removedOk.length + (stored?.state === 'LOCKED' ? 1 : 0))

      await finalCheck(deps, repo, revealsOk, removedOk)
    }
    // The runs really raced: removals that won, runs where two removals both won in turn,
    // and removals that lost to a reveal that locked the group first.
    expect(removals).toBeGreaterThan(50)
    expect(runsWithTwoRemovals).toBeGreaterThan(10)
    expect(lostToReveal).toBeGreaterThan(5)
  })
})

describe('open-group races, randomised (joins, wishlists, exclusions, removals and the draw at once)', () => {
  const NOW = new Date('2026-12-17T06:00:00Z')

  it(`never draws from a stale roster across ${SEEDS} seeded interleavings`, async () => {
    let drawsThatWon = 0
    let drawsThatLost = 0
    for (let seed = 1; seed <= SEEDS; seed++) {
      const rng = createSeededRandomInt(seed * 104729 + 7)
      const repo = new InMemoryGroupRepository()
      const deps: Deps = { repo, randomInt: createSeededRandomInt(seed), now: () => NOW }
      const host = claimsFor('sub-host')
      const created = await createGroup(deps, host, {
        name: 'G',
        budgetInr: 500,
        exchangeDate: '2026-12-25',
        displayName: 'Person host',
      })
      const groupId = created.groupId
      const code = created.inviteCode
      const originals: string[] = []
      for (let i = 1; i <= 3; i++) {
        const out = await join(deps, claimsFor(`sub-${i}`), { inviteCode: code, displayName: `Person ${i}` })
        originals.push(out.memberId)
      }
      const withExclusions = rng(2) === 0 // blocks and removals are not mixed, so a draw always stays possible
      const ops: (() => Promise<Outcome>)[] = []
      const joiners = rng(3)
      for (let k = 0; k < joiners; k++) {
        ops.push(async () => {
          await ticks(rng(8))
          return settle('join', `sub-new-${k}`, () =>
            join(deps, claimsFor(`sub-new-${k}`), { inviteCode: code, displayName: `Person new ${k}` }),
          )
        })
      }
      for (let k = 0; k < 2; k++) {
        if (rng(2) === 0) continue
        const i = 1 + rng(3)
        ops.push(async () => {
          await ticks(rng(8))
          return settle('wishlist', `sub-${i}`, () => putWishlist(deps, claimsFor(`sub-${i}`), groupId, { items: [`late ${k}`] }))
        })
      }
      if (rng(2) === 0) {
        // no exclusion or removal in this run
      } else if (withExclusions) {
        ops.push(async () => {
          await ticks(rng(8))
          return settle('exclusions', 'host', async () => {
            const status = await getGroupStatus(deps, host, groupId)
            return setExclusions(deps, host, groupId, {
              expectedVersion: status.version,
              blocks: [{ memberAId: originals[0] as string, memberBId: originals[1] as string }],
            })
          })
        })
      } else {
        ops.push(async () => {
          await ticks(rng(8))
          return settle('remove', 'removed', async () => {
            const status = await getGroupStatus(deps, host, groupId)
            return removeGroupMember(deps, host, groupId, originals[2] as string, { expectedVersion: status.version })
          })
        })
      }
      ops.push(async () => {
        await ticks(rng(3))
        return settle('draw', 'host', async () => {
          const status = await getGroupStatus(deps, host, groupId)
          return drawGroup(deps, host, groupId, { expectedVersion: status.version })
        })
      })

      const outcomes = await Promise.all(shuffle(ops, rng).map((run) => run()))
      const stored1 = await repo.get(groupId)
      const joinsOk = outcomes.filter((o) => o.kind === 'join' && o.ok).length
      const removalsOk = outcomes.filter((o) => o.kind === 'remove' && o.ok).length
      const exclusionsOk = outcomes.filter((o) => o.kind === 'exclusions' && o.ok).length
      const drew = outcomes.some((o) => o.kind === 'draw' && o.ok)
      if (drew) drawsThatWon++
      else drawsThatLost++

      expect(stored1?.members.length, `seed ${seed}: roster size`).toBe(4 + joinsOk - removalsOk)
      expect(stored1?.state).toBe(drew ? 'DRAWN' : 'OPEN')
      expect(stored1?.version, `seed ${seed}: version`).toBe(1 + 3 + joinsOk + removalsOk + exclusionsOk + (drew ? 1 : 0))

      // If the draw lost every race, draw now, then everyone present must get a valid recipient.
      if (!drew) {
        const status = await getGroupStatus(deps, host, groupId)
        await drawGroup(deps, host, groupId, { expectedVersion: status.version })
      }
      const after = await repo.get(groupId)
      if (!after) throw new Error('group vanished')
      const idByName = new Map(after.members.map((m) => [m.displayName, m.memberId]))
      const assignment = new Map<string, string>()
      for (const m of after.members) {
        const res = await revealRecipient(deps, claimsFor(m.sub), groupId, { confirmLock: true })
        assignment.set(m.memberId, idByName.get(res.receiverName) as string)
      }
      const report = checkInvariants({
        members: after.members.map((m) => m.memberId),
        blocked: after.blocks.map((b) => [b.memberAId, b.memberBId] as const),
        assignment: assignment as Assignment,
      })
      expect(report.ok, `seed ${seed}: ${JSON.stringify(report)}`).toBe(true)
      // Nobody joined after the draw: the roster is exactly the one that was drawn.
      expect((await repo.get(groupId))?.members).toHaveLength(after.members.length)
    }
    expect(drawsThatWon).toBeGreaterThan(30)
    expect(drawsThatLost).toBeGreaterThan(30)
  })
})

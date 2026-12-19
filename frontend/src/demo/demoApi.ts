import { CHARACTER_IDS, type GroupStatus, type Member } from '@holly-hush/shared'
import type { Api } from '../api/client.ts'
import { ApiError } from '../api/errors.ts'

/**
 * A pretend backend for looking at the screens without signing in. It exists only in development
 * (App loads it behind `import.meta.env.DEV`), holds everything in memory and talks to no server.
 * Open the app with `?demo`, `?demo=drawn`, `?demo=locked` or `?demo=empty`. Add `&groups=fail` to see how a group that cannot be loaded looks. Add `&as=member` to see a member instead of the host.
 * For the final reveal add `&day=1` (the exchange day has come: ticking works) or `&open=1` (everyone ticked: the pairs board is open).
 */
export function createDemoApi(options: { state: 'OPEN' | 'DRAWN' | 'LOCKED'; asHost: boolean; integrityFails?: boolean; groupFails?: boolean; revealDay?: boolean; people?: number; pairsOpen?: boolean; empty?: boolean }): Api {
  const roster = ['Mia', 'Theo', 'Ivy', 'Ruby', 'Asha', 'Ben', 'Cleo', 'Dev', 'Esha', 'Finn', 'Gia', 'Hugo', 'Iris', 'Jay', 'Kia', 'Leo', 'Mara', 'Noor', 'Omar', 'Pia']
  const names = roster.slice(0, Math.min(20, Math.max(3, options.people ?? 4)))
  let wishlist = ['Forest green scarf', 'Dark chocolate']
  let state = options.state
  let version = 4
  let blocks = [{ memberAId: 'm1', memberBId: 'm2' }, { memberAId: 'm0', memberBId: 'm3' }]
  let members = names.map((displayName, i): Member => ({ memberId: `m${i}`, displayName, hasWishlist: i !== 3, ...(i % 3 === 2 ? { character: CHARACTER_IDS[(i * 7) % CHARACTER_IDS.length] } : {}) }))
  const meId = options.asHost ? 'm0' : 'm1'
  // Groups made in this demo session, so "My groups" shows what was just created.
  const made: { groupId: string; name: string; exchangeDate: string }[] = []
  // Final reveal, pretend: the other people tick one by one every few seconds once you have, so the count moves.
  let ready = options.pairsOpen === true
  let others = options.pairsOpen === true ? members.length - 1 : 1
  const dayReached = options.revealDay === true || options.pairsOpen === true
  const readyCount = () => (ready ? 1 : 0) + others
  const pairsOpen = () => state !== 'OPEN' && readyCount() === members.length
  const delay = <T>(value: T) => new Promise<T>((resolve) => setTimeout(() => resolve(value), 250))
  const invite = { inviteCode: 'NOEL3STAR26X', inviteExpiresAt: '2026-12-24T18:00:00Z' }

  const status = (): GroupStatus => ({
    groupId: 'demo',
    name: 'Christmas Crew',
    budgetInr: 1500,
    exchangeDate: '2026-12-25',
    state,
    version,
    memberCount: members.length,
    members: members.map((m) => (m.memberId === meId ? { ...m, hasWishlist: wishlist.length > 0 } : m)),
    me: { memberId: meId, role: options.asHost ? 'HOST' : 'MEMBER', hasWishlist: wishlist.length > 0, matchUpdated: false, ready },
    reveal: { opensOn: '2026-12-25', autoOpensOn: '2026-12-28', dayReached, readyCount: readyCount(), pairsOpen: pairsOpen() },
    ...(options.asHost ? { blocks: blocks.map((b) => ({ ...b })) } : {}),
  })

  return {
    join: () => delay({ groupId: 'demo', memberId: meId }),
    createGroup: (req) => {
      made.push({ groupId: `demo-made-${made.length + 1}`, name: req.name, exchangeDate: req.exchangeDate })
      return delay({ groupId: 'demo', state: 'OPEN' as const, version, ...invite })
    },
    // Like the real route: every group you host or were invited to. The demo has one real group and two stand-ins.
    listGroups: () =>
      delay({
        groups: [
          ...(options.empty ? [] : [
            { groupId: 'demo', name: 'Christmas Crew', role: options.asHost ? ('HOST' as const) : ('MEMBER' as const), state, exchangeDate: '2026-12-25', memberCount: members.length, hostName: 'Mia', active: true },
            { groupId: 'demo-office', name: 'Office Swap', role: 'MEMBER' as const, state: 'OPEN' as const, exchangeDate: '2026-12-20', memberCount: 8, hostName: 'Priya', active: true },
            { groupId: 'demo-family', name: 'Family Gifts', role: 'HOST' as const, state: 'DRAWN' as const, exchangeDate: '2026-12-31', memberCount: 6, hostName: 'Mia', active: true },
            { groupId: 'demo-old', name: 'Last Year', role: 'MEMBER' as const, state: 'LOCKED' as const, exchangeDate: '2025-12-25', memberCount: 5, hostName: 'Ravi', active: false },
          ]),
          ...made.map((m) => ({ groupId: m.groupId, name: m.name, role: 'HOST' as const, state: 'OPEN' as const, exchangeDate: m.exchangeDate, memberCount: 1, hostName: 'Mia', active: true })),
        ].filter((g) => !options.groupFails || g.groupId !== 'demo').sort((a, b) => (a.exchangeDate < b.exchangeDate ? 1 : -1)),
      }),
    getGroup: () => (options.groupFails ? Promise.reject(new ApiError(404, 'NOT_FOUND')) : delay(status())),
    createInvite: () => delay(invite),
    getWishlist: () => delay({ items: [...wishlist] }),
    setWishlist: (_id, req) => {
      wishlist = [...req.items]
      return delay({ items: [...wishlist] })
    },
    setCharacter: (_id, req) => {
      members = members.map((m) => (m.memberId === meId ? { ...m, ...(req.character ? { character: req.character } : { character: undefined }) } : m))
      return delay({ character: req.character })
    },
    // Like the real route: the first look needs the person's confirmation, and it locks the group.
    reveal: async (_id, req) => {
      if (state === 'OPEN') throw new ApiError(409, 'WRONG_STATE')
      if (state === 'DRAWN' && !req.confirmLock) throw new ApiError(409, 'LOCK_CONFIRMATION_REQUIRED')
      state = 'LOCKED'
      return delay({ receiverName: 'Ivy', ...(members.find((m) => m.displayName === 'Ivy')?.character ? { receiverCharacter: members.find((m) => m.displayName === 'Ivy')?.character as string } : {}), wishlist: ['Forest green scarf', 'Dark chocolate', 'Mystery novel'], state: 'LOCKED' as const })
    },
    // Like the real route: flags and counts only, and nothing before the draw. Add `&check=fail` to see a failed flag.
    integrity: () => {
      if (state === 'OPEN') return Promise.reject(new ApiError(409, 'WRONG_STATE'))
      const bad = options.integrityFails === true
      return delay({
        state: state as 'DRAWN' | 'LOCKED',
        ok: !bad,
        checks: { everyoneGivesOnce: true, everyoneReceivesOnce: true, noSelfPair: true, noBlockedPair: !bad },
        memberCount: members.length,
        assignmentCount: members.length,
      })
    },
    // Like the real route: needs the exchange day and a locked group, counts only, and the board opens with the last tick.
    setReady: (_id, req) => {
      if (pairsOpen() || state !== 'LOCKED') return Promise.reject(new ApiError(409, 'WRONG_STATE'))
      if (!dayReached) return Promise.reject(new ApiError(409, 'REVEAL_DAY_NOT_REACHED'))
      ready = req.ready
      version += 1
      // The others tick shortly after you, so the demo can show the count moving and the board opening.
      if (ready) {
        const timer = window.setInterval(() => {
          if (others >= members.length - 1) return window.clearInterval(timer)
          others += 1
        }, 2500)
      }
      return delay({ ready, readyCount: readyCount(), memberCount: members.length, pairsOpen: pairsOpen(), version })
    },
    // Like the real route: refused until the pairs are open, then first names only.
    pairs: () => {
      if (!pairsOpen()) return Promise.reject(new ApiError(409, 'WRONG_STATE'))
      return delay({
        pairs: members.map((m, i) => {
          const next = members[(i + 1) % members.length] as Member
          return { giverName: m.displayName, receiverName: next.displayName, ...(m.character ? { giverCharacter: m.character } : {}), ...(next.character ? { receiverCharacter: next.character } : {}) }
        }),
      })
    },
    // Like the real route: the whole list is replaced, a stale version is refused, and only an open group can change.
    setExclusions: (_id, req) => {
      if (state !== 'OPEN') return Promise.reject(new ApiError(409, 'WRONG_STATE'))
      if (req.expectedVersion !== version) return Promise.reject(new ApiError(409, 'VERSION_CONFLICT'))
      blocks = req.blocks.map((b) => ({ ...b }))
      version += 1
      return delay({ blocks: blocks.map((b) => ({ ...b })), version })
    },
    // Like the real route: the answer holds a state and a version, never a pairing.
    draw: (_id, req) => {
      if (state !== 'OPEN') return Promise.reject(new ApiError(409, 'WRONG_STATE'))
      if (req.expectedVersion !== version) return Promise.reject(new ApiError(409, 'VERSION_CONFLICT'))
      state = 'DRAWN'
      version += 1
      return delay({ state: 'DRAWN' as const, version })
    },
    // Counts only, like the real route. The demo pretends one person needed a new match.
    removeMember: (_id, memberId) => {
      if (state === 'LOCKED') return Promise.reject(new ApiError(409, 'LOCKED'))
      members = members.filter((m) => m.memberId !== memberId)
      version += 1
      return delay(
        state === 'DRAWN'
          ? { removed: true as const, version, repair: { changed: 1, preserved: members.length - 1 } }
          : { removed: true as const, version },
      )
    },
  }
}

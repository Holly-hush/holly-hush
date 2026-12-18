import type { GroupStatus } from '@holly-hush/shared'
import type { Api } from '../api/client.ts'
import { ApiError } from '../api/errors.ts'

/**
 * A pretend backend for looking at the screens without signing in. It exists only in development
 * (App loads it behind `import.meta.env.DEV`), holds everything in memory and talks to no server.
 * Open the app with `?demo`, `?demo=drawn`, `?demo=locked` and add `&as=member` to see a member instead of the host.
 */
export function createDemoApi(options: { state: 'OPEN' | 'DRAWN' | 'LOCKED'; asHost: boolean; integrityFails?: boolean }): Api {
  const names = ['Mia', 'Theo', 'Ivy', 'Ruby']
  let wishlist = ['Forest green scarf', 'Dark chocolate']
  let state = options.state
  let version = 4
  let blocks = [{ memberAId: 'm1', memberBId: 'm2' }, { memberAId: 'm0', memberBId: 'm3' }]
  let members = names.map((displayName, i) => ({ memberId: `m${i}`, displayName, hasWishlist: i !== 3 }))
  const meId = options.asHost ? 'm0' : 'm1'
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
    me: { memberId: meId, role: options.asHost ? 'HOST' : 'MEMBER', hasWishlist: wishlist.length > 0, matchUpdated: false, ready: false },
    reveal: { opensOn: '2026-12-25', autoOpensOn: '2026-12-28', dayReached: false, readyCount: 0, pairsOpen: false },
    ...(options.asHost ? { blocks: blocks.map((b) => ({ ...b })) } : {}),
  })

  return {
    join: () => delay({ groupId: 'demo', memberId: meId }),
    createGroup: () => delay({ groupId: 'demo', state: 'OPEN' as const, version, ...invite }),
    getGroup: () => delay(status()),
    createInvite: () => delay(invite),
    getWishlist: () => delay({ items: [...wishlist] }),
    setWishlist: (_id, req) => {
      wishlist = [...req.items]
      return delay({ items: [...wishlist] })
    },
    // Like the real route: the first look needs the person's confirmation, and it locks the group.
    reveal: async (_id, req) => {
      if (state === 'OPEN') throw new ApiError(409, 'WRONG_STATE')
      if (state === 'DRAWN' && !req.confirmLock) throw new ApiError(409, 'LOCK_CONFIRMATION_REQUIRED')
      state = 'LOCKED'
      return delay({ receiverName: 'Ivy', wishlist: ['Forest green scarf', 'Dark chocolate', 'Mystery novel'], state: 'LOCKED' as const })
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

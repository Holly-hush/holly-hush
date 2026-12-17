import type { GroupStatus } from '@holly-hush/shared'
import type { Api } from '../api/client.ts'
import { ApiError } from '../api/errors.ts'

/**
 * A pretend backend for looking at the screens without signing in. It exists only in development
 * (App loads it behind `import.meta.env.DEV`), holds everything in memory and talks to no server.
 * Open the app with `?demo`, `?demo=drawn`, `?demo=locked` and add `&as=member` to see a member instead of the host.
 */
export function createDemoApi(options: { state: 'OPEN' | 'DRAWN' | 'LOCKED'; asHost: boolean }): Api {
  const names = ['Mia', 'Theo', 'Ivy', 'Ruby']
  let wishlist = ['Forest green scarf', 'Dark chocolate']
  const version = 4
  const members = names.map((displayName, i) => ({ memberId: `m${i}`, displayName, hasWishlist: i !== 3 }))
  const meId = options.asHost ? 'm0' : 'm1'
  const delay = <T>(value: T) => new Promise<T>((resolve) => setTimeout(() => resolve(value), 250))
  const invite = { inviteCode: 'NOEL3STAR26X', inviteExpiresAt: '2026-12-24T18:00:00Z' }

  const status = (): GroupStatus => ({
    groupId: 'demo',
    name: 'Christmas Crew',
    budgetInr: 1500,
    exchangeDate: '2026-12-25',
    state: options.state,
    version,
    memberCount: members.length,
    members: members.map((m) => (m.memberId === meId ? { ...m, hasWishlist: wishlist.length > 0 } : m)),
    me: { memberId: meId, role: options.asHost ? 'HOST' : 'MEMBER', hasWishlist: wishlist.length > 0, matchUpdated: false },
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
    removeMember: () => Promise.reject(new ApiError(409, 'LOCKED')),
  }
}

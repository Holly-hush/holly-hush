import { describe, expect, it } from 'vitest'
import type {
  ApiError,
  CreateGroupResponse,
  CreateInviteResponse,
  DrawImpossibleError,
  DrawResponse,
  GroupStatus,
  HealthResponse,
  IntegrityResponse,
  JoinResponse,
  RemoveMemberResponse,
  RevealResponse,
  SetExclusionsResponse,
  WishlistResponse,
} from './index.ts'

/** Every property name that appears anywhere inside T, including nested objects and arrays. */
export type DeepKeys<T> = T extends readonly (infer U)[]
  ? DeepKeys<U>
  : T extends object
    ? { [K in keyof T & string]-?: K | DeepKeys<NonNullable<T[K]>> }[keyof T & string]
    : never

/** Property names that would carry an identity or a pairing. */
export type ForbiddenKey =
  | 'sub'
  | 'assignment'
  | 'assignments'
  | 'pair'
  | 'pairs'
  | 'pairing'
  | 'pairings'
  | 'match'
  | 'matches'
  | 'giver'
  | 'giverId'
  | 'recipient'
  | 'recipientId'
  | 'receiver'
  | 'receiverId'
  | 'receiverName'

export type HasNoForbiddenKey<T, F extends string = ForbiddenKey> = [
  Extract<DeepKeys<T>, F>,
] extends [never]
  ? true
  : false

export type Assert<T extends true> = T

/** Every public response except reveal. None may carry a `sub` or any pairing key. */
export type NonRevealResponses =
  | HealthResponse
  | CreateGroupResponse
  | CreateInviteResponse
  | JoinResponse
  | WishlistResponse
  | SetExclusionsResponse
  | DrawResponse
  | RemoveMemberResponse
  | GroupStatus
  | ApiError
  | DrawImpossibleError
  | IntegrityResponse

// Compile-time checks: `tsc` (npm run typecheck) fails if any of these stop being true.
export type NoPairingOrSubInNonReveal = Assert<HasNoForbiddenKey<NonRevealResponses>>
// Reveal returns the caller's own recipient name, but never a sub or an assignment map.
export type RevealHasNoSub = Assert<
  HasNoForbiddenKey<RevealResponse, 'sub' | 'assignment' | 'assignments' | 'pairs' | 'pairings'>
>
// Control: the checker really does catch a bad shape, so a passing check means something.
export type CheckerCatchesBadShape = Assert<
  HasNoForbiddenKey<{ nested: { list: { assignments: string[] }[] } }> extends false ? true : false
>
export type CheckerCatchesSub = Assert<
  HasNoForbiddenKey<{ me: { sub: string } }> extends false ? true : false
>

describe('public response shapes', () => {
  it('a group status serialises with no sub or pairing key', () => {
    const status: GroupStatus = {
      groupId: 'g_1',
      name: 'Winter Santa 2026',
      budgetInr: 500,
      exchangeDate: '2026-12-25',
      state: 'OPEN',
      version: 1,
      memberCount: 1,
      members: [{ memberId: 'm_1', displayName: 'Asha', hasWishlist: false }],
      me: { memberId: 'm_1', role: 'HOST', hasWishlist: false, matchUpdated: false, ready: false },
      reveal: { opensOn: '2026-12-25', autoOpensOn: '2026-12-28', dayReached: false, readyCount: 0, pairsOpen: false },
    }
    const json = JSON.stringify(status)
    expect(json).not.toMatch(/"sub"|assignment|pairing/)
  })

  it('the reveal response holds only the caller\'s own result', () => {
    const reveal: RevealResponse = { receiverName: 'Riya', wishlist: ['Mug'], state: 'LOCKED' }
    expect(Object.keys(reveal).sort()).toEqual(['receiverName', 'state', 'wishlist'])
  })

  it('the integrity response holds flags and counts only, no id or pair', () => {
    const integrity: IntegrityResponse = {
      state: 'DRAWN',
      ok: true,
      checks: { everyoneGivesOnce: true, everyoneReceivesOnce: true, noSelfPair: true, noBlockedPair: true },
      memberCount: 5,
      assignmentCount: 5,
    }
    expect(Object.keys(integrity).sort()).toEqual(['assignmentCount', 'checks', 'memberCount', 'ok', 'state'])
    expect(Object.keys(integrity.checks).sort()).toEqual(['everyoneGivesOnce', 'everyoneReceivesOnce', 'noBlockedPair', 'noSelfPair'])
  })
})

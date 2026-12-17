import type { GroupState, Role } from './states.ts'

/** Request and response shapes for the core routes. See docs/contract.md, sections 4a and 5. */

/** Never includes a wishlist or a pairing. hasWishlist is visible to every member. */
export interface Member {
  memberId: string
  displayName: string
  hasWishlist: boolean
}

/** A pair means neither person may draw the other. */
export interface Block {
  memberAId: string
  memberBId: string
}

export interface GroupMe {
  memberId: string
  role: Role
  hasWishlist: boolean
  /** True if a repair changed this person's recipient (private notice). */
  matchUpdated: boolean
}

export interface GroupStatus {
  groupId: string
  name: string
  budgetInr: number
  /** ISO date, for example "2026-12-25". */
  exchangeDate: string
  state: GroupState
  version: number
  memberCount: number
  members: Member[]
  me: GroupMe
  /** Host only. Omitted for everyone else. */
  blocks?: Block[]
}

export interface HealthResponse {
  ok: true
}

export interface CreateGroupRequest {
  name: string
  budgetInr: number
  exchangeDate: string
  displayName: string
}

export interface CreateGroupResponse {
  groupId: string
  state: 'OPEN'
  version: number
  inviteCode: string
  inviteExpiresAt: string
}

export interface CreateInviteResponse {
  inviteCode: string
  inviteExpiresAt: string
}

export interface JoinRequest {
  inviteCode: string
  displayName: string
}

export interface JoinResponse {
  groupId: string
  memberId: string
}

export interface WishlistRequest {
  items: string[]
}

export interface WishlistResponse {
  items: string[]
}

export interface SetExclusionsRequest {
  expectedVersion: number
  blocks: Block[]
}

export interface SetExclusionsResponse {
  blocks: Block[]
  version: number
}

export interface DrawRequest {
  expectedVersion: number
}

/** No pairings in the response. */
export interface DrawResponse {
  state: 'DRAWN'
  version: number
}

export interface RevealRequest {
  /** Required the first time (state DRAWN). Ignored once LOCKED. */
  confirmLock?: boolean
}

/** The only response that contains a recipient name: the caller's own. */
export interface RevealResponse {
  receiverName: string
  wishlist: string[]
  state: 'LOCKED'
}

export interface RemoveMemberRequest {
  expectedVersion: number
}

/** The draw's validity checks, as flags. Never a pair or an id. See docs/contract.md, `GET /groups/{groupId}/integrity`. */
export interface IntegrityChecks {
  everyoneGivesOnce: boolean
  everyoneReceivesOnce: boolean
  noSelfPair: boolean
  noBlockedPair: boolean
}

export interface IntegrityResponse {
  state: 'DRAWN' | 'LOCKED'
  ok: boolean
  checks: IntegrityChecks
  memberCount: number
  assignmentCount: number
}

/** Counts only. Never pairings. */
export interface RepairCounts {
  changed: number
  preserved: number
}

export interface RemoveMemberResponse {
  removed: true
  /** Present only when the group was DRAWN and a repair ran. */
  repair?: RepairCounts
  version: number
}

import type { GroupState, Role } from './states.ts'

/** Request and response shapes for the core routes. See docs/contract.md, sections 4a and 5. */

/** Never includes a wishlist or a pairing. hasWishlist is visible to every member. */
export interface Member {
  memberId: string
  displayName: string
  hasWishlist: boolean
  /** The character this person picked (one of CHARACTER_IDS), or missing if they have not picked one. Not sensitive. */
  character?: string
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
  /** Final reveal: has this person ticked "I am ready to reveal my pair"? */
  ready: boolean
}

/** Final reveal, counts only. Never who else has ticked. See docs/contract.md, section 2a. */
export interface RevealInfo {
  /** The exchange date: ticking opens on this day (India time). */
  opensOn: string
  /** The first day the pairs open on their own, ticked or not. */
  autoOpensOn: string
  /** The server's date has reached `opensOn`. */
  dayReached: boolean
  /** How many members have ticked, out of `memberCount`. */
  readyCount: number
  /** The pairs board is open to the group: everyone ticked, or the wait is over. */
  pairsOpen: boolean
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
  reveal: RevealInfo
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
  /** The recipient's picked character, if any. */
  receiverCharacter?: string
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

export interface SetReadyRequest {
  ready: boolean
}

/** Counts only. */
export interface SetReadyResponse {
  ready: boolean
  readyCount: number
  memberCount: number
  /** True when this tick was the last one, or the wait is over: the pairs board is open. */
  pairsOpen: boolean
  version: number
}

/** The whole group's pairs, first names only. The one response that holds the full list. */
export interface PairsResponse {
  pairs: { giverName: string; receiverName: string; giverCharacter?: string; receiverCharacter?: string }[]
}

/** One row of "my groups". Only what the person already sees inside the group; no ids of people, no pairs. */
export interface GroupListItem {
  groupId: string
  name: string
  role: 'HOST' | 'MEMBER'
  state: GroupState
  exchangeDate: string
  memberCount: number
  /** The host's display name. */
  hostName: string
  /** False once the pairs have opened or the wait after the exchange day is over: history, not counted towards the limit. */
  active: boolean
}

export interface ListGroupsResponse {
  groups: GroupListItem[]
}

/** The caller's own character in one group. `null` clears it. Only the caller's own member can be changed. */
export interface SetCharacterRequest {
  character: string | null
}

export interface SetCharacterResponse {
  character: string | null
}

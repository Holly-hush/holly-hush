import type { Assignment, Block, GroupState, RepairResult } from '@holly-hush/shared'

/**
 * Internal records. None of these is ever returned by a route as is:
 * routes build explicit response objects. `sub` stays inside the backend.
 */
export interface StoredMember {
  memberId: string
  /** Verified Cognito `sub`. Never returned in any response. */
  sub: string
  displayName: string
  wishlist: readonly string[]
  /** True once this person has revealed their own result. */
  revealed: boolean
  /** True if a repair changed this person's recipient and they have not revealed since. */
  matchUpdated: boolean
  /** Final reveal: ticked "I am ready to reveal my pair". Missing on older stored members, which counts as false. */
  ready?: boolean
  /** The character this person picked (one of CHARACTER_IDS). Missing until they choose. Not sensitive. */
  character?: string
}

/**
 * Everything about a group EXCEPT the assignment map. Every read from the
 * repository returns this type, so no read can hand back the pairings.
 */
export interface GroupCore {
  groupId: string
  name: string
  budgetInr: number
  exchangeDate: string
  state: GroupState
  version: number
  hostMemberId: string
  /** Hash of the one active invite code. The code itself is never stored. */
  inviteHash?: string
  members: readonly StoredMember[]
  blocks: readonly Block[]
}

/** Which person revealed, and nothing else. */
export interface RevealedRecipient {
  receiverName: string
  receiverCharacter?: string
  wishlist: readonly string[]
}

/**
 * Each change is one conditional write. A DynamoDB implementation maps each
 * to a single UpdateItem with a condition on `version` and `state`.
 */
export type GroupChange =
  | { kind: 'SET_EXCLUSIONS'; expectedVersion: number; blocks: readonly Block[] }
  | { kind: 'DRAW'; expectedVersion: number; assignment: Assignment }
  | { kind: 'FIRST_REVEAL'; expectedVersion: number; memberId: string }
  | { kind: 'LATER_REVEAL'; memberId: string }
  /** A new member. Bumps the version, so a draw computed from an older roster is refused. */
  | { kind: 'JOIN'; expectedVersion: number; member: StoredMember }
  /** The caller's own wishlist. Does not bump the version. Only while the group is OPEN. */
  | { kind: 'SET_WISHLIST'; memberId: string; items: readonly string[] }
  /** Final reveal: one member's tick. Version-checked and only while LOCKED, so the last tick and an untick cannot cross. Bumps the version. */
  | { kind: 'SET_READY'; expectedVersion: number; memberId: string; ready: boolean }
  /** The caller's own character (null clears it). Does not bump the version and works in every state. */
  | { kind: 'SET_CHARACTER'; memberId: string; character: string | null }

export type CommitResult =
  | { ok: true; state: GroupState; version: number }
  | { ok: false; reason: 'NOT_FOUND' | 'STALE' }

/**
 * Removes one member in ONE conditional write that also repairs the draw.
 * `repair` is handed the stored assignment (only when the group is DRAWN) so it
 * can compute the new one; the map never leaves the repository, and nothing
 * here returns it. `state` must match, or nothing is written.
 */
export interface RemoveRequest {
  memberId: string
  expectedVersion: number
  state: 'OPEN' | 'DRAWN'
  repair: (assignment: Assignment) => RepairResult
}

export type RemoveOutcome =
  | {
      ok: true
      version: number
      /** Counts only. Present only when a repair ran (state DRAWN). */
      repair?: { changed: number; preserved: number }
    }
  | { ok: false; reason: 'NOT_FOUND' | 'STALE' | 'TOO_FEW_MEMBERS' | 'REPAIR_IMPOSSIBLE' }

/**
 * What the integrity check sees: the roster, the blocks and the stored assignment, read together so they agree.
 * It exists only inside the callback handed to `inspectDraw`. The callback returns flags and counts; the map never leaves.
 */
export interface DrawView {
  state: GroupState
  members: readonly string[]
  blocked: readonly (readonly [string, string])[]
  assignment: Assignment
}

/** One pair, by first name. Only ever produced by `readPairs`, and only when the group's pairs are open. */
export interface PairNames {
  giverName: string
  receiverName: string
  giverCharacter?: string
  receiverCharacter?: string
}

/** The lookup item that lets `POST /join` find a group from a code alone. Only the hash is stored. */
export interface InviteRecord {
  inviteHash: string
  groupId: string
  /** ISO UTC time. Checked in code, because DynamoDB TTL deletes late. */
  expiresAt: string
}

export interface GroupRepository {
  /**
   * "My groups" index: remember that this person is in this group. Idempotent. An INDEX only: it can be stale or missing, so every
   * reader must re-check membership on the group itself. It never holds anything but group ids.
   */
  indexGroup(sub: string, groupId: string): Promise<void>
  /** Forget a stale index entry. Idempotent. */
  unindexGroup(sub: string, groupId: string): Promise<void>
  /** The group ids indexed for this person. */
  listIndexedGroupIds(sub: string): Promise<string[]>
  /** Several groups in one call, never with the assignment. Missing groups are skipped. */
  getMany(groupIds: readonly string[]): Promise<GroupCore[]>
  /** Fails if the group id already exists. */
  create(group: GroupCore): Promise<void>
  /** Writes the group and its invite lookup item in ONE transaction. Fails if either already exists. */
  createWithInvite(group: GroupCore, invite: InviteRecord): Promise<void>
  /** The invite for a code hash, or null. The caller must still check `expiresAt`. */
  findInvite(inviteHash: string): Promise<InviteRecord | null>
  /**
   * Replaces the group's one active invite in ONE transaction: new lookup item written, old one deleted,
   * `inviteHash` updated. `ok: false` if the group is not OPEN or its active invite is no longer `oldHash`.
   */
  rotateInvite(groupId: string, oldHash: string | undefined, invite: InviteRecord): Promise<{ ok: boolean }>
  /** Never includes the assignment. */
  get(groupId: string): Promise<GroupCore | null>
  /** One atomic, conditional write. `STALE` means the version or state condition failed and nothing was written. */
  commit(groupId: string, change: GroupChange): Promise<CommitResult>
  /**
   * Removes a member and, when DRAWN, repairs the draw, as one conditional write on
   * `version` and `state`. The member's blocks go with them. Bumps `version` once.
   * If the repair cannot be done, nothing is written.
   */
  removeMember(groupId: string, request: RemoveRequest): Promise<RemoveOutcome>
  /**
   * The recipient of ONE member, and only once the group is LOCKED.
   * There is no way to read more than one pairing.
   */
  readRecipient(groupId: string, memberId: string): Promise<RevealedRecipient | null>
  /**
   * Runs `inspect` on the stored draw (state, roster, blocks and assignment from ONE read) and returns what it returns.
   * `inspect` must return flags and counts only. Null when the group is missing or has no assignment.
   */
  inspectDraw<T>(groupId: string, inspect: (view: DrawView) => T): Promise<T | null>
  /**
   * The whole group's pairs, by name, and ONLY when `allow` says the pairs are open. `allow` sees the group (never the map)
   * from the same read, so the answer and the data agree. When `allow` is false nothing is returned but `open: false`.
   * This is the one method that can return more than one pairing. Null when the group is missing.
   */
  readPairs(groupId: string, allow: (group: GroupCore) => boolean): Promise<{ open: false } | { open: true; pairs: PairNames[] } | null>
}

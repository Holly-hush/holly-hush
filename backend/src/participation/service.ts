import {
  LIMITS,
  cryptoRandomInt,
  pairsAreOpen,
  readyCount,
  revealWindow,
  type CreateGroupResponse,
  type CreateInviteResponse,
  type GroupStatus,
  type JoinResponse,
  type WishlistResponse,
} from '@holly-hush/shared'
import { requireHost, requireMember, subFromClaims } from '../auth.ts'
import { ServiceError } from '../errors.ts'
import type { Claims, Deps } from '../group/service.ts'
import type { GroupCore, GroupRepository, InviteRecord, StoredMember } from '../group/types.ts'
import { hashInviteCode, newGroupId, newInviteCode, newMemberId, normalizeInviteCode } from './codes.ts'
import { boundedText, budget, isoDate, wishlistItems } from './validate.ts'

/** Join retries this many times with a fresh read when the group changes under it. */
export const JOIN_ATTEMPTS = 4

const iso = (date: Date): string => date.toISOString().replace(/\.\d{3}Z$/, 'Z')
const clock = (deps: Deps): Date => (deps.now ? deps.now() : new Date())

async function load(repo: GroupRepository, groupId: string): Promise<GroupCore> {
  const group = await repo.get(groupId)
  if (!group) throw new ServiceError('NOT_FOUND')
  return group
}

function makeInvite(deps: Deps, groupId: string): { code: string; record: InviteRecord } {
  const randomInt = deps.randomInt ?? cryptoRandomInt
  const code = newInviteCode(randomInt)
  const normalized = normalizeInviteCode(code) as string
  const expiresAt = iso(new Date(clock(deps).getTime() + LIMITS.inviteValidHours * 3_600_000))
  return { code, record: { inviteHash: hashInviteCode(normalized), groupId, expiresAt } }
}

export async function createGroup(
  deps: Deps,
  claims: Claims,
  request: { name: unknown; budgetInr: unknown; exchangeDate: unknown; displayName: unknown },
): Promise<CreateGroupResponse> {
  const sub = subFromClaims(claims)
  const name = boundedText(request.name, LIMITS.groupNameLength)
  const budgetInr = budget(request.budgetInr)
  const exchangeDate = isoDate(request.exchangeDate)
  const displayName = boundedText(request.displayName, LIMITS.displayNameLength)

  const randomInt = deps.randomInt ?? cryptoRandomInt
  const groupId = newGroupId(randomInt)
  const host: StoredMember = {
    memberId: newMemberId(randomInt),
    sub,
    displayName,
    wishlist: [],
    revealed: false,
    matchUpdated: false,
  }
  const group: GroupCore = {
    groupId,
    name,
    budgetInr,
    exchangeDate,
    state: 'OPEN',
    version: 1,
    hostMemberId: host.memberId,
    members: [host],
    blocks: [],
  }
  const invite = makeInvite(deps, groupId)
  // The group and its invite lookup item are written in one transaction.
  await deps.repo.createWithInvite(group, invite.record)
  return { groupId, state: 'OPEN', version: 1, inviteCode: invite.code, inviteExpiresAt: invite.record.expiresAt }
}

export async function createInvite(deps: Deps, claims: Claims, groupId: string): Promise<CreateInviteResponse> {
  const sub = subFromClaims(claims)
  const group = await load(deps.repo, groupId)
  requireHost(group, sub)
  if (group.state !== 'OPEN') throw new ServiceError('WRONG_STATE')
  const invite = makeInvite(deps, groupId)
  const rotated = await deps.repo.rotateInvite(groupId, group.inviteHash, invite.record)
  // Not ok: the group left OPEN, or another request replaced the invite first. Nothing was changed.
  if (!rotated.ok) throw new ServiceError('VERSION_CONFLICT')
  return { inviteCode: invite.code, inviteExpiresAt: invite.record.expiresAt }
}

export async function join(
  deps: Deps,
  claims: Claims,
  request: { inviteCode: unknown; displayName: unknown },
): Promise<JoinResponse> {
  const sub = subFromClaims(claims)
  const displayName = boundedText(request.displayName, LIMITS.displayNameLength)
  const normalized = normalizeInviteCode(request.inviteCode)
  if (!normalized) throw new ServiceError('INVITE_INVALID')
  const inviteHash = hashInviteCode(normalized)

  const invite = await deps.repo.findInvite(inviteHash)
  // DynamoDB deletes expired items late, so expiry is checked here too.
  if (!invite || Date.parse(invite.expiresAt) <= clock(deps).getTime()) throw new ServiceError('INVITE_INVALID')

  const randomInt = deps.randomInt ?? cryptoRandomInt
  for (let attempt = 0; attempt < JOIN_ATTEMPTS; attempt++) {
    const group = await deps.repo.get(invite.groupId)
    // A replaced invite is deleted with its group item updated; if they ever disagree, trust the group item.
    if (!group || group.inviteHash !== inviteHash) throw new ServiceError('INVITE_INVALID')
    if (group.state !== 'OPEN') throw new ServiceError('WRONG_STATE')
    if (group.members.some((m) => m.sub === sub)) throw new ServiceError('ALREADY_MEMBER')
    if (group.members.length >= LIMITS.members.max) throw new ServiceError('GROUP_FULL')

    const member: StoredMember = {
      memberId: newMemberId(randomInt),
      sub,
      displayName,
      wishlist: [],
      revealed: false,
      matchUpdated: false,
    }
    // Bumps the version, so a draw computed from the old roster is refused.
    const result = await deps.repo.commit(group.groupId, { kind: 'JOIN', expectedVersion: group.version, member })
    if (result.ok) return { groupId: group.groupId, memberId: member.memberId }
    // The group changed under us. Read again and recheck everything, including ALREADY_MEMBER.
  }
  throw new ServiceError('VERSION_CONFLICT')
}

/** Explicit response object: no `sub`, no wishlist, no assignment. Blocks only for the host. */
export async function getGroupStatus(deps: Deps, claims: Claims, groupId: string): Promise<GroupStatus> {
  const sub = subFromClaims(claims)
  const group = await load(deps.repo, groupId)
  const me = requireMember(group, sub)
  const isHost = me.memberId === group.hostMemberId
  const flags = group.members.map((m) => m.ready === true)
  const now = clock(deps)
  const window = revealWindow(group.exchangeDate, now)
  return {
    groupId: group.groupId,
    name: group.name,
    budgetInr: group.budgetInr,
    exchangeDate: group.exchangeDate,
    state: group.state,
    version: group.version,
    memberCount: group.members.length,
    members: group.members.map((m) => ({
      memberId: m.memberId,
      displayName: m.displayName,
      hasWishlist: m.wishlist.length > 0,
    })),
    me: {
      memberId: me.memberId,
      role: isHost ? 'HOST' : 'MEMBER',
      hasWishlist: me.wishlist.length > 0,
      matchUpdated: me.matchUpdated,
      ready: me.ready === true,
    },
    // Counts only: how many have ticked, never who.
    reveal: {
      opensOn: group.exchangeDate,
      autoOpensOn: window.autoOpensOn,
      dayReached: window.dayReached,
      readyCount: readyCount(flags),
      pairsOpen: pairsAreOpen({ state: group.state, ready: flags, exchangeDate: group.exchangeDate, now }),
    },
    ...(isHost ? { blocks: group.blocks.map((b) => ({ memberAId: b.memberAId, memberBId: b.memberBId })) } : {}),
  }
}

export async function putWishlist(
  deps: Deps,
  claims: Claims,
  groupId: string,
  request: { items: unknown },
): Promise<WishlistResponse> {
  const sub = subFromClaims(claims)
  const group = await load(deps.repo, groupId)
  const me = requireMember(group, sub)
  if (group.state !== 'OPEN') throw new ServiceError('WRONG_STATE')
  const items = wishlistItems(request.items)
  // Conditional on the group still being OPEN, so a draw that lands in between wins and the list stays frozen.
  const result = await deps.repo.commit(groupId, { kind: 'SET_WISHLIST', memberId: me.memberId, items })
  if (!result.ok) throw new ServiceError(result.reason === 'NOT_FOUND' ? 'NOT_FOUND' : 'WRONG_STATE')
  return { items }
}

/** Only the caller's own list. */
export async function getWishlist(deps: Deps, claims: Claims, groupId: string): Promise<WishlistResponse> {
  const sub = subFromClaims(claims)
  const group = await load(deps.repo, groupId)
  const me = requireMember(group, sub)
  return { items: [...me.wishlist] }
}

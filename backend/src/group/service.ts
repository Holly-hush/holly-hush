import {
  LIMITS,
  checkInvariants,
  cryptoRandomInt,
  draw as solveDraw,
  repair as solveRepair,
  type Block,
  type DrawResponse,
  type IntegrityResponse,
  type PairsResponse,
  type RandomInt,
  type RemoveMemberResponse,
  type RevealResponse,
  type SetExclusionsResponse,
  type SetReadyResponse,
  everyoneReady,
  pairsAreOpen,
  readyCount,
  revealWindow,
} from '@holly-hush/shared'
import { requireHost, requireMember, subFromClaims } from '../auth.ts'
import { ServiceError } from '../errors.ts'
import type { GroupCore, GroupRepository } from './types.ts'

export interface Deps {
  repo: GroupRepository
  /** Cryptographic by default. Seeded in tests. */
  randomInt?: RandomInt
  /** Injectable clock, for invite expiry in tests. */
  now?: () => Date
}

/** The verified token claims, exactly as the authorizer provides them. */
export type Claims = Readonly<Record<string, unknown>> | null | undefined

/** Reveal retries this many times with a fresh read before giving up with VERSION_CONFLICT. */
export const REVEAL_ATTEMPTS = 4

async function load(repo: GroupRepository, groupId: string): Promise<GroupCore> {
  const group = await repo.get(groupId)
  if (!group) throw new ServiceError('NOT_FOUND')
  return group
}

function requireVersion(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) throw new ServiceError('VALIDATION_FAILED')
  return value
}

/** Checks the host's blocks. Returns them with duplicate pairs removed. Throws VALIDATION_FAILED otherwise. */
export function validateBlocks(group: GroupCore, blocks: unknown): Block[] {
  if (!Array.isArray(blocks) || blocks.length > LIMITS.blockedPairs.max) throw new ServiceError('VALIDATION_FAILED')
  const known = new Set(group.members.map((m) => m.memberId))
  const seen = new Set<string>()
  const clean: Block[] = []
  for (const item of blocks as unknown[]) {
    if (typeof item !== 'object' || item === null) throw new ServiceError('VALIDATION_FAILED')
    const a = (item as Record<string, unknown>)['memberAId']
    const b = (item as Record<string, unknown>)['memberBId']
    if (typeof a !== 'string' || typeof b !== 'string' || a === b) throw new ServiceError('VALIDATION_FAILED')
    if (!known.has(a) || !known.has(b)) throw new ServiceError('VALIDATION_FAILED')
    const key = a < b ? `${a}\u0000${b}` : `${b}\u0000${a}`
    if (seen.has(key)) continue
    seen.add(key)
    clean.push({ memberAId: a, memberBId: b })
  }
  return clean
}

export async function setExclusions(
  deps: Deps,
  claims: Claims,
  groupId: string,
  request: { expectedVersion: unknown; blocks: unknown },
): Promise<SetExclusionsResponse> {
  const sub = subFromClaims(claims)
  const group = await load(deps.repo, groupId)
  requireHost(group, sub)
  if (group.state !== 'OPEN') throw new ServiceError('WRONG_STATE')
  const expectedVersion = requireVersion(request.expectedVersion)
  const blocks = validateBlocks(group, request.blocks)
  if (group.version !== expectedVersion) throw new ServiceError('VERSION_CONFLICT')

  const result = await deps.repo.commit(groupId, { kind: 'SET_EXCLUSIONS', expectedVersion, blocks })
  if (!result.ok) throw new ServiceError('VERSION_CONFLICT')
  return { blocks, version: result.version }
}

export async function drawGroup(
  deps: Deps,
  claims: Claims,
  groupId: string,
  request: { expectedVersion: unknown },
): Promise<DrawResponse> {
  const sub = subFromClaims(claims)
  const group = await load(deps.repo, groupId)
  requireHost(group, sub)
  // State first: a second click on Draw is WRONG_STATE even though its version is now stale.
  if (group.state !== 'OPEN') throw new ServiceError('WRONG_STATE')
  const expectedVersion = requireVersion(request.expectedVersion)
  if (group.version !== expectedVersion) throw new ServiceError('VERSION_CONFLICT')
  if (group.members.length < LIMITS.members.min) throw new ServiceError('TOO_FEW_MEMBERS')

  const result = solveDraw({
    members: group.members.map((m) => m.memberId),
    blocked: group.blocks.map((b) => [b.memberAId, b.memberBId] as const),
    randomInt: deps.randomInt ?? cryptoRandomInt,
  })
  if (!result.ok) {
    if (result.reason === 'NO_VALID_DRAW') throw new ServiceError('DRAW_IMPOSSIBLE', result.blockedMemberIds)
    // Our own stored data failed validation. Never guess; report nothing about the data.
    throw new Error('stored group failed solver validation')
  }

  // One conditional write. If anything changed since the read, nothing is written.
  const commit = await deps.repo.commit(groupId, { kind: 'DRAW', expectedVersion, assignment: result.assignment })
  if (!commit.ok) throw new ServiceError('VERSION_CONFLICT')
  return { state: 'DRAWN', version: commit.version }
}

export async function revealRecipient(
  deps: Deps,
  claims: Claims,
  groupId: string,
  request: { confirmLock?: unknown },
): Promise<RevealResponse> {
  const sub = subFromClaims(claims)

  for (let attempt = 0; attempt < REVEAL_ATTEMPTS; attempt++) {
    const group = await load(deps.repo, groupId)
    const me = requireMember(group, sub)
    if (group.state === 'OPEN') throw new ServiceError('WRONG_STATE')

    if (group.state === 'DRAWN') {
      if (request.confirmLock !== true) throw new ServiceError('LOCK_CONFIRMATION_REQUIRED')
      // The first reveal locks the group, in a version-checked write, BEFORE anything is returned.
      const lock = await deps.repo.commit(groupId, { kind: 'FIRST_REVEAL', expectedVersion: group.version, memberId: me.memberId })
      if (!lock.ok) continue // something changed: read again and recheck from scratch
    } else if (!me.revealed || me.matchUpdated) {
      const mark = await deps.repo.commit(groupId, { kind: 'LATER_REVEAL', memberId: me.memberId })
      if (!mark.ok) continue
    }

    const recipient = await deps.repo.readRecipient(groupId, me.memberId)
    if (!recipient) throw new Error('locked group has no recipient for a member')
    return {
      receiverName: recipient.receiverName,
      ...(recipient.receiverCharacter ? { receiverCharacter: recipient.receiverCharacter } : {}),
      wishlist: [...recipient.wishlist],
      state: 'LOCKED',
    }
  }
  throw new ServiceError('VERSION_CONFLICT')
}

/**
 * Removes one member. The host removes anyone except themselves; a member removes only
 * themselves; never once the group is LOCKED. In DRAWN the draw is repaired in the same
 * single conditional write, and only counts are returned.
 */
export async function removeGroupMember(
  deps: Deps,
  claims: Claims,
  groupId: string,
  memberId: string,
  request: { expectedVersion: unknown },
): Promise<RemoveMemberResponse> {
  const sub = subFromClaims(claims)
  const group = await load(deps.repo, groupId)
  const me = requireMember(group, sub)
  if (!group.members.some((m) => m.memberId === memberId)) throw new ServiceError('NOT_FOUND')

  const isHost = me.memberId === group.hostMemberId
  // A member may only remove themselves.
  if (!isHost && memberId !== me.memberId) throw new ServiceError('NOT_HOST')
  // Past the check above, a request to remove the host can only come from the host.
  if (memberId === group.hostMemberId) throw new ServiceError('HOST_CANNOT_LEAVE')

  if (group.state === 'LOCKED') throw new ServiceError('LOCKED')
  const expectedVersion = requireVersion(request.expectedVersion)
  if (group.version !== expectedVersion) throw new ServiceError('VERSION_CONFLICT')
  if (group.members.length - 1 < LIMITS.members.min) throw new ServiceError('TOO_FEW_MEMBERS')

  const members = group.members.map((m) => m.memberId)
  const blocked = group.blocks.map((b) => [b.memberAId, b.memberBId] as const)
  const outcome = await deps.repo.removeMember(groupId, {
    memberId,
    expectedVersion,
    state: group.state,
    repair: (assignment) =>
      solveRepair({ assignment, members, blocked, leaver: memberId, randomInt: deps.randomInt ?? cryptoRandomInt }),
  })
  if (!outcome.ok) {
    if (outcome.reason === 'TOO_FEW_MEMBERS') throw new ServiceError('TOO_FEW_MEMBERS')
    if (outcome.reason === 'REPAIR_IMPOSSIBLE') throw new ServiceError('REPAIR_IMPOSSIBLE')
    throw new ServiceError(outcome.reason === 'NOT_FOUND' ? 'NOT_FOUND' : 'VERSION_CONFLICT')
  }
  return outcome.repair
    ? { removed: true, repair: { changed: outcome.repair.changed, preserved: outcome.repair.preserved }, version: outcome.version }
    : { removed: true, version: outcome.version }
}
/**
 * Lets any member see that the draw is valid, without seeing who got whom. The stored draw is checked inside the repository
 * and only four flags and two counts come out. Nothing is written: no version or state changes.
 */
export async function checkDraw(deps: Deps, claims: Claims, groupId: string): Promise<IntegrityResponse> {
  const sub = subFromClaims(claims)
  const group = await load(deps.repo, groupId)
  requireMember(group, sub)
  if (group.state === 'OPEN') throw new ServiceError('WRONG_STATE')

  const answer = await deps.repo.inspectDraw<IntegrityResponse | 'OPEN' | null>(groupId, (view) => {
    if (view.state === 'OPEN') return 'OPEN'
    const report = checkInvariants({ members: view.members, blocked: view.blocked, assignment: view.assignment })
    return {
      state: view.state,
      ok: report.ok,
      checks: {
        everyoneGivesOnce: report.everyoneGivesOnce,
        everyoneReceivesOnce: report.everyoneReceivesOnce,
        noSelfPair: report.noSelfPair,
        noBlockedPair: report.noBlockedPair,
      },
      memberCount: report.memberCount,
      assignmentCount: report.assignmentCount,
    }
  })
  // The state can change between the check above and this read: that is a wrong state, not a crash. A drawn group with no stored draw is bad data and stays an internal error.
  if (answer === 'OPEN') throw new ServiceError('WRONG_STATE')
  if (!answer) throw new Error('drawn group has no assignment')
  return answer
}

const readyFlags = (group: GroupCore): boolean[] => group.members.map((m) => m.ready === true)

/**
 * Final reveal: one member ticks (or unticks) "I am ready to reveal my pair". Only the caller's own flag, from the token.
 * Ticking opens on the exchange day (India time, from the server clock) and only while the group is LOCKED. Once the pairs are
 * open (everyone ticked, or the wait is over) nothing can change any more. Returns counts only.
 */
export async function setReady(deps: Deps, claims: Claims, groupId: string, request: { ready: unknown }): Promise<SetReadyResponse> {
  const sub = subFromClaims(claims)
  if (typeof request.ready !== 'boolean') throw new ServiceError('VALIDATION_FAILED')
  const ready = request.ready

  for (let attempt = 0; attempt < REVEAL_ATTEMPTS; attempt++) {
    const now = (deps.now ?? (() => new Date()))()
    const group = await load(deps.repo, groupId)
    const me = requireMember(group, sub)
    const flags = readyFlags(group)
    // Open already (everyone ticked, or the wait is over): the board is out and cannot be taken back.
    if (pairsAreOpen({ state: group.state, ready: flags, exchangeDate: group.exchangeDate, now })) throw new ServiceError('WRONG_STATE')
    if (group.state !== 'LOCKED') throw new ServiceError('WRONG_STATE')
    if (!revealWindow(group.exchangeDate, now).dayReached) throw new ServiceError('REVEAL_DAY_NOT_REACHED')

    if ((me.ready === true) === ready) {
      return { ready, readyCount: readyCount(flags), memberCount: group.members.length, pairsOpen: false, version: group.version }
    }
    const result = await deps.repo.commit(groupId, { kind: 'SET_READY', expectedVersion: group.version, memberId: me.memberId, ready })
    if (!result.ok) continue // something changed: read again and recheck from scratch

    const after = group.members.map((m) => (m.memberId === me.memberId ? ready : m.ready === true))
    return {
      ready,
      readyCount: readyCount(after),
      memberCount: group.members.length,
      pairsOpen: everyoneReady(after),
      version: result.version,
    }
  }
  throw new ServiceError('VERSION_CONFLICT')
}

/**
 * Final reveal: the whole group's pairs, first names only. The one route that returns the full list, and only to a member,
 * and only once the pairs are open. The repository makes that decision in the same read as the data.
 */
export async function getPairs(deps: Deps, claims: Claims, groupId: string): Promise<PairsResponse> {
  const sub = subFromClaims(claims)
  const group = await load(deps.repo, groupId)
  requireMember(group, sub)
  const now = (deps.now ?? (() => new Date()))()
  const answer = await deps.repo.readPairs(groupId, (g) =>
    pairsAreOpen({ state: g.state, ready: readyFlags(g), exchangeDate: g.exchangeDate, now }),
  )
  if (answer === null) throw new ServiceError('NOT_FOUND')
  if (!answer.open) throw new ServiceError('WRONG_STATE')
  return {
    pairs: answer.pairs.map((p) => ({
      giverName: p.giverName,
      receiverName: p.receiverName,
      ...(p.giverCharacter ? { giverCharacter: p.giverCharacter } : {}),
      ...(p.receiverCharacter ? { receiverCharacter: p.receiverCharacter } : {}),
    })),
  }
}

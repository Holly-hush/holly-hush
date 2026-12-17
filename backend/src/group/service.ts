import {
  LIMITS,
  cryptoRandomInt,
  draw as solveDraw,
  type Block,
  type DrawResponse,
  type RandomInt,
  type RevealResponse,
  type SetExclusionsResponse,
} from '@holly-hush/shared'
import { requireHost, requireMember, subFromClaims } from '../auth.ts'
import { ServiceError } from '../errors.ts'
import type { GroupCore, GroupRepository } from './types.ts'

export interface Deps {
  repo: GroupRepository
  /** Cryptographic by default. Seeded in tests. */
  randomInt?: RandomInt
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
    return { receiverName: recipient.receiverName, wishlist: [...recipient.wishlist], state: 'LOCKED' }
  }
  throw new ServiceError('VERSION_CONFLICT')
}

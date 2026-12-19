import type { Assignment } from '@holly-hush/shared'
import type {
  CommitResult,
  DrawView,
  GroupChange,
  GroupCore,
  GroupRepository,
  RemoveOutcome,
  RemoveRequest,
  InviteRecord,
  PairNames,
  RevealedRecipient,
  StoredMember,
} from './types.ts'

interface Row {
  core: GroupCore
  /** Giver id to recipient id. Kept apart from `core` and never returned by `get`. */
  assignment: Map<string, string> | null
}

function copyCore(core: GroupCore): GroupCore {
  return {
    ...core,
    members: core.members.map((m) => ({ ...m, wishlist: [...m.wishlist] })),
    blocks: core.blocks.map((b) => ({ ...b })),
  }
}

/**
 * In-memory repository for tests and local runs. It follows the same rules the
 * DynamoDB one must: every change is one conditional write, and reads never
 * include the assignment map. Methods are async so callers interleave the way
 * they would against a real database.
 */
export class InMemoryGroupRepository implements GroupRepository {
  private readonly rows = new Map<string, Row>()
  private readonly invites = new Map<string, InviteRecord>()
  private readonly userIndex = new Map<string, Set<string>>()

  async indexGroup(sub: string, groupId: string): Promise<void> {
    await Promise.resolve()
    const set = this.userIndex.get(sub) ?? new Set<string>()
    set.add(groupId)
    this.userIndex.set(sub, set)
  }

  async unindexGroup(sub: string, groupId: string): Promise<void> {
    await Promise.resolve()
    this.userIndex.get(sub)?.delete(groupId)
  }

  async listIndexedGroupIds(sub: string): Promise<string[]> {
    await Promise.resolve()
    return [...(this.userIndex.get(sub) ?? [])]
  }

  async getMany(groupIds: readonly string[]): Promise<GroupCore[]> {
    await Promise.resolve()
    const out: GroupCore[] = []
    for (const id of groupIds) {
      const row = this.rows.get(id)
      if (row) out.push(copyCore(row.core))
    }
    return out
  }

  async create(group: GroupCore): Promise<void> {
    await Promise.resolve()
    if (this.rows.has(group.groupId)) throw new Error('group already exists')
    this.rows.set(group.groupId, { core: copyCore(group), assignment: null })
  }

  async createWithInvite(group: GroupCore, invite: InviteRecord): Promise<void> {
    await Promise.resolve()
    // One transaction: both items are written, or neither.
    if (this.rows.has(group.groupId) || this.invites.has(invite.inviteHash)) throw new Error('already exists')
    this.rows.set(group.groupId, { core: copyCore({ ...group, inviteHash: invite.inviteHash }), assignment: null })
    this.invites.set(invite.inviteHash, { ...invite })
  }

  async findInvite(inviteHash: string): Promise<InviteRecord | null> {
    await Promise.resolve()
    const found = this.invites.get(inviteHash)
    return found ? { ...found } : null
  }

  async rotateInvite(groupId: string, oldHash: string | undefined, invite: InviteRecord): Promise<{ ok: boolean }> {
    await Promise.resolve()
    const row = this.rows.get(groupId)
    if (!row || row.core.state !== 'OPEN' || row.core.inviteHash !== oldHash || this.invites.has(invite.inviteHash)) {
      return { ok: false }
    }
    if (oldHash) this.invites.delete(oldHash)
    this.invites.set(invite.inviteHash, { ...invite })
    row.core = { ...row.core, inviteHash: invite.inviteHash }
    return { ok: true }
  }

  async get(groupId: string): Promise<GroupCore | null> {
    await Promise.resolve()
    const row = this.rows.get(groupId)
    return row ? copyCore(row.core) : null
  }

  async commit(groupId: string, change: GroupChange): Promise<CommitResult> {
    await Promise.resolve()
    const row = this.rows.get(groupId)
    if (!row) return { ok: false, reason: 'NOT_FOUND' }
    const core = row.core

    const updateMember = (memberId: string, patch: Partial<StoredMember>): boolean => {
      const index = core.members.findIndex((m) => m.memberId === memberId)
      if (index < 0) return false
      const next = core.members.map((m, i) => (i === index ? { ...m, ...patch } : m))
      row.core = { ...core, members: next }
      return true
    }

    switch (change.kind) {
      case 'SET_EXCLUSIONS': {
        if (core.version !== change.expectedVersion || core.state !== 'OPEN') return { ok: false, reason: 'STALE' }
        row.core = { ...core, blocks: change.blocks.map((b) => ({ ...b })), version: core.version + 1 }
        break
      }
      case 'DRAW': {
        if (core.version !== change.expectedVersion || core.state !== 'OPEN') return { ok: false, reason: 'STALE' }
        row.assignment = new Map(change.assignment)
        row.core = { ...core, state: 'DRAWN', version: core.version + 1 }
        break
      }
      case 'FIRST_REVEAL': {
        if (core.version !== change.expectedVersion || core.state !== 'DRAWN') return { ok: false, reason: 'STALE' }
        if (!updateMember(change.memberId, { revealed: true, matchUpdated: false })) return { ok: false, reason: 'STALE' }
        row.core = { ...row.core, state: 'LOCKED', version: core.version + 1 }
        break
      }
      case 'JOIN': {
        if (core.version !== change.expectedVersion || core.state !== 'OPEN') return { ok: false, reason: 'STALE' }
        if (core.members.some((m) => m.memberId === change.member.memberId)) return { ok: false, reason: 'STALE' }
        const joined = { ...change.member, wishlist: [...change.member.wishlist] }
        row.core = { ...core, members: [...core.members, joined], version: core.version + 1 }
        break
      }
      case 'SET_WISHLIST': {
        // No version bump. Only while OPEN, so wishlists freeze at the draw.
        if (core.state !== 'OPEN') return { ok: false, reason: 'STALE' }
        if (!updateMember(change.memberId, { wishlist: [...change.items] })) return { ok: false, reason: 'STALE' }
        break
      }
      case 'SET_CHARACTER': {
        // No version bump and any state: a picture never fights with host actions.
        const next = change.character === null ? { character: undefined } : { character: change.character }
        if (!updateMember(change.memberId, next)) return { ok: false, reason: 'STALE' }
        break
      }
      case 'SET_READY': {
        if (core.version !== change.expectedVersion || core.state !== 'LOCKED') return { ok: false, reason: 'STALE' }
        if (!updateMember(change.memberId, { ready: change.ready })) return { ok: false, reason: 'STALE' }
        row.core = { ...row.core, version: core.version + 1 }
        break
      }
      case 'LATER_REVEAL': {
        // No version bump: later reveals never make the host's expectedVersion stale.
        if (core.state !== 'LOCKED') return { ok: false, reason: 'STALE' }
        if (!updateMember(change.memberId, { revealed: true, matchUpdated: false })) return { ok: false, reason: 'STALE' }
        break
      }
    }
    return { ok: true, state: row.core.state, version: row.core.version }
  }

  async removeMember(groupId: string, request: RemoveRequest): Promise<RemoveOutcome> {
    await Promise.resolve()
    const row = this.rows.get(groupId)
    if (!row) return { ok: false, reason: 'NOT_FOUND' }
    const core = row.core
    if (core.version !== request.expectedVersion || core.state !== request.state) return { ok: false, reason: 'STALE' }
    if (!core.members.some((m) => m.memberId === request.memberId)) return { ok: false, reason: 'STALE' }

    let members = core.members.filter((m) => m.memberId !== request.memberId)
    const blocks = core.blocks.filter((b) => b.memberAId !== request.memberId && b.memberBId !== request.memberId)
    let assignment = row.assignment
    let counts: { changed: number; preserved: number } | undefined

    if (request.state === 'DRAWN') {
      if (!row.assignment) throw new Error('drawn group has no assignment')
      const result = request.repair(new Map(row.assignment))
      if (!result.ok) {
        if (result.reason === 'TOO_FEW_MEMBERS') return { ok: false, reason: 'TOO_FEW_MEMBERS' }
        if (result.reason === 'CANNOT_REPAIR') return { ok: false, reason: 'REPAIR_IMPOSSIBLE' }
        throw new Error('stored draw failed repair validation')
      }
      const affected = new Set(result.affectedMemberIds)
      members = members.map((m) => (affected.has(m.memberId) ? { ...m, matchUpdated: true } : m))
      assignment = new Map(result.assignment)
      counts = { changed: result.changed, preserved: result.preserved }
    }

    row.core = { ...core, members, blocks, version: core.version + 1 }
    row.assignment = assignment
    return counts ? { ok: true, version: core.version + 1, repair: counts } : { ok: true, version: core.version + 1 }
  }

  async readRecipient(groupId: string, memberId: string): Promise<RevealedRecipient | null> {
    await Promise.resolve()
    const row = this.rows.get(groupId)
    if (!row || row.core.state !== 'LOCKED' || !row.assignment) return null
    const recipientId = row.assignment.get(memberId)
    const recipient = row.core.members.find((m) => m.memberId === recipientId)
    if (!recipient) return null
    return { receiverName: recipient.displayName, ...(recipient.character ? { receiverCharacter: recipient.character } : {}), wishlist: [...recipient.wishlist] }
  }

  async inspectDraw<T>(groupId: string, inspect: (view: DrawView) => T): Promise<T | null> {
    await Promise.resolve()
    const row = this.rows.get(groupId)
    if (!row || !row.assignment) return null
    return inspect({
      state: row.core.state,
      members: row.core.members.map((m) => m.memberId),
      blocked: row.core.blocks.map((b) => [b.memberAId, b.memberBId] as const),
      assignment: new Map(row.assignment),
    })
  }

  async readPairs(groupId: string, allow: (group: GroupCore) => boolean): Promise<{ open: false } | { open: true; pairs: PairNames[] } | null> {
    await Promise.resolve()
    const row = this.rows.get(groupId)
    if (!row) return null
    if (!allow(copyCore(row.core))) return { open: false }
    if (!row.assignment) throw new Error('open group has no assignment')
    const find = (id: string) => {
      const found = row.core.members.find((m) => m.memberId === id)
      if (!found) throw new Error('stored pair names a member who is not in the group')
      return found
    }
    const pairs = row.core.members.map((m) => {
      const receiver = find(row.assignment!.get(m.memberId) ?? '')
      return {
        giverName: m.displayName,
        receiverName: receiver.displayName,
        ...(m.character ? { giverCharacter: m.character } : {}),
        ...(receiver.character ? { receiverCharacter: receiver.character } : {}),
      }
    })
    return { open: true, pairs }
  }

  // ---- Test helpers. Not part of GroupRepository; production code cannot reach them. ----

  /** Put a group straight into a state, with an assignment. For tests only. */
  seed(core: GroupCore, assignment?: Assignment): void {
    this.rows.set(core.groupId, { core: copyCore(core), assignment: assignment ? new Map(assignment) : null })
  }

  /** Simulates another request changing the group between a read and a write. For tests only. */
  bumpVersion(groupId: string): void {
    const row = this.rows.get(groupId)
    if (row) row.core = { ...row.core, version: row.core.version + 1 }
  }
}

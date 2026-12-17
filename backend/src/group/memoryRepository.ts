import type { Assignment } from '@holly-hush/shared'
import type { CommitResult, GroupChange, GroupCore, GroupRepository, RevealedRecipient, StoredMember } from './types.ts'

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

  async create(group: GroupCore): Promise<void> {
    await Promise.resolve()
    if (this.rows.has(group.groupId)) throw new Error('group already exists')
    this.rows.set(group.groupId, { core: copyCore(group), assignment: null })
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
      case 'LATER_REVEAL': {
        // No version bump: later reveals never make the host's expectedVersion stale.
        if (core.state !== 'LOCKED') return { ok: false, reason: 'STALE' }
        if (!updateMember(change.memberId, { revealed: true, matchUpdated: false })) return { ok: false, reason: 'STALE' }
        break
      }
    }
    return { ok: true, state: row.core.state, version: row.core.version }
  }

  async readRecipient(groupId: string, memberId: string): Promise<RevealedRecipient | null> {
    await Promise.resolve()
    const row = this.rows.get(groupId)
    if (!row || row.core.state !== 'LOCKED' || !row.assignment) return null
    const recipientId = row.assignment.get(memberId)
    const recipient = row.core.members.find((m) => m.memberId === recipientId)
    if (!recipient) return null
    return { receiverName: recipient.displayName, wishlist: [...recipient.wishlist] }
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

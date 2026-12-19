import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb'
import { BatchGetCommand, GetCommand, PutCommand, TransactWriteCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb'
import type { GroupState } from '@holly-hush/shared'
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

/** The only part of the DynamoDB document client this file uses. Lets tests inject a fake. */
export interface Sender {
  send(command: unknown): Promise<unknown>
}

interface StoredMemberItem {
  sub: string
  displayName: string
  wishlist: string[]
  revealed: boolean
  matchUpdated: boolean
  /** Final reveal tick. Missing on items written before this existed. */
  ready?: boolean
  /** The picked character id. Missing until chosen. */
  character?: string
  /** Join order, so reads return members in a stable order. */
  order: number
}

interface GroupItem {
  pk: string
  groupId: string
  name: string
  budgetInr: number
  exchangeDate: string
  state: GroupState
  version: number
  hostMemberId: string
  inviteHash?: string
  blocks: { memberAId: string; memberBId: string }[]
  members: Record<string, StoredMemberItem>
  /** Giver id to recipient id. Written once at the draw. No read returns it whole. */
  assignment?: Record<string, string>
}

const pkOf = (groupId: string): string => `GROUP#${groupId}`
const invitePkOf = (inviteHash: string): string => `INVITE#${inviteHash}`
const userPkOf = (sub: string): string => `USER#${sub}`

/**
 * Every read of the whole group names its attributes, and `assignment` is not
 * one of them. That is what stops any read from returning the pairings.
 */
const GROUP_PROJECTION = 'pk, groupId, #name, budgetInr, exchangeDate, #state, version, hostMemberId, inviteHash, blocks, members'
const GROUP_NAMES = { '#name': 'name', '#state': 'state' }

function toCore(item: GroupItem): GroupCore {
  const members: StoredMember[] = Object.entries(item.members)
    .sort(([, a], [, b]) => a.order - b.order)
    .map(([memberId, m]) => ({
      memberId,
      sub: m.sub,
      displayName: m.displayName,
      wishlist: [...m.wishlist],
      revealed: m.revealed,
      matchUpdated: m.matchUpdated,
      ready: m.ready === true,
      ...(m.character ? { character: m.character } : {}),
    }))
  return {
    groupId: item.groupId,
    name: item.name,
    budgetInr: item.budgetInr,
    exchangeDate: item.exchangeDate,
    state: item.state,
    version: item.version,
    hostMemberId: item.hostMemberId,
    ...(item.inviteHash ? { inviteHash: item.inviteHash } : {}),
    members,
    blocks: item.blocks.map((b) => ({ ...b })),
  }
}

function isConditionFailure(err: unknown): boolean {
  return err instanceof ConditionalCheckFailedException || (err as { name?: string } | null)?.name === 'ConditionalCheckFailedException'
}

/**
 * DynamoDB repository. One item per group. Every change is ONE UpdateItem with a
 * condition on `version` and `state`, so a stale writer changes nothing.
 * Not yet run against a real table: see docs/status.md.
 */
export class DynamoGroupRepository implements GroupRepository {
  private readonly client: Sender
  private readonly tableName: string

  constructor(client: Sender, tableName: string) {
    this.client = client
    this.tableName = tableName
  }

  private buildItem(group: GroupCore): GroupItem {
    const members: Record<string, StoredMemberItem> = {}
    group.members.forEach((m, order) => {
      members[m.memberId] = {
        sub: m.sub,
        displayName: m.displayName,
        wishlist: [...m.wishlist],
        revealed: m.revealed,
        matchUpdated: m.matchUpdated,
        ready: m.ready === true,
        order,
      }
    })
    const item: GroupItem = {
      pk: pkOf(group.groupId),
      groupId: group.groupId,
      name: group.name,
      budgetInr: group.budgetInr,
      exchangeDate: group.exchangeDate,
      state: group.state,
      version: group.version,
      hostMemberId: group.hostMemberId,
      blocks: group.blocks.map((b) => ({ ...b })),
      ...(group.inviteHash ? { inviteHash: group.inviteHash } : {}),
      members,
    }
    return item
  }

  async indexGroup(sub: string, groupId: string): Promise<void> {
    // ADD to a string set: idempotent, and never a read-modify-write, so two joins at once cannot lose one.
    await this.client.send(
      new UpdateCommand({
        TableName: this.tableName,
        Key: { pk: userPkOf(sub) },
        UpdateExpression: 'ADD groupIds :g',
        ExpressionAttributeValues: { ':g': new Set([groupId]) },
      }),
    )
  }

  async unindexGroup(sub: string, groupId: string): Promise<void> {
    await this.client.send(
      new UpdateCommand({
        TableName: this.tableName,
        Key: { pk: userPkOf(sub) },
        UpdateExpression: 'DELETE groupIds :g',
        ExpressionAttributeValues: { ':g': new Set([groupId]) },
      }),
    )
  }

  async listIndexedGroupIds(sub: string): Promise<string[]> {
    const read = (await this.client.send(
      new GetCommand({ TableName: this.tableName, Key: { pk: userPkOf(sub) }, ConsistentRead: true, ProjectionExpression: 'groupIds' }),
    )) as { Item?: { groupIds?: Set<string> | string[] } }
    const ids = read.Item?.groupIds
    return ids ? [...ids] : []
  }

  async getMany(groupIds: readonly string[]): Promise<GroupCore[]> {
    if (groupIds.length === 0) return []
    const out: GroupCore[] = []
    // BatchGet takes up to 100 keys; the list is capped far below that. Unprocessed keys are retried a few times.
    let keys: { pk: string }[] = groupIds.map((id) => ({ pk: pkOf(id) }))
    for (let attempt = 0; attempt < 3 && keys.length > 0; attempt++) {
      const res = (await this.client.send(
        new BatchGetCommand({
          RequestItems: {
            [this.tableName]: { Keys: keys, ConsistentRead: true, ProjectionExpression: GROUP_PROJECTION, ExpressionAttributeNames: GROUP_NAMES },
          },
        }),
      )) as { Responses?: Record<string, GroupItem[]>; UnprocessedKeys?: Record<string, { Keys: { pk: string }[] }> }
      for (const item of res.Responses?.[this.tableName] ?? []) out.push(toCore(item))
      keys = res.UnprocessedKeys?.[this.tableName]?.Keys ?? []
    }
    return out
  }

  async create(group: GroupCore): Promise<void> {
    await this.client.send(
      new PutCommand({ TableName: this.tableName, Item: this.buildItem(group), ConditionExpression: 'attribute_not_exists(pk)' }),
    )
  }

  private inviteItem(invite: InviteRecord): Record<string, unknown> {
    // `ttl` is epoch seconds. DynamoDB deletes late, so readers also check `expiresAt`.
    return {
      pk: invitePkOf(invite.inviteHash),
      groupId: invite.groupId,
      expiresAt: invite.expiresAt,
      ttl: Math.floor(Date.parse(invite.expiresAt) / 1000),
    }
  }

  async createWithInvite(group: GroupCore, invite: InviteRecord): Promise<void> {
    // One transaction: the group and its invite lookup item are written together, or not at all.
    await this.client.send(
      new TransactWriteCommand({
        TransactItems: [
          { Put: { TableName: this.tableName, Item: this.buildItem({ ...group, inviteHash: invite.inviteHash }), ConditionExpression: 'attribute_not_exists(pk)' } },
          { Put: { TableName: this.tableName, Item: this.inviteItem(invite), ConditionExpression: 'attribute_not_exists(pk)' } },
        ],
      }),
    )
  }

  async findInvite(inviteHash: string): Promise<InviteRecord | null> {
    const out = (await this.client.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { pk: invitePkOf(inviteHash) },
        ConsistentRead: true,
        ProjectionExpression: 'groupId, expiresAt',
      }),
    )) as { Item?: { groupId?: string; expiresAt?: string } }
    const item = out.Item
    if (!item || typeof item.groupId !== 'string' || typeof item.expiresAt !== 'string') return null
    return { inviteHash, groupId: item.groupId, expiresAt: item.expiresAt }
  }

  async rotateInvite(groupId: string, oldHash: string | undefined, invite: InviteRecord): Promise<{ ok: boolean }> {
    const names: Record<string, string> = { '#state': 'state' }
    const values: Record<string, unknown> = { ':open': 'OPEN', ':next': invite.inviteHash }
    let condition = 'attribute_exists(pk) AND #state = :open AND '
    if (oldHash) {
      condition += 'inviteHash = :old'
      values[':old'] = oldHash
    } else {
      condition += 'attribute_not_exists(inviteHash)'
    }
    const items: unknown[] = [
      {
        Update: {
          TableName: this.tableName,
          Key: { pk: pkOf(groupId) },
          UpdateExpression: 'SET inviteHash = :next',
          ConditionExpression: condition,
          ExpressionAttributeNames: names,
          ExpressionAttributeValues: values,
        },
      },
      { Put: { TableName: this.tableName, Item: this.inviteItem(invite), ConditionExpression: 'attribute_not_exists(pk)' } },
    ]
    if (oldHash) items.push({ Delete: { TableName: this.tableName, Key: { pk: invitePkOf(oldHash) } } })
    try {
      await this.client.send(new TransactWriteCommand({ TransactItems: items as never }))
      return { ok: true }
    } catch (err) {
      if ((err as { name?: string } | null)?.name === 'TransactionCanceledException') return { ok: false }
      throw err
    }
  }

  async get(groupId: string): Promise<GroupCore | null> {
    const out = (await this.client.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { pk: pkOf(groupId) },
        ConsistentRead: true,
        ProjectionExpression: GROUP_PROJECTION,
        ExpressionAttributeNames: GROUP_NAMES,
      }),
    )) as { Item?: GroupItem }
    return out.Item ? toCore(out.Item) : null
  }

  async commit(groupId: string, change: GroupChange): Promise<CommitResult> {
    const key = { pk: pkOf(groupId) }
    const names: Record<string, string> = { '#state': 'state', '#version': 'version' }
    const values: Record<string, unknown> = {}
    let update: string
    let condition: string

    switch (change.kind) {
      case 'SET_EXCLUSIONS':
        update = 'SET blocks = :blocks, #version = :next'
        condition = 'attribute_exists(pk) AND #version = :expected AND #state = :open'
        values[':blocks'] = change.blocks.map((b) => ({ ...b }))
        values[':expected'] = change.expectedVersion
        values[':next'] = change.expectedVersion + 1
        values[':open'] = 'OPEN'
        break
      case 'DRAW':
        update = 'SET #state = :drawn, assignment = :assignment, #version = :next'
        condition = 'attribute_exists(pk) AND #version = :expected AND #state = :open'
        values[':assignment'] = Object.fromEntries(change.assignment)
        values[':expected'] = change.expectedVersion
        values[':next'] = change.expectedVersion + 1
        values[':open'] = 'OPEN'
        values[':drawn'] = 'DRAWN'
        break
      case 'FIRST_REVEAL':
        names['#m'] = change.memberId
        update = 'SET #state = :locked, #version = :next, members.#m.revealed = :yes, members.#m.matchUpdated = :no'
        condition = 'attribute_exists(pk) AND #version = :expected AND #state = :drawn AND attribute_exists(members.#m)'
        values[':expected'] = change.expectedVersion
        values[':next'] = change.expectedVersion + 1
        values[':drawn'] = 'DRAWN'
        values[':locked'] = 'LOCKED'
        values[':yes'] = true
        values[':no'] = false
        break
      case 'JOIN':
        names['#m'] = change.member.memberId
        update = 'SET members.#m = :member, #version = :next'
        condition =
          'attribute_exists(pk) AND #version = :expected AND #state = :open AND attribute_not_exists(members.#m)'
        values[':member'] = {
          sub: change.member.sub,
          displayName: change.member.displayName,
          wishlist: [...change.member.wishlist],
          revealed: false,
          matchUpdated: false,
          ready: false,
          // Join time in ms, so members read back in join order and never tie with a later joiner.
          order: Date.now(),
        }
        values[':expected'] = change.expectedVersion
        values[':next'] = change.expectedVersion + 1
        values[':open'] = 'OPEN'
        break
      case 'SET_WISHLIST':
        // No version bump. Conditional on OPEN, so wishlists freeze at the draw.
        names['#m'] = change.memberId
        update = 'SET members.#m.wishlist = :items'
        condition = 'attribute_exists(pk) AND #state = :open AND attribute_exists(members.#m)'
        values[':items'] = [...change.items]
        values[':open'] = 'OPEN'
        break
      case 'SET_CHARACTER':
        // No version bump and any state. Only the caller's own member entry is touched.
        names['#m'] = change.memberId
        names['#c'] = 'character'
        if (change.character === null) {
          update = 'REMOVE members.#m.#c'
        } else {
          update = 'SET members.#m.#c = :character'
          values[':character'] = change.character
        }
        condition = 'attribute_exists(pk) AND attribute_exists(members.#m)'
        break
      case 'SET_READY':
        // Version-checked and only while LOCKED: the last tick and an untick are serialised by the version.
        names['#m'] = change.memberId
        update = 'SET members.#m.ready = :ready, #version = :next'
        condition = 'attribute_exists(pk) AND #version = :expected AND #state = :locked AND attribute_exists(members.#m)'
        values[':ready'] = change.ready
        values[':expected'] = change.expectedVersion
        values[':next'] = change.expectedVersion + 1
        values[':locked'] = 'LOCKED'
        break
      case 'LATER_REVEAL':
        // No version bump: later reveals never make the host's expectedVersion stale.
        names['#m'] = change.memberId
        update = 'SET members.#m.revealed = :yes, members.#m.matchUpdated = :no'
        condition = 'attribute_exists(pk) AND #state = :locked AND attribute_exists(members.#m)'
        values[':locked'] = 'LOCKED'
        values[':yes'] = true
        values[':no'] = false
        break
    }
    // Do not send names the expression does not use: DynamoDB rejects unused aliases.
    if (!update.includes('#version') && !condition.includes('#version')) delete names['#version']
    if (!update.includes('#state') && !condition.includes('#state')) delete names['#state']

    try {
      // ReturnValues NONE: nothing comes back, so the Lambda never holds the assignment it just wrote.
      await this.client.send(
        new UpdateCommand({
          TableName: this.tableName,
          Key: key,
          UpdateExpression: update,
          ConditionExpression: condition,
          ExpressionAttributeNames: names,
          // DynamoDB rejects an empty values map (a REMOVE has no values), so it is sent only when there is something in it.
          ...(Object.keys(values).length > 0 ? { ExpressionAttributeValues: values } : {}),
          ReturnValues: 'NONE',
        }),
      )
      // The condition held, so the new state and version are known without reading them back.
      if (change.kind === 'LATER_REVEAL' || change.kind === 'SET_WISHLIST' || change.kind === 'SET_CHARACTER') {
        const fresh = await this.get(groupId) // these writes do not bump the version
        return fresh ? { ok: true, state: fresh.state, version: fresh.version } : { ok: false, reason: 'NOT_FOUND' }
      }
      const state: GroupState = change.kind === 'DRAW' ? 'DRAWN' : change.kind === 'FIRST_REVEAL' || change.kind === 'SET_READY' ? 'LOCKED' : 'OPEN'
      return { ok: true, state, version: change.expectedVersion + 1 }
    } catch (err) {
      if (!isConditionFailure(err)) throw err
      // Nothing was written. Say whether the group exists at all.
      const exists = await this.get(groupId)
      return { ok: false, reason: exists ? 'STALE' : 'NOT_FOUND' }
    }
  }

  async removeMember(groupId: string, request: RemoveRequest): Promise<RemoveOutcome> {
    // Read what the repair needs. The assignment is read ONLY for a DRAWN group, handed to the
    // repair function, and never returned. The write below is conditional on the same version.
    const drawn = request.state === 'DRAWN'
    const read = (await this.client.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { pk: pkOf(groupId) },
        ConsistentRead: true,
        ProjectionExpression: drawn ? '#state, #version, blocks, assignment' : '#state, #version, blocks',
        ExpressionAttributeNames: { '#state': 'state', '#version': 'version' },
      }),
    )) as { Item?: { state: GroupState; version: number; blocks: { memberAId: string; memberBId: string }[]; assignment?: Record<string, string> } }
    const item = read.Item
    if (!item) return { ok: false, reason: 'NOT_FOUND' }
    if (item.version !== request.expectedVersion || item.state !== request.state) return { ok: false, reason: 'STALE' }

    const blocks = item.blocks.filter((b) => b.memberAId !== request.memberId && b.memberBId !== request.memberId)
    const names: Record<string, string> = { '#state': 'state', '#version': 'version', '#leaver': request.memberId }
    const values: Record<string, unknown> = {
      ':blocks': blocks,
      ':expected': request.expectedVersion,
      ':next': request.expectedVersion + 1,
      ':state': request.state,
    }
    const sets = ['blocks = :blocks', '#version = :next']
    let counts: { changed: number; preserved: number } | undefined

    if (drawn) {
      if (!item.assignment) throw new Error('drawn group has no assignment')
      const result = request.repair(new Map(Object.entries(item.assignment)))
      if (!result.ok) {
        if (result.reason === 'TOO_FEW_MEMBERS') return { ok: false, reason: 'TOO_FEW_MEMBERS' }
        if (result.reason === 'CANNOT_REPAIR') return { ok: false, reason: 'REPAIR_IMPOSSIBLE' }
        throw new Error('stored draw failed repair validation')
      }
      sets.push('assignment = :assignment')
      values[':assignment'] = Object.fromEntries(result.assignment)
      values[':yes'] = true
      result.affectedMemberIds.forEach((id, i) => {
        names[`#a${i}`] = id
        sets.push(`members.#a${i}.matchUpdated = :yes`)
      })
      counts = { changed: result.changed, preserved: result.preserved }
    }

    try {
      await this.client.send(
        new UpdateCommand({
          TableName: this.tableName,
          Key: { pk: pkOf(groupId) },
          UpdateExpression: `SET ${sets.join(', ')} REMOVE members.#leaver`,
          ConditionExpression: 'attribute_exists(pk) AND #version = :expected AND #state = :state AND attribute_exists(members.#leaver)',
          ExpressionAttributeNames: names,
          ExpressionAttributeValues: values,
          ReturnValues: 'NONE',
        }),
      )
    } catch (err) {
      if (!isConditionFailure(err)) throw err
      return { ok: false, reason: 'STALE' }
    }
    return counts
      ? { ok: true, version: request.expectedVersion + 1, repair: counts }
      : { ok: true, version: request.expectedVersion + 1 }
  }

  async inspectDraw<T>(groupId: string, inspect: (view: DrawView) => T): Promise<T | null> {
    // ONE read, so the roster, the blocks and the assignment agree. The map is handed to `inspect` and never returned.
    const read = (await this.client.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { pk: pkOf(groupId) },
        ConsistentRead: true,
        ProjectionExpression: '#state, blocks, assignment, members',
        ExpressionAttributeNames: { '#state': 'state' },
      }),
    )) as {
      Item?: {
        state: GroupState
        blocks: { memberAId: string; memberBId: string }[]
        assignment?: Record<string, string>
        members: Record<string, unknown>
      }
    }
    const item = read.Item
    if (!item || !item.assignment) return null
    return inspect({
      state: item.state,
      members: Object.keys(item.members),
      blocked: item.blocks.map((b) => [b.memberAId, b.memberBId] as const),
      assignment: new Map(Object.entries(item.assignment)),
    })
  }

  async readPairs(groupId: string, allow: (group: GroupCore) => boolean): Promise<{ open: false } | { open: true; pairs: PairNames[] } | null> {
    // ONE read. `assignment` is named here, and only here, so this is the one read that can carry the whole map.
    const read = (await this.client.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { pk: pkOf(groupId) },
        ConsistentRead: true,
        ProjectionExpression: `${GROUP_PROJECTION}, assignment`,
        ExpressionAttributeNames: GROUP_NAMES,
      }),
    )) as { Item?: GroupItem }
    const item = read.Item
    if (!item) return null
    const core = toCore(item)
    // The map is dropped here unless the group's pairs are open.
    if (!allow(core)) return { open: false }
    if (!item.assignment) throw new Error('open group has no assignment')
    const assignment = item.assignment
    const find = (id: string | undefined) => {
      const found = core.members.find((m) => m.memberId === id)
      if (!found) throw new Error('stored pair names a member who is not in the group')
      return found
    }
    return {
      open: true,
      pairs: core.members.map((m) => {
        const receiver = find(assignment[m.memberId])
        return {
          giverName: m.displayName,
          receiverName: receiver.displayName,
          ...(m.character ? { giverCharacter: m.character } : {}),
          ...(receiver.character ? { receiverCharacter: receiver.character } : {}),
        }
      }),
    }
  }

  async readRecipient(groupId: string, memberId: string): Promise<RevealedRecipient | null> {
    // Step 1: project exactly ONE pairing, this member's own entry in the assignment map.
    const first = (await this.client.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { pk: pkOf(groupId) },
        ConsistentRead: true,
        ProjectionExpression: '#state, assignment.#giver',
        ExpressionAttributeNames: { '#state': 'state', '#giver': memberId },
      }),
    )) as { Item?: { state?: GroupState; assignment?: Record<string, string> } }
    if (!first.Item || first.Item.state !== 'LOCKED') return null
    const recipientId = first.Item.assignment?.[memberId]
    if (!recipientId) return null

    // Step 2: only the recipient's name and wishlist, not the whole members map.
    // A LOCKED group never changes its roster, so the two reads agree.
    const second = (await this.client.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { pk: pkOf(groupId) },
        ConsistentRead: true,
        ProjectionExpression: 'members.#recipient.displayName, members.#recipient.wishlist, members.#recipient.#character',
        ExpressionAttributeNames: { '#recipient': recipientId, '#character': 'character' },
      }),
    )) as { Item?: { members?: Record<string, Pick<StoredMemberItem, 'displayName' | 'wishlist' | 'character'>> } }
    const recipient = second.Item?.members?.[recipientId]
    if (!recipient) return null
    return { receiverName: recipient.displayName, ...(recipient.character ? { receiverCharacter: recipient.character } : {}), wishlist: [...recipient.wishlist] }
  }
}

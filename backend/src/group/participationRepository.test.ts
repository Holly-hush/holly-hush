import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb'
import { GetCommand, TransactWriteCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb'
import { describe, expect, it } from 'vitest'
import { DynamoGroupRepository, type Sender } from './dynamoRepository.ts'
import { member, openGroup } from './testkit.ts'

/** Checks the requests the repository would send. They do NOT prove behaviour on a real table. */
class Recorder implements Sender {
  readonly sent: { name: string; input: Record<string, any> }[] = []
  private readonly respond: (name: string, input: Record<string, any>) => unknown
  constructor(respond: (name: string, input: Record<string, any>) => unknown = () => ({})) {
    this.respond = respond
  }
  async send(command: unknown): Promise<unknown> {
    const c = command as { constructor: { name: string }; input: Record<string, any> }
    this.sent.push({ name: c.constructor.name, input: c.input })
    return this.respond(c.constructor.name, c.input)
  }
}

function aliasesMatch(input: Record<string, any>): boolean {
  const expressions = [input['UpdateExpression'], input['ConditionExpression'], input['ProjectionExpression']].filter(Boolean).join(' ')
  const usedNames = new Set(expressions.match(/#[A-Za-z0-9_]+/g) ?? [])
  const usedValues = new Set(expressions.match(/:[A-Za-z0-9_]+/g) ?? [])
  const names = new Set(Object.keys(input['ExpressionAttributeNames'] ?? {}))
  const values = new Set(Object.keys(input['ExpressionAttributeValues'] ?? {}))
  const same = (a: Set<string>, b: Set<string>) => a.size === b.size && [...a].every((x) => b.has(x))
  return same(usedNames, names) && same(usedValues, values)
}

const conditionFailed = () => new ConditionalCheckFailedException({ message: 'x', $metadata: {} })
const cancelled = () => Object.assign(new Error('cancelled'), { name: 'TransactionCanceledException' })
const invite = { inviteHash: 'h'.repeat(64), groupId: 'g1', expiresAt: '2026-12-19T06:00:00Z' }

describe('DynamoGroupRepository: invites', () => {
  it('createWithInvite writes the group and the lookup item in ONE transaction, neither overwriting', async () => {
    const rec = new Recorder()
    await new DynamoGroupRepository(rec, 'T').createWithInvite(openGroup(1), invite)
    expect(rec.sent).toHaveLength(1)
    expect(rec.sent[0]!.name).toBe(TransactWriteCommand.name)
    const [groupPut, invitePut] = rec.sent[0]!.input['TransactItems']
    expect(groupPut.Put.Item.pk).toBe('GROUP#g1')
    expect(groupPut.Put.Item.inviteHash).toBe(invite.inviteHash)
    expect(groupPut.Put.ConditionExpression).toBe('attribute_not_exists(pk)')
    expect(invitePut.Put.Item).toEqual({
      pk: `INVITE#${invite.inviteHash}`,
      groupId: 'g1',
      expiresAt: '2026-12-19T06:00:00Z',
      ttl: Math.floor(Date.parse('2026-12-19T06:00:00Z') / 1000),
    })
    expect(invitePut.Put.ConditionExpression).toBe('attribute_not_exists(pk)')
  })

  it('findInvite projects only the group id and expiry, consistently', async () => {
    const rec = new Recorder(() => ({ Item: { groupId: 'g1', expiresAt: invite.expiresAt } }))
    expect(await new DynamoGroupRepository(rec, 'T').findInvite(invite.inviteHash)).toEqual(invite)
    const get = rec.sent[0]!
    expect(get.name).toBe(GetCommand.name)
    expect(get.input['Key']).toEqual({ pk: `INVITE#${invite.inviteHash}` })
    expect(get.input['ConsistentRead']).toBe(true)
    expect(get.input['ProjectionExpression']).toBe('groupId, expiresAt')
    expect(await new DynamoGroupRepository(new Recorder(() => ({})), 'T').findInvite('x')).toBeNull()
  })

  it('rotateInvite updates the group, writes the new item and deletes the old one in ONE transaction', async () => {
    const rec = new Recorder()
    const result = await new DynamoGroupRepository(rec, 'T').rotateInvite('g1', 'old-hash', invite)
    expect(result).toEqual({ ok: true })
    expect(rec.sent).toHaveLength(1)
    const [update, put, del] = rec.sent[0]!.input['TransactItems']
    expect(update.Update.ConditionExpression).toBe('attribute_exists(pk) AND #state = :open AND inviteHash = :old')
    expect(update.Update.ExpressionAttributeValues[':old']).toBe('old-hash')
    expect(aliasesMatch(update.Update)).toBe(true)
    expect(put.Put.Item.pk).toBe(`INVITE#${invite.inviteHash}`)
    expect(del.Delete.Key).toEqual({ pk: 'INVITE#old-hash' })
  })

  it('rotateInvite with no old invite requires there to be none, and deletes nothing', async () => {
    const rec = new Recorder()
    await new DynamoGroupRepository(rec, 'T').rotateInvite('g1', undefined, invite)
    const items = rec.sent[0]!.input['TransactItems']
    expect(items).toHaveLength(2)
    expect(items[0].Update.ConditionExpression).toContain('attribute_not_exists(inviteHash)')
    expect(aliasesMatch(items[0].Update)).toBe(true)
  })

  it('rotateInvite reports a cancelled transaction as not ok and rethrows anything else', async () => {
    const lost = new Recorder(() => {
      throw cancelled()
    })
    expect(await new DynamoGroupRepository(lost, 'T').rotateInvite('g1', 'old', invite)).toEqual({ ok: false })
    const broken = new Recorder(() => {
      throw new Error('throttled')
    })
    await expect(new DynamoGroupRepository(broken, 'T').rotateInvite('g1', 'old', invite)).rejects.toThrow('throttled')
  })
})

describe('DynamoGroupRepository: join and wishlist', () => {
  it('JOIN is one conditional update on version and OPEN, refusing an existing member id', async () => {
    const rec = new Recorder()
    const result = await new DynamoGroupRepository(rec, 'T').commit('g1', {
      kind: 'JOIN',
      expectedVersion: 3,
      member: member(7, { wishlist: [] }),
    })
    expect(result).toEqual({ ok: true, state: 'OPEN', version: 4 })
    expect(rec.sent).toHaveLength(1)
    const input = rec.sent[0]!.input
    expect(rec.sent[0]!.name).toBe(UpdateCommand.name)
    expect(input['UpdateExpression']).toBe('SET members.#m = :member, #version = :next')
    expect(input['ConditionExpression']).toBe(
      'attribute_exists(pk) AND #version = :expected AND #state = :open AND attribute_not_exists(members.#m)',
    )
    expect(input['ExpressionAttributeNames']['#m']).toBe('m7')
    expect(input['ExpressionAttributeValues'][':expected']).toBe(3)
    expect(input['ExpressionAttributeValues'][':next']).toBe(4)
    expect(input['ExpressionAttributeValues'][':member']).toMatchObject({
      sub: 'sub-7',
      wishlist: [],
      revealed: false,
      matchUpdated: false,
    })
    expect(input['ReturnValues']).toBe('NONE')
    expect(aliasesMatch(input)).toBe(true)
  })

  it('JOIN that loses the condition changes nothing and says STALE', async () => {
    let call = 0
    const rec = new Recorder((name) => {
      call++
      if (name === UpdateCommand.name) throw conditionFailed()
      return { Item: { ...openGroup(2), pk: 'GROUP#g1', members: {} } }
    })
    const result = await new DynamoGroupRepository(rec, 'T').commit('g1', { kind: 'JOIN', expectedVersion: 3, member: member(7) })
    expect(result).toEqual({ ok: false, reason: 'STALE' })
    expect(call).toBe(2)
  })

  it('SET_WISHLIST touches only the caller own list, only while OPEN, with no version bump', async () => {
    const rec = new Recorder(() => ({ Item: { pk: 'GROUP#g1', groupId: 'g1', state: 'OPEN', version: 5, members: {}, blocks: [] } }))
    const result = await new DynamoGroupRepository(rec, 'T').commit('g1', { kind: 'SET_WISHLIST', memberId: 'm2', items: ['mug'] })
    expect(result).toMatchObject({ ok: true, state: 'OPEN', version: 5 })
    const input = rec.sent[0]!.input
    expect(input['UpdateExpression']).toBe('SET members.#m.wishlist = :items')
    expect(input['UpdateExpression']).not.toMatch(/version/)
    expect(input['ConditionExpression']).toBe('attribute_exists(pk) AND #state = :open AND attribute_exists(members.#m)')
    expect(input['ExpressionAttributeNames']).toEqual({ '#state': 'state', '#m': 'm2' })
    expect(input['ExpressionAttributeValues'][':items']).toEqual(['mug'])
    expect(aliasesMatch(input)).toBe(true)
  })

  it('get also reads the active invite hash, never the assignment', async () => {
    const rec = new Recorder(() => ({}))
    await new DynamoGroupRepository(rec, 'T').get('g1')
    const projection = rec.sent[0]!.input['ProjectionExpression'] as string
    expect(projection).toContain('inviteHash')
    expect(projection).not.toContain('assignment')
  })
})

import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb'
import { GetCommand, PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb'
import { describe, expect, it } from 'vitest'
import { DynamoGroupRepository, type Sender } from './dynamoRepository.ts'
import { openGroup } from './testkit.ts'

/**
 * These tests check the requests the repository would send. They do NOT prove
 * the behaviour on a real table: that needs the deployed stack (see docs/status.md).
 */
class Recorder implements Sender {
  readonly sent: { name: string; input: Record<string, any> }[] = []
  private readonly respond: (name: string, input: Record<string, any>) => unknown
  constructor(respond: (name: string, input: Record<string, any>) => unknown) {
    this.respond = respond
  }
  async send(command: unknown): Promise<unknown> {
    const c = command as { constructor: { name: string }; input: Record<string, any> }
    this.sent.push({ name: c.constructor.name, input: c.input })
    return this.respond(c.constructor.name, c.input)
  }
}

const conditionFailed = () => new ConditionalCheckFailedException({ message: 'x', $metadata: {} })

/** DynamoDB rejects an alias that is defined but unused, or used but undefined. */
function aliasesMatch(input: Record<string, any>): boolean {
  const expressions = [input['UpdateExpression'], input['ConditionExpression'], input['ProjectionExpression']].filter(Boolean).join(' ')
  const usedNames = new Set(expressions.match(/#[A-Za-z0-9_]+/g) ?? [])
  const usedValues = new Set(expressions.match(/:[A-Za-z0-9_]+/g) ?? [])
  const names = new Set(Object.keys(input['ExpressionAttributeNames'] ?? {}))
  const values = new Set(Object.keys(input['ExpressionAttributeValues'] ?? {}))
  const same = (a: Set<string>, b: Set<string>) => a.size === b.size && [...a].every((x) => b.has(x))
  return same(usedNames, names) && same(usedValues, values)
}

describe('DynamoGroupRepository requests', () => {
  it('create refuses to overwrite an existing group', async () => {
    const rec = new Recorder(() => ({}))
    await new DynamoGroupRepository(rec, 'T').create(openGroup(3))
    const put = rec.sent[0]!
    expect(put.name).toBe(PutCommand.name)
    expect(put.input['ConditionExpression']).toBe('attribute_not_exists(pk)')
    expect(put.input['Item']['pk']).toBe('GROUP#g1')
    expect(put.input['Item']['assignment']).toBeUndefined()
    expect(Object.keys(put.input['Item']['members'])).toEqual(['m0', 'm1', 'm2'])
  })

  it('get names its attributes and never asks for the assignment', async () => {
    const rec = new Recorder(() => ({ Item: undefined }))
    expect(await new DynamoGroupRepository(rec, 'T').get('g1')).toBeNull()
    const get = rec.sent[0]!
    expect(get.name).toBe(GetCommand.name)
    expect(get.input['ConsistentRead']).toBe(true)
    expect(get.input['ProjectionExpression']).not.toMatch(/assignment/)
    expect(aliasesMatch(get.input)).toBe(true)
  })

  it('get returns members in join order and drops nothing the contract needs', async () => {
    const item = {
      pk: 'GROUP#g1', groupId: 'g1', name: 'N', budgetInr: 5, exchangeDate: '2026-12-25', state: 'OPEN', version: 2, hostMemberId: 'b',
      blocks: [],
      members: {
        a: { sub: 's-a', displayName: 'A', wishlist: ['x'], revealed: false, matchUpdated: false, order: 1 },
        b: { sub: 's-b', displayName: 'B', wishlist: [], revealed: false, matchUpdated: false, order: 0 },
      },
    }
    const core = await new DynamoGroupRepository(new Recorder(() => ({ Item: item })), 'T').get('g1')
    expect(core?.members.map((m) => m.memberId)).toEqual(['b', 'a'])
    expect(JSON.stringify(core)).not.toMatch(/assignment/)
  })

  it('readRecipient asks for one pairing only, and stops before the second read until LOCKED', async () => {
    const rec = new Recorder(() => ({ Item: { state: 'DRAWN', assignment: { m1: 'm2' } } }))
    const repo = new DynamoGroupRepository(rec, 'T')
    expect(await repo.readRecipient('g1', 'm1')).toBeNull()
    expect(rec.sent).toHaveLength(1)
    const input = rec.sent[0]!.input
    expect(input['ProjectionExpression']).toBe('#state, assignment.#giver')
    expect(input['ExpressionAttributeNames']['#giver']).toBe('m1')
    expect(aliasesMatch(input)).toBe(true)
  })

  it('readRecipient returns the recipient name and wishlist when LOCKED, reading only that member', async () => {
    let call = 0
    const rec = new Recorder(() => {
      call++
      return call === 1
        ? { Item: { state: 'LOCKED', assignment: { m1: 'm2' } } }
        : { Item: { members: { m2: { displayName: 'Riya', wishlist: ['mug'] } } } }
    })
    const out = await new DynamoGroupRepository(rec, 'T').readRecipient('g1', 'm1')
    expect(out).toEqual({ receiverName: 'Riya', wishlist: ['mug'] })
    expect(rec.sent).toHaveLength(2)
    const second = rec.sent[1]!.input
    expect(second['ProjectionExpression']).toBe('members.#recipient.displayName, members.#recipient.wishlist')
    expect(second['ExpressionAttributeNames']['#recipient']).toBe('m2')
    expect(second['ProjectionExpression']).not.toMatch(/assignment|sub/)
    expect(aliasesMatch(second)).toBe(true)
  })
  const expectations = [
    { change: { kind: 'SET_EXCLUSIONS', expectedVersion: 4, blocks: [] } as const, version: true, state: ':open' },
    { change: { kind: 'DRAW', expectedVersion: 4, assignment: new Map([['m0', 'm1']]) } as const, version: true, state: ':open' },
    { change: { kind: 'FIRST_REVEAL', expectedVersion: 5, memberId: 'm1' } as const, version: true, state: ':drawn' },
    { change: { kind: 'LATER_REVEAL', memberId: 'm1' } as const, version: false, state: ':locked' },
  ]

  for (const { change, version, state } of expectations) {
    it(`${change.kind} is one conditional UpdateItem with valid aliases`, async () => {
      const rec = new Recorder((name) => (name === GetCommand.name ? { Item: { state: 'LOCKED', version: 9, members: {}, blocks: [] } } : {}))
      await new DynamoGroupRepository(rec, 'T').commit('g1', change)
      expect(rec.sent[0]!.name).toBe(UpdateCommand.name)
      const { name, input } = rec.sent[0]!
      expect(name).toBe(UpdateCommand.name)
      expect(input['ReturnValues']).toBe('NONE')
      expect(input['ConditionExpression']).toContain('attribute_exists(pk)')
      expect(input['ConditionExpression']).toContain(`#state = ${state}`)
      expect(input['ConditionExpression'].includes('#version = :expected')).toBe(version)
      expect(aliasesMatch(input)).toBe(true)
      if (version) {
        expect(input['ExpressionAttributeValues'][':next']).toBe(input['ExpressionAttributeValues'][':expected'] + 1)
      } else {
        expect(input['UpdateExpression']).not.toMatch(/version/)
      }
    })
  }

  it('DRAW writes the assignment but the commit result carries only state and version', async () => {
    const rec = new Recorder(() => ({}))
    const result = await new DynamoGroupRepository(rec, 'T').commit('g1', {
      kind: 'DRAW',
      expectedVersion: 4,
      assignment: new Map([['m0', 'm1']]),
    })
    expect(result).toEqual({ ok: true, state: 'DRAWN', version: 5 })
    expect(rec.sent[0]!.input['ExpressionAttributeValues'][':assignment']).toEqual({ m0: 'm1' })
    expect(rec.sent).toHaveLength(1) // no read-back of the group after the write
  })

  it('a failed condition writes nothing and reports STALE or NOT_FOUND', async () => {
    const stale = new Recorder((name) => {
      if (name === UpdateCommand.name) throw conditionFailed()
      return { Item: { pk: 'GROUP#g1', groupId: 'g1', name: 'N', budgetInr: 1, exchangeDate: 'd', state: 'OPEN', version: 9, hostMemberId: 'a', blocks: [], members: {} } }
    })
    expect(await new DynamoGroupRepository(stale, 'T').commit('g1', { kind: 'DRAW', expectedVersion: 4, assignment: new Map() })).toEqual({ ok: false, reason: 'STALE' })

    const missing = new Recorder((name) => {
      if (name === UpdateCommand.name) throw conditionFailed()
      return {}
    })
    expect(await new DynamoGroupRepository(missing, 'T').commit('nope', { kind: 'LATER_REVEAL', memberId: 'm1' })).toEqual({ ok: false, reason: 'NOT_FOUND' })
  })

  it('any other error is rethrown, not turned into a conflict', async () => {
    const rec = new Recorder(() => {
      throw new Error('throttled')
    })
    await expect(new DynamoGroupRepository(rec, 'T').commit('g1', { kind: 'LATER_REVEAL', memberId: 'm1' })).rejects.toThrow('throttled')
  })
})

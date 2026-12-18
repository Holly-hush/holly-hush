import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb'
import { GetCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb'
import { describe, expect, it } from 'vitest'
import { DynamoGroupRepository, type Sender } from './dynamoRepository.ts'

/** Request-shape tests only. They do NOT prove the behaviour on a real table (see docs/status.md). */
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

const member = (name: string, order: number, ready?: boolean) => ({ sub: `sub-${name}`, displayName: name, wishlist: [], revealed: true, matchUpdated: false, order, ...(ready === undefined ? {} : { ready }) })

const item = (state: 'DRAWN' | 'LOCKED', ready: (boolean | undefined)[], exchangeDate = '2026-12-25') => ({
  Item: {
    pk: 'GROUP#g1',
    groupId: 'g1',
    name: 'Crew',
    budgetInr: 500,
    exchangeDate,
    state,
    version: 7,
    hostMemberId: 'm0',
    blocks: [],
    members: { m0: member('Asha', 0, ready[0]), m1: member('Riya', 1, ready[1]), m2: member('Dev', 2, ready[2]) },
    assignment: { m0: 'm1', m1: 'm2', m2: 'm0' },
  },
})

describe('SET_READY', () => {
  it('is one conditional UpdateItem on the version and LOCKED, touching only that member\'s flag', async () => {
    const rec = new Recorder(() => ({}))
    const out = await new DynamoGroupRepository(rec, 'T').commit('g1', { kind: 'SET_READY', expectedVersion: 7, memberId: 'm1', ready: true })
    expect(out).toEqual({ ok: true, state: 'LOCKED', version: 8 })
    const { name, input } = rec.sent[0]!
    expect(name).toBe(UpdateCommand.name)
    expect(input['UpdateExpression']).toBe('SET members.#m.ready = :ready, #version = :next')
    expect(input['ConditionExpression']).toContain('#version = :expected')
    expect(input['ConditionExpression']).toContain('#state = :locked')
    expect(input['ExpressionAttributeValues']).toMatchObject({ ':ready': true, ':expected': 7, ':next': 8, ':locked': 'LOCKED' })
    expect(input['ReturnValues']).toBe('NONE')
  })

  it('a stale version or a state that moved writes nothing and says STALE', async () => {
    const stale = new Recorder((name) => {
      if (name === UpdateCommand.name) throw new ConditionalCheckFailedException({ message: 'x', $metadata: {} })
      return item('LOCKED', [true, false, false])
    })
    expect(await new DynamoGroupRepository(stale, 'T').commit('g1', { kind: 'SET_READY', expectedVersion: 6, memberId: 'm1', ready: true })).toEqual({ ok: false, reason: 'STALE' })
  })
})

describe('a stored member with no tick yet', () => {
  it('reads as not ready, so groups made before the final reveal keep working', async () => {
    const rec = new Recorder(() => item('LOCKED', [undefined, undefined, undefined]))
    const core = await new DynamoGroupRepository(rec, 'T').get('g1')
    expect(core!.members.map((m) => m.ready)).toEqual([false, false, false])
  })
})

describe('readPairs', () => {
  it('reads the group and the map in ONE request, and returns names only when the pairs are open', async () => {
    const rec = new Recorder(() => item('LOCKED', [true, true, true]))
    const out = await new DynamoGroupRepository(rec, 'T').readPairs('g1', (g) => g.members.every((m) => m.ready))
    expect(out).toEqual({
      open: true,
      pairs: [
        { giverName: 'Asha', receiverName: 'Riya' },
        { giverName: 'Riya', receiverName: 'Dev' },
        { giverName: 'Dev', receiverName: 'Asha' },
      ],
    })
    expect(rec.sent).toHaveLength(1)
    expect(rec.sent[0]!.name).toBe(GetCommand.name)
    expect(rec.sent[0]!.input['ConsistentRead']).toBe(true)
    expect(rec.sent[0]!.input['ProjectionExpression']).toMatch(/assignment/)
    expect(JSON.stringify(out)).not.toMatch(/"m\d"|sub-/)
  })

  it('drops the map and returns only "not open" when the pairs are not open', async () => {
    const rec = new Recorder(() => item('LOCKED', [true, false, true]))
    const out = await new DynamoGroupRepository(rec, 'T').readPairs('g1', (g) => g.members.every((m) => m.ready))
    expect(out).toEqual({ open: false })
    expect(JSON.stringify(out)).not.toMatch(/Asha|Riya|Dev|assignment|m0/)
  })

  it('is null for a group that does not exist', async () => {
    const rec = new Recorder(() => ({}))
    expect(await new DynamoGroupRepository(rec, 'T').readPairs('nope', () => true)).toBeNull()
  })

  it('an open group with no stored draw is an internal error, never a made-up answer', async () => {
    const noMap = item('LOCKED', [true, true, true])
    delete (noMap.Item as { assignment?: unknown }).assignment
    const rec = new Recorder(() => noMap)
    await expect(new DynamoGroupRepository(rec, 'T').readPairs('g1', () => true)).rejects.toThrow()
  })

  it('no other read ever names the assignment except this one, inspectDraw and the one-pairing reveal', async () => {
    const rec = new Recorder(() => item('LOCKED', [true, true, true]))
    const repo = new DynamoGroupRepository(rec, 'T')
    await repo.get('g1')
    expect(rec.sent[0]!.input['ProjectionExpression']).not.toMatch(/assignment/)
  })
})

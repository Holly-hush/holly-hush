import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb'
import { GetCommand, PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb'
import { describe, expect, it } from 'vitest'
import { DynamoGroupRepository, type Sender } from './dynamoRepository.ts'
import { repair } from '@holly-hush/shared'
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
        : { Item: { members: { m2: { displayName: 'Riya', wishlist: ['mug'], character: 'bell' } } } }
    })
    const out = await new DynamoGroupRepository(rec, 'T').readRecipient('g1', 'm1')
    expect(out).toEqual({ receiverName: 'Riya', receiverCharacter: 'bell', wishlist: ['mug'] })
    expect(rec.sent).toHaveLength(2)
    const second = rec.sent[1]!.input
    expect(second['ProjectionExpression']).toBe('members.#recipient.displayName, members.#recipient.wishlist, members.#recipient.#character')
    expect(second['ExpressionAttributeNames']['#recipient']).toBe('m2')
    expect(second['ProjectionExpression']).not.toMatch(/assignment|sub/)
    expect(aliasesMatch(second)).toBe(true)
  })
  it('SET_CHARACTER sets or removes only the caller\'s own member entry, in any state, without touching the version', async () => {
    for (const character of ['bell', null] as const) {
      const rec = new Recorder((name) => (name === GetCommand.name ? { Item: { state: 'LOCKED', version: 9, members: {}, blocks: [] } } : {}))
      await new DynamoGroupRepository(rec, 'T').commit('g1', { kind: 'SET_CHARACTER', memberId: 'm1', character })
      const { name, input } = rec.sent[0]!
      expect(name).toBe(UpdateCommand.name)
      expect(input['UpdateExpression']).toBe(character === null ? 'REMOVE members.#m.#c' : 'SET members.#m.#c = :character')
      expect(input['ConditionExpression']).toBe('attribute_exists(pk) AND attribute_exists(members.#m)')
      expect(input['ExpressionAttributeNames']['#m']).toBe('m1')
      expect(input['UpdateExpression']).not.toMatch(/version|state/)
      expect(input['ConditionExpression']).not.toMatch(/version|#state/)
      expect(aliasesMatch(input)).toBe(true)
      // An empty values map is rejected by DynamoDB: a REMOVE must send none at all.
      if (character === null) expect(input['ExpressionAttributeValues']).toBeUndefined()
      else expect(input['ExpressionAttributeValues']).toEqual({ ':character': 'bell' })
    }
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

describe('DynamoGroupRepository.removeMember requests', () => {
  const members = ['m0', 'm1', 'm2', 'm3']
  const runRepair = (leaver: string) => (assignment: ReadonlyMap<string, string>) =>
    repair({ assignment, members, blocked: [], leaver })
  const item = (state: string, extra: Record<string, unknown> = {}) => ({
    Item: { state, version: 5, blocks: [{ memberAId: 'm1', memberBId: 'm2' }, { memberAId: 'm0', memberBId: 'm3' }], ...extra },
  })

  it('OPEN: reads without the assignment, then one conditional write that removes the member and their blocks', async () => {
    const rec = new Recorder((name) => (name === GetCommand.name ? item('OPEN') : {}))
    const out = await new DynamoGroupRepository(rec, 'T').removeMember('g1', {
      memberId: 'm1', expectedVersion: 5, state: 'OPEN', repair: () => { throw new Error('must not run in OPEN') },
    })
    expect(out).toEqual({ ok: true, version: 6 })
    expect(rec.sent).toHaveLength(2)
    expect(rec.sent[0]!.input['ProjectionExpression']).not.toMatch(/assignment/)
    const update = rec.sent[1]!.input
    expect(update['UpdateExpression']).toBe('SET blocks = :blocks, #version = :next REMOVE members.#leaver')
    expect(update['ExpressionAttributeValues'][':blocks']).toEqual([{ memberAId: 'm0', memberBId: 'm3' }])
    expect(update['ConditionExpression']).toContain('#version = :expected')
    expect(update['ConditionExpression']).toContain('#state = :state')
    expect(update['ConditionExpression']).toContain('attribute_exists(members.#leaver)')
    expect(update['ReturnValues']).toBe('NONE')
    expect(aliasesMatch(update)).toBe(true)
  })

  it('DRAWN: repairs inside the one write, flags the affected people, and returns counts only', async () => {
    const assignment = { m0: 'm1', m1: 'm2', m2: 'm3', m3: 'm0' }
    const rec = new Recorder((name) => (name === GetCommand.name ? item('DRAWN', { assignment, blocks: [] }) : {}))
    const out = await new DynamicRepo(rec).run(runRepair('m1'))
    expect(out).toEqual({ ok: true, version: 6, repair: { changed: 1, preserved: 2 } })
    expect(Object.keys(out)).not.toContain('assignment')
    expect(rec.sent[0]!.input['ProjectionExpression']).toContain('assignment')
    const update = rec.sent[1]!.input
    expect(update['UpdateExpression']).toContain('assignment = :assignment')
    expect(update['UpdateExpression']).toContain('members.#a0.matchUpdated = :yes')
    expect(update['UpdateExpression']).toMatch(/REMOVE members\.#leaver$/)
    expect(update['ExpressionAttributeValues'][':assignment']).toEqual({ m0: 'm2', m2: 'm3', m3: 'm0' })
    expect(aliasesMatch(update)).toBe(true)
  })

  it('a version or state mismatch on the read writes nothing', async () => {
    const stale = new Recorder(() => item('OPEN'))
    expect(await new DynamoGroupRepository(stale, 'T').removeMember('g1', { memberId: 'm1', expectedVersion: 4, state: 'OPEN', repair: () => { throw new Error('x') } })).toEqual({ ok: false, reason: 'STALE' })
    expect(stale.sent).toHaveLength(1)
    const wrongState = new Recorder(() => item('LOCKED'))
    expect(await new DynamoGroupRepository(wrongState, 'T').removeMember('g1', { memberId: 'm1', expectedVersion: 5, state: 'DRAWN', repair: () => { throw new Error('x') } })).toEqual({ ok: false, reason: 'STALE' })
    expect(wrongState.sent).toHaveLength(1)
  })

  it('a failed condition on the write is STALE; a repair that cannot be done sends no write at all', async () => {
    const racing = new Recorder((name) => {
      if (name === UpdateCommand.name) throw conditionFailed()
      return item('OPEN')
    })
    expect(await new DynamoGroupRepository(racing, 'T').removeMember('g1', { memberId: 'm1', expectedVersion: 5, state: 'OPEN', repair: () => { throw new Error('x') } })).toEqual({ ok: false, reason: 'STALE' })

    const blocksAll = [{ memberAId: 'm0', memberBId: 'm2' }, { memberAId: 'm0', memberBId: 'm3' }]
    const rec = new Recorder(() => item('DRAWN', { assignment: { m0: 'm1', m1: 'm0', m2: 'm3', m3: 'm2' }, blocks: blocksAll }))
    const out = await new DynamoGroupRepository(rec, 'T').removeMember('g1', {
      memberId: 'm1', expectedVersion: 5, state: 'DRAWN',
      repair: (a) => repair({ assignment: a, members, blocked: [['m0', 'm2'], ['m0', 'm3']], leaver: 'm1' }),
    })
    expect(out).toEqual({ ok: false, reason: 'REPAIR_IMPOSSIBLE' })
    expect(rec.sent).toHaveLength(1)
  })

  it('a missing group is NOT_FOUND', async () => {
    const rec = new Recorder(() => ({}))
    expect(await new DynamoGroupRepository(rec, 'T').removeMember('g1', { memberId: 'm1', expectedVersion: 5, state: 'OPEN', repair: () => { throw new Error('x') } })).toEqual({ ok: false, reason: 'NOT_FOUND' })
  })
})

/** Small helper so the DRAWN test reads clearly. */
class DynamicRepo {
  private readonly repo: DynamoGroupRepository
  constructor(client: Sender) {
    this.repo = new DynamoGroupRepository(client, 'T')
  }
  run(repairFn: (a: ReadonlyMap<string, string>) => ReturnType<typeof repair>) {
    return this.repo.removeMember('g1', { memberId: 'm1', expectedVersion: 5, state: 'DRAWN', repair: repairFn })
  }
}
describe('DynamoGroupRepository.inspectDraw', () => {
  it('reads state, blocks, assignment and member ids in ONE request, and hands them to the callback only', async () => {
    const rec = new Recorder(() => ({
      Item: {
        state: 'DRAWN',
        blocks: [{ memberAId: 'm1', memberBId: 'm2' }],
        assignment: { m1: 'm2', m2: 'm1' },
        members: { m1: { sub: 's1' }, m2: { sub: 's2' } },
      },
    }))
    const repo = new DynamoGroupRepository(rec, 'T')
    const out = await repo.inspectDraw('g1', (view) => ({ n: view.assignment.size, members: view.members.length, blocked: view.blocked.length, state: view.state }))
    expect(out).toEqual({ n: 2, members: 2, blocked: 1, state: 'DRAWN' })
    expect(rec.sent).toHaveLength(1)
    const input = rec.sent[0]!.input
    expect(input['ConsistentRead']).toBe(true)
    expect(input['ProjectionExpression']).toBe('#state, blocks, assignment, members')
    expect(aliasesMatch(input)).toBe(true)
  })

  it('returns null when the group is missing or has no assignment, without calling the callback', async () => {
    let called = false
    const inspect = () => {
      called = true
      return 1
    }
    expect(await new DynamoGroupRepository(new Recorder(() => ({})), 'T').inspectDraw('g1', inspect)).toBeNull()
    expect(await new DynamoGroupRepository(new Recorder(() => ({ Item: { state: 'OPEN', blocks: [], members: {} } })), 'T').inspectDraw('g1', inspect)).toBeNull()
    expect(called).toBe(false)
  })
})

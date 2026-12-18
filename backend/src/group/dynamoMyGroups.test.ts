import { BatchGetCommand, GetCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb'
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

describe('my groups index on DynamoDB', () => {
  it('adds a group id with ADD on a string set: one idempotent write, no read first', async () => {
    const rec = new Recorder(() => ({}))
    await new DynamoGroupRepository(rec, 'T').indexGroup('sub-1', 'g1')
    expect(rec.sent).toHaveLength(1)
    expect(rec.sent[0]?.name).toBe(UpdateCommand.name)
    expect(rec.sent[0]?.input['Key']).toEqual({ pk: 'USER#sub-1' })
    expect(rec.sent[0]?.input['UpdateExpression']).toBe('ADD groupIds :g')
    expect([...(rec.sent[0]?.input['ExpressionAttributeValues'][':g'] as Set<string>)]).toEqual(['g1'])
  })

  it('removes with DELETE from the set', async () => {
    const rec = new Recorder(() => ({}))
    await new DynamoGroupRepository(rec, 'T').unindexGroup('sub-1', 'g1')
    expect(rec.sent[0]?.input['UpdateExpression']).toBe('DELETE groupIds :g')
  })

  it('reads the ids with one consistent get that projects only the ids', async () => {
    const rec = new Recorder(() => ({ Item: { groupIds: new Set(['g1', 'g2']) } }))
    expect(await new DynamoGroupRepository(rec, 'T').listIndexedGroupIds('sub-1')).toEqual(['g1', 'g2'])
    expect(rec.sent[0]?.name).toBe(GetCommand.name)
    expect(rec.sent[0]?.input['ProjectionExpression']).toBe('groupIds')
    expect(rec.sent[0]?.input['ConsistentRead']).toBe(true)
  })

  it('returns no ids when the person has no item', async () => {
    const rec = new Recorder(() => ({}))
    expect(await new DynamoGroupRepository(rec, 'T').listIndexedGroupIds('sub-1')).toEqual([])
  })

  it('reads several groups with one BatchGet whose projection never names the assignment', async () => {
    const rec = new Recorder(() => ({ Responses: { T: [] } }))
    await new DynamoGroupRepository(rec, 'T').getMany(['g1', 'g2'])
    expect(rec.sent).toHaveLength(1)
    expect(rec.sent[0]?.name).toBe(BatchGetCommand.name)
    const req = rec.sent[0]?.input['RequestItems']['T']
    expect(req.Keys).toEqual([{ pk: 'GROUP#g1' }, { pk: 'GROUP#g2' }])
    expect(req.ConsistentRead).toBe(true)
    expect(String(req.ProjectionExpression)).not.toContain('assignment')
  })

  it('retries unprocessed keys and sends nothing for an empty list', async () => {
    const rec = new Recorder(() => ({}))
    expect(await new DynamoGroupRepository(rec, 'T').getMany([])).toEqual([])
    expect(rec.sent).toHaveLength(0)
    let n = 0
    const rec2 = new Recorder(() => (n++ === 0 ? { Responses: { T: [] }, UnprocessedKeys: { T: { Keys: [{ pk: 'GROUP#g2' }] } } } : { Responses: { T: [] } }))
    await new DynamoGroupRepository(rec2, 'T').getMany(['g1', 'g2'])
    expect(rec2.sent).toHaveLength(2)
    expect(rec2.sent[1]?.input['RequestItems']['T'].Keys).toEqual([{ pk: 'GROUP#g2' }])
  })
})

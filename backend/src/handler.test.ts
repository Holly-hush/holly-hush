import { afterEach, describe, expect, it, vi } from 'vitest'
import { handler } from './handler.ts'

// The real Dynamo repository is swapped for the in-memory one, so the handler can build its own
// dependencies (as it does in Lambda) without a table.
vi.mock('./group/dynamoRepository.ts', async () => {
  const { InMemoryGroupRepository } = await import('./group/memoryRepository.ts')
  return { DynamoGroupRepository: InMemoryGroupRepository }
})

afterEach(() => vi.unstubAllEnvs())

const request = (method: string, path: string) => ({ requestContext: { http: { method, path } } })

describe('router handler', () => {
  it('GET /health returns 200 with ok: true', async () => {
    const res = await handler(request('GET', '/health'))
    expect(res.statusCode).toBe(200)
    expect(JSON.parse(res.body)).toEqual({ ok: true })
  })

  it('an unknown route returns 404 NOT_FOUND in the contract error shape', async () => {
    const res = await handler(request('GET', '/nope'))
    expect(res.statusCode).toBe(404)
    expect(JSON.parse(res.body)).toEqual({ error: 'NOT_FOUND', message: 'Route not found' })
  })

  it('ignores the Lambda context passed as the second argument and builds its own dependencies', async () => {
    // Lambda calls handler(event, context). Treating that context as injected dependencies made every
    // route that needs the table fail with a TypeError after the first deploy of the real routes.
    vi.stubEnv('TABLE_NAME', 'test-table')
    const lambdaContext = { functionName: 'router', awsRequestId: 'request-1', getRemainingTimeInMillis: () => 1000 }
    const event = {
      body: JSON.stringify({ name: 'Winter Santa', budgetInr: 500, exchangeDate: '2026-12-25', displayName: 'Asha' }),
      requestContext: { http: { method: 'POST', path: '/groups' }, authorizer: { jwt: { claims: { sub: 'someone' } } } },
    }
    const res = await handler(event, lambdaContext)
    expect(res.statusCode).toBe(201)
    expect(typeof JSON.parse(res.body).groupId).toBe('string')
    // And a read goes through the same dependencies instead of throwing.
    const missing = await handler({ requestContext: { http: { method: 'GET', path: '/groups/g_nope' }, authorizer: { jwt: { claims: { sub: 'someone' } } } } }, lambdaContext)
    expect(missing.statusCode).toBe(404)
  })

  it('a wrong method on /health is not served', async () => {
    const res = await handler(request('POST', '/health'))
    expect(res.statusCode).toBe(404)
  })
})

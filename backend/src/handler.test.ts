import { afterEach, describe, expect, it, vi } from 'vitest'
import { handler } from './handler.ts'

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

  it('a wrong method on /health is not served', async () => {
    const res = await handler(request('POST', '/health'))
    expect(res.statusCode).toBe(404)
  })
})

describe('Lambda calls the handler with a context as its second argument', () => {
  afterEach(() => vi.restoreAllMocks())

  it('the context is not mistaken for injected dependencies, so a route uses the real repository', async () => {
    // Before the fix, the context was used as the dependencies, repo was undefined, and every
    // route that needs the table threw a TypeError. With no table configured, the honest failure
    // here is the missing TABLE_NAME, an ordinary Error, not a TypeError.
    const saved = process.env['TABLE_NAME']
    delete process.env['TABLE_NAME']
    const logged: string[] = []
    vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => void logged.push(args.map(String).join(' ')))
    try {
      const context = { awsRequestId: 'r-1', functionName: 'router', getRemainingTimeInMillis: () => 1000 }
      const res = await handler(
        { requestContext: { http: { method: 'GET', path: '/groups/g_x' }, authorizer: { jwt: { claims: { sub: 'u-1' } } } } },
        context as never,
      )
      expect(res.statusCode).toBe(500)
      expect(logged).toEqual(['unexpected error Error'])
    } finally {
      if (saved !== undefined) process.env['TABLE_NAME'] = saved
    }
  })
})

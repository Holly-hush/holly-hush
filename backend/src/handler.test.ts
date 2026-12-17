import { describe, expect, it } from 'vitest'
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

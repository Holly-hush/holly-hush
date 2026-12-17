import type { HealthResponse } from '@holly-hush/shared'

/** The parts of an API Gateway HTTP API (payload format 2.0) event the router reads. */
export interface HttpApiEvent {
  requestContext: { http: { method: string; path: string } }
}

export interface HttpApiResult {
  statusCode: number
  headers: Record<string, string>
  body: string
}

function json(statusCode: number, body: unknown): HttpApiResult {
  return { statusCode, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
}

/**
 * Single router Lambda. The JWT authorizer on the API rejects unsigned requests
 * before this runs, so every request here has a verified token.
 */
export async function handler(event: HttpApiEvent): Promise<HttpApiResult> {
  const { method, path } = event.requestContext.http
  if (method === 'GET' && path === '/health') {
    const body: HealthResponse = { ok: true }
    return json(200, body)
  }
  return json(404, { error: 'NOT_FOUND', message: 'Route not found' })
}

import type { HealthResponse } from '@holly-hush/shared'
import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb'
import { DynamoGroupRepository } from './group/dynamoRepository.ts'
import type { Deps } from './group/service.ts'
import { handleGroupRoute, type GroupRouteEvent } from './groupRoutes.ts'
import { handleParticipationRoute } from './participationRoutes.ts'

/** The parts of an API Gateway HTTP API (payload format 2.0) event the router reads. */
export type HttpApiEvent = GroupRouteEvent

export interface HttpApiResult {
  statusCode: number
  headers: Record<string, string>
  body: string
}

function json(statusCode: number, body: unknown): HttpApiResult {
  return { statusCode, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
}

/**
 * Lambda calls the handler as handler(event, context). The second argument is therefore the
 * Lambda context in production, and only a test passes its own dependencies there. An object
 * counts as injected dependencies only if it carries a repository; a context never does.
 */
function injectedDeps(second: unknown): Deps | undefined {
  return typeof second === 'object' && second !== null && 'repo' in second ? (second as Deps) : undefined
}

/**
 * Single router Lambda. The JWT authorizer on the API rejects unsigned requests
 * before this runs, so every request here has a verified token.
 */
export async function handler(event: HttpApiEvent, secondArgument?: Deps): Promise<HttpApiResult> {
  const deps = injectedDeps(secondArgument)
  const { method, path } = event.requestContext.http
  if (method === 'GET' && path === '/health') {
    const body: HealthResponse = { ok: true }
    return json(200, body)
  }
  // Draw side: exclusions, draw, reveal (see groupRoutes.ts). Participation routes follow.
  const grouped = await handleGroupRoute(event, () => deps ?? defaultDeps())
  if (grouped) return json(grouped.statusCode, grouped.body)
  // Participation side: create group, invite, join, status, own wishlist (see participationRoutes.ts).
  const participation = await handleParticipationRoute(event, () => deps ?? defaultDeps())
  if (participation) return json(participation.statusCode, participation.body)
  return json(404, { error: 'NOT_FOUND', message: 'Route not found' })
}

let cached: Deps | undefined

/** Built on first use, so /health and the tests never need a table. */
function defaultDeps(): Deps {
  if (!cached) {
    const tableName = process.env['TABLE_NAME']
    if (!tableName) throw new Error('TABLE_NAME is not set')
    cached = { repo: new DynamoGroupRepository(DynamoDBDocumentClient.from(new DynamoDBClient({})), tableName) }
  }
  return cached
}

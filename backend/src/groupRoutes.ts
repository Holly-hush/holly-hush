import { ServiceError, toErrorResponse } from './errors.ts'
import { checkDraw, drawGroup, getPairs, removeGroupMember, revealRecipient, setExclusions, setReady, type Claims, type Deps } from './group/service.ts'

/** The parts of an HTTP API (payload 2.0) event these routes read. */
export interface GroupRouteEvent {
  body?: string | null
  isBase64Encoded?: boolean
  requestContext: {
    http: { method: string; path: string }
    authorizer?: { jwt?: { claims?: Record<string, unknown> } }
  }
}

export interface RouteResult {
  statusCode: number
  body: unknown
}

/** Requests here are tiny. Anything bigger is refused before parsing. */
export const MAX_BODY_BYTES = 10 * 1024

const GROUP_ID = '[A-Za-z0-9_-]{1,64}'
const EXCLUSIONS = new RegExp(`^/groups/(${GROUP_ID})/exclusions$`)
const DRAW = new RegExp(`^/groups/(${GROUP_ID})/draw$`)
const REVEAL = new RegExp(`^/groups/(${GROUP_ID})/reveal$`)
const INTEGRITY = new RegExp(`^/groups/(${GROUP_ID})/integrity$`)
const READY = new RegExp(`^/groups/(${GROUP_ID})/me/ready$`)
const PAIRS = new RegExp(`^/groups/(${GROUP_ID})/pairs$`)
const REMOVE = new RegExp(`^/groups/(${GROUP_ID})/members/(${GROUP_ID})/remove$`)

export function parseBody(event: GroupRouteEvent): Record<string, unknown> {
  const raw = event.body
  if (raw === undefined || raw === null || raw === '') return {}
  const text = event.isBase64Encoded ? Buffer.from(raw, 'base64').toString('utf8') : raw
  if (Buffer.byteLength(text, 'utf8') > MAX_BODY_BYTES) throw new ServiceError('VALIDATION_FAILED')
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new ServiceError('VALIDATION_FAILED')
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new ServiceError('VALIDATION_FAILED')
  return parsed as Record<string, unknown>
}

/**
 * The draw side's routes: exclusions, draw and reveal. Returns null when the
 * request is not one of them, so the caller can try its own routes.
 * Identity comes only from the verified claims the gateway authorizer attached.
 */
export async function handleGroupRoute(event: GroupRouteEvent, getDeps: () => Deps): Promise<RouteResult | null> {
  const { method, path } = event.requestContext.http
  const claims: Claims = event.requestContext.authorizer?.jwt?.claims

  const exclusions = method === 'PUT' ? EXCLUSIONS.exec(path) : null
  const draw = method === 'POST' ? DRAW.exec(path) : null
  const reveal = method === 'POST' ? REVEAL.exec(path) : null
  const remove = method === 'POST' ? REMOVE.exec(path) : null
  const integrity = method === 'GET' ? INTEGRITY.exec(path) : null
  const ready = method === 'PUT' ? READY.exec(path) : null
  const pairs = method === 'GET' ? PAIRS.exec(path) : null
  if (!exclusions && !draw && !reveal && !remove && !integrity && !ready && !pairs) return null

  try {
    if (integrity) {
      const out = await checkDraw(getDeps(), claims, integrity[1] as string)
      return { statusCode: 200, body: out }
    }
    if (pairs) {
      const out = await getPairs(getDeps(), claims, pairs[1] as string)
      return { statusCode: 200, body: out }
    }
    const body = parseBody(event)
    if (ready) {
      const out = await setReady(getDeps(), claims, ready[1] as string, { ready: body['ready'] })
      return { statusCode: 200, body: out }
    }
    if (exclusions) {
      const out = await setExclusions(getDeps(), claims, exclusions[1] as string, {
        expectedVersion: body['expectedVersion'],
        blocks: body['blocks'],
      })
      return { statusCode: 200, body: out }
    }
    if (draw) {
      const out = await drawGroup(getDeps(), claims, draw[1] as string, { expectedVersion: body['expectedVersion'] })
      return { statusCode: 200, body: out }
    }
    if (remove) {
      const out = await removeGroupMember(getDeps(), claims, remove[1] as string, remove[2] as string, {
        expectedVersion: body['expectedVersion'],
      })
      return { statusCode: 200, body: out }
    }
    const out = await revealRecipient(getDeps(), claims, (reveal as RegExpExecArray)[1] as string, {
      confirmLock: body['confirmLock'],
    })
    return { statusCode: 200, body: out }
  } catch (err) {
    if (!(err instanceof ServiceError)) {
      // Log the error type only. Messages and stacks could, in a bug, carry group data.
      console.error('unexpected error', err instanceof Error ? err.name : 'unknown')
    }
    const { status, body } = toErrorResponse(err)
    return { statusCode: status, body }
  }
}

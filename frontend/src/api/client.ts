import type {
  DrawRequest,
  DrawResponse,
  JoinRequest,
  JoinResponse,
  RevealRequest,
  RemoveMemberRequest,
  RemoveMemberResponse,
  RevealResponse,
  SetExclusionsRequest,
  SetExclusionsResponse,
} from '@holly-hush/shared'
import { session } from '../auth/session.ts'
import type { AppConfig } from '../config.ts'
import { ApiError } from './errors.ts'
import { drawPath, readBlockedIds, readDraw, readRemove, removePath } from '../dashboard.ts'
import { exclusionsPath, readExclusions } from '../exclusions.ts'
import { readReveal, revealPath } from '../reveal.ts'

/**
 * Calls the backend with the signed-in user's id token. Identity is the token alone: nothing here ever sends
 * a user id. Any 401 means "not signed in" (the gateway's own body is not our error shape), and ends the session.
 * Responses are returned to the screen that asked and are never logged or stored.
 */
export interface Api {
  join(request: JoinRequest): Promise<JoinResponse>
  /** The caller's own recipient. The answer is checked and only its public fields are kept. */
  reveal(groupId: string, request: RevealRequest): Promise<RevealResponse>
  /** Replaces the whole list of blocked pairs (host only, state OPEN). The answer is checked before it is used. */
  setExclusions(groupId: string, request: SetExclusionsRequest): Promise<SetExclusionsResponse>
  /** Draws the names (host only, state OPEN). The answer holds no pairings. */
  draw(groupId: string, request: DrawRequest): Promise<DrawResponse>
  /** Removes a person (host removes anyone but themselves). The answer holds repair counts only. */
  removeMember(groupId: string, memberId: string, request: RemoveMemberRequest): Promise<RemoveMemberResponse>
}

type Token = () => Promise<string | null>

export async function request<T>(
  config: AppConfig,
  getToken: Token,
  onSignedOut: () => void,
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const token = await getToken()
  if (!token) {
    onSignedOut()
    throw new ApiError(401, 'UNAUTHENTICATED')
  }
  let res: Response
  try {
    res = await fetch(`${config.apiUrl}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    })
  } catch {
    throw new ApiError(0, 'NETWORK')
  }
  let json: unknown = null
  try {
    json = await res.json()
  } catch {
    // an empty or non-JSON body
  }
  if (res.status === 401) {
    onSignedOut()
    throw new ApiError(401, 'UNAUTHENTICATED')
  }
  if (!res.ok) {
    const code = typeof json === 'object' && json !== null ? (json as Record<string, unknown>)['error'] : undefined
    throw new ApiError(res.status, typeof code === 'string' ? code : 'UNKNOWN', code === 'DRAW_IMPOSSIBLE' ? readBlockedIds(json) : [])
  }
  return json as T
}

export function createApi(config: AppConfig): Api {
  const getToken: Token = () => session.token(config)
  const call = <T>(method: string, path: string, body?: unknown) =>
    request<T>(config, getToken, () => session.end(), method, path, body)
  return {
    join: (req) => call<JoinResponse>('POST', '/join', req),
    reveal: async (groupId, req) => {
      const answer = readReveal(await call<unknown>('POST', revealPath(groupId), req))
      if (!answer) throw new ApiError(0, 'UNKNOWN')
      return answer
    },
    setExclusions: async (groupId, req) => {
      const answer = readExclusions(await call<unknown>('PUT', exclusionsPath(groupId), req))
      if (!answer) throw new ApiError(0, 'UNKNOWN')
      return answer
    },
    draw: async (groupId, req) => {
      const answer = readDraw(await call<unknown>('POST', drawPath(groupId), req))
      if (!answer) throw new ApiError(0, 'UNKNOWN')
      return answer
    },
    removeMember: async (groupId, memberId, req) => {
      const answer = readRemove(await call<unknown>('POST', removePath(groupId, memberId), req))
      if (!answer) throw new ApiError(0, 'UNKNOWN')
      return answer
    },
  }
}

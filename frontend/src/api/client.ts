import type {
  CreateGroupRequest,
  CreateGroupResponse,
  CreateInviteResponse,
  GroupStatus,
  IntegrityResponse,
  JoinRequest,
  JoinResponse,
  ListGroupsResponse,
  PairsResponse,
  RemoveMemberRequest,
  RemoveMemberResponse,
  RevealRequest,
  DrawRequest,
  DrawResponse,
  RevealResponse,
  SetCharacterRequest,
  SetCharacterResponse,
  SetExclusionsRequest,
  SetExclusionsResponse,
  SetReadyRequest,
  SetReadyResponse,
  WishlistRequest,
  WishlistResponse,
} from '@holly-hush/shared'
import { session } from '../auth/session.ts'
import type { AppConfig } from '../config.ts'
import { ApiError } from './errors.ts'
import { drawPath, readBlockedIds, readDraw } from '../dashboard.ts'
import { exclusionsPath, readExclusions } from '../exclusions.ts'
import { integrityPath, readIntegrity } from '../integrity.ts'
import { pairsPath, readPairs, readSetReady, readyPath } from '../finalReveal.ts'
import { groupsPath, readListGroups } from '../myGroups.ts'
import { readReveal, revealPath } from '../reveal.ts'

/**
 * Calls the backend with the signed-in user's id token. Identity is the token alone: nothing here ever sends
 * a user id. Any 401 means "not signed in" (the gateway's own body is not our error shape), and ends the session.
 * Responses are returned to the screen that asked and are never logged or stored.
 */
export interface Api {
  join(request: JoinRequest): Promise<JoinResponse>
  createGroup(request: CreateGroupRequest): Promise<CreateGroupResponse>
  /** Every group the person hosts or was invited to. */
  listGroups(): Promise<ListGroupsResponse>
  getGroup(groupId: string): Promise<GroupStatus>
  createInvite(groupId: string): Promise<CreateInviteResponse>
  getWishlist(groupId: string): Promise<WishlistResponse>
  setWishlist(groupId: string, request: WishlistRequest): Promise<WishlistResponse>
  /** The caller's own character in this group (null clears it). Other members see it on the members list and the pairs board. */
  setCharacter(groupId: string, request: SetCharacterRequest): Promise<SetCharacterResponse>
  removeMember(groupId: string, memberId: string, request: RemoveMemberRequest): Promise<RemoveMemberResponse>
  /** The caller's own recipient. The answer is checked and only its public fields are kept. */
  reveal(groupId: string, request: RevealRequest): Promise<RevealResponse>
  /** Flags and counts that say the draw is valid. Never a pair. */
  integrity(groupId: string): Promise<IntegrityResponse>
  setExclusions(groupId: string, request: SetExclusionsRequest): Promise<SetExclusionsResponse>
  /** Draws the names (host only, state OPEN). The answer holds no pairings. */
  draw(groupId: string, request: DrawRequest): Promise<DrawResponse>
  /** Final reveal: the caller's own "I am ready to reveal my pair" tick. The answer holds counts only. */
  setReady(groupId: string, request: SetReadyRequest): Promise<SetReadyResponse>
  /** Final reveal: everyone's pairs, first names only. Refused until the pairs are open. */
  pairs(groupId: string): Promise<PairsResponse>
}

/** Gives the id token. With `renew` true it must fetch a fresh one (the old one was just refused). */
type Token = (renew?: boolean) => Promise<string | null>

export async function request<T>(
  config: AppConfig,
  getToken: Token,
  onSignedOut: () => void,
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  let res: Response | undefined
  let json: unknown = null
  // A 401 is retried once with a renewed token (the gateway refused it before our code ran, so nothing
  // was changed and a retry is safe). A second 401, or no token at all, means signed out.
  for (const renew of [false, true]) {
    const token = await getToken(renew)
    if (!token) {
      onSignedOut()
      throw new ApiError(401, 'UNAUTHENTICATED')
    }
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
    json = null
    try {
      json = await res.json()
    } catch {
      // an empty or non-JSON body
    }
    if (res.status !== 401) break
  }
  if (!res || res.status === 401) {
    onSignedOut()
    throw new ApiError(401, 'UNAUTHENTICATED')
  }
  if (!res.ok) {
    const code = typeof json === 'object' && json !== null ? (json as Record<string, unknown>)['error'] : undefined
    throw new ApiError(res.status, typeof code === 'string' ? code : 'UNKNOWN', code === 'DRAW_IMPOSSIBLE' ? readBlockedIds(json) : [])
  }
  return json as T
}

const group = (groupId: string) => `/groups/${encodeURIComponent(groupId)}`

export function createApi(config: AppConfig): Api {
  const getToken: Token = (renew) => session.token(config, renew)
  const call = <T>(method: string, path: string, body?: unknown) =>
    request<T>(config, getToken, () => session.end(), method, path, body)
  return {
    join: (req) => call<JoinResponse>('POST', '/join', req),
    createGroup: (req) => call<CreateGroupResponse>('POST', '/groups', req),
    listGroups: async () => {
      const answer = readListGroups(await call<unknown>('GET', groupsPath))
      if (!answer) throw new ApiError(0, 'UNKNOWN')
      return answer
    },
    getGroup: (id) => call<GroupStatus>('GET', group(id)),
    createInvite: (id) => call<CreateInviteResponse>('POST', `${group(id)}/invite`),
    getWishlist: (id) => call<WishlistResponse>('GET', `${group(id)}/me/wishlist`),
    setWishlist: (id, req) => call<WishlistResponse>('PUT', `${group(id)}/me/wishlist`, req),
    setCharacter: (id, req) => call<SetCharacterResponse>('PUT', `${group(id)}/me/character`, req),
    removeMember: (id, memberId, req) =>
      call<RemoveMemberResponse>('POST', `${group(id)}/members/${encodeURIComponent(memberId)}/remove`, req),
    reveal: async (groupId, req) => {
      const answer = readReveal(await call<unknown>('POST', revealPath(groupId), req))
      if (!answer) throw new ApiError(0, 'UNKNOWN')
      return answer
    },
    integrity: async (groupId) => {
      const answer = readIntegrity(await call<unknown>('GET', integrityPath(groupId)))
      if (!answer) throw new ApiError(0, 'UNKNOWN')
      return answer
    },
    draw: async (groupId, req) => {
      const answer = readDraw(await call<unknown>('POST', drawPath(groupId), req))
      if (!answer) throw new ApiError(0, 'UNKNOWN')
      return answer
    },
    setReady: async (groupId, req) => {
      const answer = readSetReady(await call<unknown>('PUT', readyPath(groupId), req))
      if (!answer) throw new ApiError(0, 'UNKNOWN')
      return answer
    },
    pairs: async (groupId) => {
      const answer = readPairs(await call<unknown>('GET', pairsPath(groupId)))
      if (!answer) throw new ApiError(0, 'UNKNOWN')
      return answer
    },
    setExclusions: async (groupId, req) => {
      const answer = readExclusions(await call<unknown>('PUT', exclusionsPath(groupId), req))
      if (!answer) throw new ApiError(0, 'UNKNOWN')
      return answer
    },
  }
}

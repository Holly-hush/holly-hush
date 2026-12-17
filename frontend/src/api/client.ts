import type {
  CreateGroupRequest,
  CreateGroupResponse,
  CreateInviteResponse,
  GroupStatus,
  JoinRequest,
  JoinResponse,
  RemoveMemberRequest,
  RemoveMemberResponse,
  WishlistRequest,
  WishlistResponse,
} from '@holly-hush/shared'
import { session } from '../auth/session.ts'
import type { AppConfig } from '../config.ts'
import { ApiError } from './errors.ts'

/**
 * Calls the backend with the signed-in user's id token. Identity is the token alone: nothing here ever sends
 * a user id. Any 401 means "not signed in" (the gateway's own body is not our error shape), and ends the session.
 * Responses are returned to the screen that asked and are never logged or stored.
 */
export interface Api {
  join(request: JoinRequest): Promise<JoinResponse>
  createGroup(request: CreateGroupRequest): Promise<CreateGroupResponse>
  getGroup(groupId: string): Promise<GroupStatus>
  createInvite(groupId: string): Promise<CreateInviteResponse>
  getWishlist(groupId: string): Promise<WishlistResponse>
  setWishlist(groupId: string, request: WishlistRequest): Promise<WishlistResponse>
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
    throw new ApiError(res.status, typeof code === 'string' ? code : 'UNKNOWN')
  }
  return json as T
}

const group = (groupId: string) => `/groups/${encodeURIComponent(groupId)}`

export function createApi(config: AppConfig): Api {
  const getToken: Token = () => session.token(config)
  const call = <T>(method: string, path: string, body?: unknown) =>
    request<T>(config, getToken, () => session.end(), method, path, body)
  return {
    join: (req) => call<JoinResponse>('POST', '/join', req),
    createGroup: (req) => call<CreateGroupResponse>('POST', '/groups', req),
    getGroup: (id) => call<GroupStatus>('GET', group(id)),
    createInvite: (id) => call<CreateInviteResponse>('POST', `${group(id)}/invite`),
    getWishlist: (id) => call<WishlistResponse>('GET', `${group(id)}/me/wishlist`),
    setWishlist: (id, req) => call<WishlistResponse>('PUT', `${group(id)}/me/wishlist`, req),
    removeMember: (id, memberId, req) =>
      call<RemoveMemberResponse>('POST', `${group(id)}/members/${encodeURIComponent(memberId)}/remove`, req),
  }
}

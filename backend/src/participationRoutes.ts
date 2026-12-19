import { ServiceError, toErrorResponse } from './errors.ts'
import type { Claims, Deps } from './group/service.ts'
import { parseBody, type GroupRouteEvent, type RouteResult } from './groupRoutes.ts'
import {
  createGroup,
  createInvite,
  getGroupStatus,
  getWishlist,
  join,
  listGroups,
  putCharacter,
  putWishlist,
} from './participation/service.ts'

const GROUP_ID = '[A-Za-z0-9_-]{1,64}'
const CREATE = /^\/groups$/
const LIST = /^\/groups$/
const JOIN = /^\/join$/
const INVITE = new RegExp(`^/groups/(${GROUP_ID})/invite$`)
const STATUS = new RegExp(`^/groups/(${GROUP_ID})$`)
const WISHLIST = new RegExp(`^/groups/(${GROUP_ID})/me/wishlist$`)
const CHARACTER = new RegExp(`^/groups/(${GROUP_ID})/me/character$`)

/**
 * The participation routes: create group, invite, join, group status and the caller's own wishlist.
 * Returns null when the request is not one of them. Identity comes only from the verified claims.
 */
export async function handleParticipationRoute(
  event: GroupRouteEvent,
  getDeps: () => Deps,
): Promise<RouteResult | null> {
  const { method, path } = event.requestContext.http
  const claims: Claims = event.requestContext.authorizer?.jwt?.claims

  const create = method === 'POST' ? CREATE.exec(path) : null
  const list = method === 'GET' ? LIST.exec(path) : null
  const joinRoute = method === 'POST' ? JOIN.exec(path) : null
  const invite = method === 'POST' ? INVITE.exec(path) : null
  const status = method === 'GET' ? STATUS.exec(path) : null
  const putList = method === 'PUT' ? WISHLIST.exec(path) : null
  const getList = method === 'GET' ? WISHLIST.exec(path) : null
  const putPicture = method === 'PUT' ? CHARACTER.exec(path) : null
  if (!create && !list && !joinRoute && !invite && !status && !putList && !getList && !putPicture) return null

  try {
    if (list) return { statusCode: 200, body: await listGroups(getDeps(), claims) }
    if (status) return { statusCode: 200, body: await getGroupStatus(getDeps(), claims, status[1] as string) }
    if (getList) return { statusCode: 200, body: await getWishlist(getDeps(), claims, getList[1] as string) }
    const body = parseBody(event)
    if (create) {
      const out = await createGroup(getDeps(), claims, {
        name: body['name'],
        budgetInr: body['budgetInr'],
        exchangeDate: body['exchangeDate'],
        displayName: body['displayName'],
      })
      return { statusCode: 201, body: out }
    }
    if (invite) return { statusCode: 201, body: await createInvite(getDeps(), claims, invite[1] as string) }
    if (joinRoute) {
      const out = await join(getDeps(), claims, { inviteCode: body['inviteCode'], displayName: body['displayName'] })
      return { statusCode: 200, body: out }
    }
    if (putPicture) {
      const out = await putCharacter(getDeps(), claims, putPicture[1] as string, { character: body['character'] })
      return { statusCode: 200, body: out }
    }
    const out = await putWishlist(getDeps(), claims, (putList as RegExpExecArray)[1] as string, { items: body['items'] })
    return { statusCode: 200, body: out }
  } catch (err) {
    if (!(err instanceof ServiceError)) {
      // Error type only. Messages and stacks could, in a bug, carry group data or a token.
      console.error('unexpected error', err instanceof Error ? err.name : 'unknown')
    }
    const { status: code, body } = toErrorResponse(err)
    return { statusCode: code, body }
  }
}

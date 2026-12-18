import { ERROR_HTTP_STATUS, type ApiError, type DrawImpossibleError, type ErrorCode } from '@holly-hush/shared'

/**
 * Fixed, safe messages. They never contain ids, names, wishlists or pairings,
 * so an error can be logged or returned without leaking anything.
 */
const MESSAGES: Record<ErrorCode, string> = {
  UNAUTHENTICATED: 'Not signed in',
  NOT_A_MEMBER: 'You are not a member of this group',
  NOT_HOST: 'Only the host can do this',
  NOT_FOUND: 'Not found',
  INVITE_INVALID: 'Invite code is unknown or expired',
  WRONG_STATE: 'This action is not allowed in the current state',
  VERSION_CONFLICT: 'The group changed. Reload and try again',
  ALREADY_MEMBER: 'You already joined this group',
  GROUP_FULL: 'This group is full',
  TOO_MANY_GROUPS: 'You are already in 5 active groups',
  LOCK_CONFIRMATION_REQUIRED: 'Revealing locks the group. Confirm to continue',
  LOCKED: 'The group is locked because a result was revealed',
  HOST_CANNOT_LEAVE: 'The host cannot leave the group',
  REVEAL_DAY_NOT_REACHED: 'The exchange day has not come yet',
  VALIDATION_FAILED: 'The request is not valid',
  TOO_FEW_MEMBERS: 'A group needs at least 3 members',
  DRAW_IMPOSSIBLE: 'No valid draw with the current blocks',
  REPAIR_IMPOSSIBLE: 'No valid repair exists. The draw is unchanged',
}

/** The only error type routes throw on purpose. Anything else becomes a 500 with no detail. */
export class ServiceError extends Error {
  readonly code: ErrorCode
  /** Only for DRAW_IMPOSSIBLE: opaque member ids. Never a pairing. */
  readonly blockedMemberIds: readonly string[] | undefined

  constructor(code: ErrorCode, blockedMemberIds?: readonly string[]) {
    super(MESSAGES[code])
    this.name = 'ServiceError'
    this.code = code
    this.blockedMemberIds = blockedMemberIds
  }
}

/** Not in the contract: a last-resort body for a bug, so nothing internal is ever sent. */
export interface InternalErrorBody {
  error: 'INTERNAL_ERROR'
  message: string
}

export interface ErrorResponse {
  status: number
  body: ApiError | DrawImpossibleError | InternalErrorBody
}

/** Turns a thrown value into the contract's error body. Unknown errors reveal nothing. */
export function toErrorResponse(err: unknown): ErrorResponse {
  if (err instanceof ServiceError) {
    const status = ERROR_HTTP_STATUS[err.code]
    if (err.code === 'DRAW_IMPOSSIBLE' && err.blockedMemberIds) {
      return {
        status,
        body: { error: 'DRAW_IMPOSSIBLE', message: err.message, blockedMemberIds: [...err.blockedMemberIds] },
      }
    }
    return { status, body: { error: err.code, message: err.message } }
  }
  // Not one of ours. No message, no stack, nothing that could hold a pairing.
  return { status: 500, body: { error: 'INTERNAL_ERROR', message: 'Something went wrong' } }
}

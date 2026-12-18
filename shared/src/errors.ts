/** Every error code and its HTTP status. See docs/contract.md, section 4. */
export const ERROR_HTTP_STATUS = {
  UNAUTHENTICATED: 401,
  NOT_A_MEMBER: 403,
  NOT_HOST: 403,
  NOT_FOUND: 404,
  INVITE_INVALID: 404,
  WRONG_STATE: 409,
  VERSION_CONFLICT: 409,
  ALREADY_MEMBER: 409,
  GROUP_FULL: 409,
  TOO_MANY_GROUPS: 409,
  LOCK_CONFIRMATION_REQUIRED: 409,
  LOCKED: 409,
  HOST_CANNOT_LEAVE: 409,
  REVEAL_DAY_NOT_REACHED: 409,
  VALIDATION_FAILED: 422,
  TOO_FEW_MEMBERS: 422,
  DRAW_IMPOSSIBLE: 422,
  REPAIR_IMPOSSIBLE: 422,
} as const

export type ErrorCode = keyof typeof ERROR_HTTP_STATUS

export const ERROR_CODES = Object.keys(ERROR_HTTP_STATUS) as ErrorCode[]

/** Error body returned by our Lambda. The gateway's own 401 body differs. */
export interface ApiError {
  error: ErrorCode
  message: string
}

/**
 * DRAW_IMPOSSIBLE may add the opaque ids of members who have no valid
 * receiver. Only the host can call draw. It never contains a pairing.
 */
export interface DrawImpossibleError extends ApiError {
  error: 'DRAW_IMPOSSIBLE'
  blockedMemberIds: string[]
}

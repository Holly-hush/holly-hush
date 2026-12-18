/** An error from our API. Only the status and the contract's error code are kept, never the server's text. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  /** Only for DRAW_IMPOSSIBLE (host only): the opaque ids of members the draw cannot place. Never a pairing. */
  readonly blockedMemberIds: readonly string[]
  constructor(status: number, code: string, blockedMemberIds: readonly string[] = []) {
    super(code)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.blockedMemberIds = blockedMemberIds
  }
}

/** Plain-language text for each error code in docs/contract.md, section 4. */
const API_MESSAGES: Record<string, string> = {
  UNAUTHENTICATED: 'Please sign in again.',
  NOT_A_MEMBER: 'You are not a member of this group.',
  NOT_HOST: 'Only the host can do that.',
  NOT_FOUND: 'We could not find that.',
  INVITE_INVALID: 'That invite code is not valid. It may have expired, or the host may have made a new one.',
  WRONG_STATE: 'That is no longer possible at this stage of the group.',
  VERSION_CONFLICT: 'The group changed while you were working. It has been reloaded: please try again.',
  ALREADY_MEMBER: 'You are already in this group.',
  GROUP_FULL: 'This group is full.',
  TOO_MANY_GROUPS: 'You are already in 5 active groups. Once one has finished, you can start or join another.',
  LOCK_CONFIRMATION_REQUIRED: 'Please confirm before you look at your match.',
  LOCKED: 'Someone has already seen their match, so people can no longer be removed.',
  HOST_CANNOT_LEAVE: 'The host cannot leave their own group.',
  REVEAL_DAY_NOT_REACHED: 'Not yet: you can tick once the exchange day has come.',
  VALIDATION_FAILED: 'Please check what you entered and try again.',
  TOO_FEW_MEMBERS: 'A group needs at least 3 people.',
  DRAW_IMPOSSIBLE: 'No valid draw exists with the current exclusions.',
  REPAIR_IMPOSSIBLE: 'The draw cannot be repaired without this person. Nothing was changed.',
}

/** The message to show for an API failure. Unknown codes get a generic message, never the raw one. */
export function apiMessage(error: { status: number; code?: string }): string {
  if (error.code && error.code in API_MESSAGES) return API_MESSAGES[error.code] as string
  if (error.status === 429) return 'Too many tries in a short time. Please wait a moment and try again.'
  if (error.status === 401) return 'Please sign in again.'
  if (error.code === 'NETWORK') return 'We could not reach the server. Check your connection and try again.'
  return 'Something went wrong on our side. Please try again.'
}

const COGNITO_MESSAGES: Record<string, string> = {
  NotAuthorizedException: 'That email or password is not right.',
  UserNotFoundException: 'That email or password is not right.',
  UserNotConfirmedException: 'This email has not been confirmed yet. Enter the code we sent you.',
  UsernameExistsException: 'There is already an account with this email. Try signing in.',
  InvalidPasswordException: 'That password is not accepted. Use at least 10 characters with a lowercase letter and a number.',
  InvalidParameterException: 'Please check the email and password you entered.',
  CodeMismatchException: 'That code is not right. Check it and try again.',
  ExpiredCodeException: 'That code has expired. We can send you a new one.',
  LimitExceededException: 'Too many tries. Please wait a while and try again.',
  TooManyRequestsException: 'Too many tries. Please wait a while and try again.',
  TooManyFailedAttemptsException: 'Too many failed tries. Please wait a while and try again.',
  ChallengeRequired: 'This account needs a password reset before it can sign in. Ask the host for help.',
  NetworkError: 'We could not reach the sign-in service. Check your connection and try again.',
}

/** The message to show for a Cognito failure, from its error type. */
export function cognitoMessage(code: string): string {
  return COGNITO_MESSAGES[code] ?? 'Something went wrong signing you in. Please try again.'
}

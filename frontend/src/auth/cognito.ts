import type { AppConfig } from '../config.ts'

/**
 * A thin client for the Cognito user pool's public API (sign up, confirm, sign in, refresh), using plain
 * fetch. The app client has no secret, so none of these calls needs credentials.
 * Only the error's type is kept. Cognito's message text is dropped, because it can echo what was typed.
 */
export class CognitoError extends Error {
  readonly code: string
  constructor(code: string) {
    super(code)
    this.name = 'CognitoError'
    this.code = code
  }
}

export interface Tokens {
  idToken: string
  /** Absent on a refresh: the existing refresh token stays valid. */
  refreshToken?: string
  /** Seconds the id token lives for. */
  expiresIn: number
}

async function call(config: AppConfig, target: string, body: object): Promise<Record<string, unknown>> {
  let res: Response
  try {
    res = await fetch(`https://cognito-idp.${config.region}.amazonaws.com/`, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-amz-json-1.1',
        'x-amz-target': `AWSCognitoIdentityProviderService.${target}`,
      },
      body: JSON.stringify(body),
    })
  } catch {
    throw new CognitoError('NetworkError')
  }
  let json: unknown = null
  try {
    json = await res.json()
  } catch {
    // no JSON body
  }
  const parsed = typeof json === 'object' && json !== null ? (json as Record<string, unknown>) : {}
  if (!res.ok) {
    const type = typeof parsed['__type'] === 'string' ? parsed['__type'].split('#').pop() : undefined
    throw new CognitoError(type || 'Unknown')
  }
  return parsed
}

function tokensFrom(result: Record<string, unknown>): Tokens {
  const auth = result['AuthenticationResult']
  if (typeof auth !== 'object' || auth === null) {
    // For example a forced password change, which this app does not handle.
    throw new CognitoError('ChallengeRequired')
  }
  const fields = auth as Record<string, unknown>
  const idToken = fields['IdToken']
  const expiresIn = fields['ExpiresIn']
  const refreshToken = fields['RefreshToken']
  if (typeof idToken !== 'string' || typeof expiresIn !== 'number') throw new CognitoError('Unknown')
  return { idToken, expiresIn, ...(typeof refreshToken === 'string' ? { refreshToken } : {}) }
}

export async function signUp(config: AppConfig, email: string, password: string): Promise<void> {
  await call(config, 'SignUp', {
    ClientId: config.clientId,
    Username: email,
    Password: password,
    UserAttributes: [{ Name: 'email', Value: email }],
  })
}

export async function confirmSignUp(config: AppConfig, email: string, code: string): Promise<void> {
  await call(config, 'ConfirmSignUp', { ClientId: config.clientId, Username: email, ConfirmationCode: code })
}

export async function resendCode(config: AppConfig, email: string): Promise<void> {
  await call(config, 'ResendConfirmationCode', { ClientId: config.clientId, Username: email })
}

/**
 * Starts a password reset: Cognito emails a code. The pool prevents user-existence errors, so this succeeds
 * for an unknown address too and nothing here reveals whether an account exists.
 */
export async function forgotPassword(config: AppConfig, email: string): Promise<void> {
  await call(config, 'ForgotPassword', { ClientId: config.clientId, Username: email })
}

/** Finishes a password reset with the emailed code and the new password. */
export async function confirmForgotPassword(config: AppConfig, email: string, code: string, newPassword: string): Promise<void> {
  await call(config, 'ConfirmForgotPassword', {
    ClientId: config.clientId,
    Username: email,
    ConfirmationCode: code,
    Password: newPassword,
  })
}

export async function signIn(config: AppConfig, email: string, password: string): Promise<Tokens> {
  const result = await call(config, 'InitiateAuth', {
    ClientId: config.clientId,
    AuthFlow: 'USER_PASSWORD_AUTH',
    AuthParameters: { USERNAME: email, PASSWORD: password },
  })
  return tokensFrom(result)
}

export async function refreshSession(config: AppConfig, refreshToken: string): Promise<Tokens> {
  const result = await call(config, 'InitiateAuth', {
    ClientId: config.clientId,
    AuthFlow: 'REFRESH_TOKEN_AUTH',
    AuthParameters: { REFRESH_TOKEN: refreshToken },
  })
  return tokensFrom(result)
}

/**
 * Mirrors the user pool's password policy in template.yaml (10 or more characters, a lowercase letter and
 * a number), only to give feedback before sending. Cognito is the authority and may refuse a password anyway.
 */
export function passwordProblem(password: string): string | null {
  if (password.length < 10) return 'Use at least 10 characters.'
  if (!/[a-z]/.test(password)) return 'Include a lowercase letter.'
  if (!/[0-9]/.test(password)) return 'Include a number.'
  return null
}

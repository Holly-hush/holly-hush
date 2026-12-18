import type { AppConfig } from '../config.ts'
import { refreshSession, type Tokens } from './cognito.ts'
import { jwtExpiry, jwtText } from './jwt.ts'

/**
 * The signed-in session. The id token lives in memory only. The refresh token is kept in session storage,
 * so a reload keeps you signed in but closing the tab does not. Neither is ever put in a URL or logged.
 */
const REFRESH_KEY = 'hh.refresh'
/** Renew this many seconds before the id token expires. */
const MARGIN_SECONDS = 60

let idToken: string | null = null
let expiresAt = 0 // milliseconds since the epoch
let restoring = false
const listeners = new Set<() => void>()

function notify(): void {
  for (const listener of listeners) listener()
}

function readRefresh(): string | null {
  try {
    return sessionStorage.getItem(REFRESH_KEY)
  } catch {
    return null
  }
}

function writeRefresh(value: string | null): void {
  try {
    if (value === null) sessionStorage.removeItem(REFRESH_KEY)
    else sessionStorage.setItem(REFRESH_KEY, value)
  } catch {
    // storage unavailable: the session then lasts until the page is closed
  }
}

function adopt(tokens: Tokens): void {
  idToken = tokens.idToken
  const exp = jwtExpiry(tokens.idToken)
  expiresAt = exp !== null ? exp * 1000 : Date.now() + tokens.expiresIn * 1000
  if (tokens.refreshToken) writeRefresh(tokens.refreshToken)
  notify()
}

export const session = {
  /** Subscribe to sign-in and sign-out. For useSyncExternalStore. */
  subscribe(listener: () => void): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  isSignedIn: (): boolean => idToken !== null,
  /** The signed-in person's own email, read from their token, for showing on their profile menu. Null when signed out. */
  email: (): string | null => (idToken === null ? null : jwtText(idToken, 'email')),
  isRestoring: (): boolean => restoring,
  start(tokens: Tokens): void {
    adopt(tokens)
  },
  end(): void {
    idToken = null
    expiresAt = 0
    writeRefresh(null)
    notify()
  },
  /** After a reload: sign in again quietly from the refresh token, if there is one. */
  async restore(config: AppConfig): Promise<void> {
    const refresh = readRefresh()
    if (!refresh) return
    restoring = true
    notify()
    try {
      adopt(await refreshSession(config, refresh))
    } catch {
      session.end()
    } finally {
      restoring = false
      notify()
    }
  },
  /**
   * A valid id token, renewed first if it is about to expire. Null if signed out. With `renew` true the
   * current token is not trusted (the API just refused it): it is renewed now, or null if that is not possible.
   */
  async token(config: AppConfig, renew = false): Promise<string | null> {
    if (!renew && idToken !== null && Date.now() < expiresAt - MARGIN_SECONDS * 1000) return idToken
    const refresh = readRefresh()
    if (!refresh) return !renew && idToken !== null && Date.now() < expiresAt ? idToken : null
    try {
      adopt(await refreshSession(config, refresh))
      return idToken
    } catch {
      session.end()
      return null
    }
  },
}

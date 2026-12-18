import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApi } from './api/client.ts'
import { session } from './auth/session.ts'

const config = { apiUrl: 'https://api.test', region: 'ap-south-1', clientId: 'client-test' }

function jwt(expSecondsFromNow: number): string {
  const part = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')
  return `${part({ alg: 'none' })}.${part({ exp: Math.floor(Date.now() / 1000) + expSecondsFromNow })}.sig`
}

const store = new Map<string, string>()

beforeEach(() => {
  store.clear()
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  })
})
afterEach(() => {
  session.end()
  vi.unstubAllGlobals()
})

const cognitoReply = (idToken: string) =>
  new Response(JSON.stringify({ AuthenticationResult: { IdToken: idToken, ExpiresIn: 3600 } }), { status: 200 })

describe('session.token', () => {
  it('returns the cached token without calling Cognito while it is still valid', async () => {
    const cached = jwt(3600)
    session.start({ idToken: cached, refreshToken: 'refresh-1', expiresIn: 3600 })
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    expect(await session.token(config)).toBe(cached)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('with renew true ignores a still-valid cached token and asks Cognito for a new one', async () => {
    session.start({ idToken: jwt(3600), refreshToken: 'refresh-1', expiresIn: 3600 })
    const fresh = jwt(7200)
    const fetchMock = vi.fn().mockResolvedValue(cognitoReply(fresh))
    vi.stubGlobal('fetch', fetchMock)
    expect(await session.token(config, true)).toBe(fresh)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('with renew true and no refresh token does not reuse the old token', async () => {
    session.start({ idToken: jwt(3600), expiresIn: 3600 })
    vi.stubGlobal('fetch', vi.fn())
    expect(await session.token(config, true)).toBeNull()
  })
})

describe('createApi wiring', () => {
  it('after a 401 the retry carries a token renewed from the refresh token', async () => {
    const stale = jwt(3600)
    const fresh = jwt(7200)
    session.start({ idToken: stale, refreshToken: 'refresh-1', expiresIn: 3600 })
    const seen: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.includes('cognito-idp')) return cognitoReply(fresh)
        const auth = String(new Headers(init?.headers).get('authorization'))
        seen.push(auth)
        return auth.endsWith(fresh) ? new Response('{"groupId":"g1"}', { status: 200 }) : new Response('{"message":"Unauthorized"}', { status: 401 })
      }),
    )
    const joined = await createApi(config).join({ inviteCode: 'AAAA-AAAA-AAAA', displayName: 'X' })
    expect(joined).toEqual({ groupId: 'g1' })
    expect(seen).toEqual([`Bearer ${stale}`, `Bearer ${fresh}`])
    expect(session.isSignedIn()).toBe(true)
  })
})

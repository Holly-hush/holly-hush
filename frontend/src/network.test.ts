import { afterEach, describe, expect, it, vi } from 'vitest'
import { request } from './api/client.ts'
import { ApiError } from './api/errors.ts'
import { CognitoError, confirmForgotPassword, forgotPassword, refreshSession, signIn } from './auth/cognito.ts'
import type { AppConfig } from './config.ts'

const config: AppConfig = { apiUrl: 'https://api.example.test', region: 'ap-south-1', clientId: 'client-1' }

const respond = (status: number, body: unknown) =>
  vi.fn(async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }))

afterEach(() => vi.unstubAllGlobals())

describe('API client', () => {
  it('sends the id token and the body, and returns the answer', async () => {
    const fetchMock = respond(200, { groupId: 'g_1', memberId: 'm_1' })
    vi.stubGlobal('fetch', fetchMock)
    const out = await request<{ groupId: string }>(config, async () => 'TOKEN', () => {}, 'POST', '/join', { inviteCode: 'X' })
    expect(out.groupId).toBe('g_1')
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api.example.test/join')
    expect((init.headers as Record<string, string>)['authorization']).toBe('Bearer TOKEN')
    expect(init.body).toBe('{"inviteCode":"X"}')
  })

  it('does not call the server when there is no token, and ends the session', async () => {
    const fetchMock = respond(200, {})
    vi.stubGlobal('fetch', fetchMock)
    const signedOut = vi.fn()
    await expect(request(config, async () => null, signedOut, 'GET', '/groups/g_1')).rejects.toMatchObject({ status: 401 })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(signedOut).toHaveBeenCalledOnce()
  })

  it('treats any 401, even with the gateway\'s own body, as signed out', async () => {
    vi.stubGlobal('fetch', respond(401, { message: 'Unauthorized' }))
    const signedOut = vi.fn()
    await expect(request(config, async () => 'T', signedOut, 'GET', '/groups/g_1')).rejects.toMatchObject({ status: 401, code: 'UNAUTHENTICATED' })
    expect(signedOut).toHaveBeenCalledOnce()
  })

  it('retries a 401 once with a renewed token and does not sign out if that works', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('{"message":"Unauthorized"}', { status: 401 }))
      .mockResolvedValueOnce(new Response('{"ok":true}', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    const getToken = vi.fn(async (renew?: boolean) => (renew ? 'NEW' : 'OLD'))
    const signedOut = vi.fn()
    await expect(request(config, getToken, signedOut, 'POST', '/x', { a: 1 })).resolves.toEqual({ ok: true })
    expect(getToken.mock.calls).toEqual([[false], [true]])
    const auth = (i: number) => ((fetchMock.mock.calls[i] as unknown as [string, RequestInit])[1].headers as Record<string, string>)['authorization']
    expect([auth(0), auth(1)]).toEqual(['Bearer OLD', 'Bearer NEW'])
    expect(signedOut).not.toHaveBeenCalled()
  })

  it('signs out after a second 401, and only retries once', async () => {
    const fetchMock = respond(401, { message: 'Unauthorized' })
    vi.stubGlobal('fetch', fetchMock)
    const signedOut = vi.fn()
    await expect(request(config, async () => 'T', signedOut, 'GET', '/x')).rejects.toMatchObject({ status: 401 })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(signedOut).toHaveBeenCalledOnce()
  })

  it('signs out when a renewed token cannot be had after a 401, without a second request', async () => {
    const fetchMock = respond(401, {})
    vi.stubGlobal('fetch', fetchMock)
    const signedOut = vi.fn()
    await expect(request(config, async (renew) => (renew ? null : 'T'), signedOut, 'GET', '/x')).rejects.toMatchObject({ status: 401 })
    expect(fetchMock).toHaveBeenCalledOnce()
    expect(signedOut).toHaveBeenCalledOnce()
  })

  it('does not retry an error that is not a 401', async () => {
    const fetchMock = respond(409, { error: 'VERSION_CONFLICT' })
    vi.stubGlobal('fetch', fetchMock)
    await expect(request(config, async () => 'T', () => {}, 'POST', '/x', {})).rejects.toMatchObject({ status: 409 })
    expect(fetchMock).toHaveBeenCalledOnce()
  })

  it('keeps only the status and the contract error code', async () => {
    vi.stubGlobal('fetch', respond(409, { error: 'VERSION_CONFLICT', message: 'stale, from sub-abc' }))
    const err = await request(config, async () => 'T', () => {}, 'POST', '/x', {}).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err).toMatchObject({ status: 409, code: 'VERSION_CONFLICT' })
    expect(JSON.stringify(err)).not.toContain('sub-abc')
    expect((err as Error).message).not.toContain('sub-abc')
  })

  it('reports a body that is not JSON, and a network failure, without throwing anything odd', async () => {
    vi.stubGlobal('fetch', respond(502, 'Bad gateway'))
    await expect(request(config, async () => 'T', () => {}, 'GET', '/x')).rejects.toMatchObject({ status: 502, code: 'UNKNOWN' })
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('failed') }))
    await expect(request(config, async () => 'T', () => {}, 'GET', '/x')).rejects.toMatchObject({ status: 0, code: 'NETWORK' })
  })
})

describe('Cognito client', () => {
  it('signs in with the password flow and returns the tokens', async () => {
    const fetchMock = respond(200, { AuthenticationResult: { IdToken: 'id', RefreshToken: 'refresh', ExpiresIn: 3600 } })
    vi.stubGlobal('fetch', fetchMock)
    expect(await signIn(config, 'a@example.test', 'pw')).toEqual({ idToken: 'id', refreshToken: 'refresh', expiresIn: 3600 })
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://cognito-idp.ap-south-1.amazonaws.com/')
    expect((init.headers as Record<string, string>)['x-amz-target']).toBe('AWSCognitoIdentityProviderService.InitiateAuth')
    expect(JSON.parse(init.body as string)).toMatchObject({ ClientId: 'client-1', AuthFlow: 'USER_PASSWORD_AUTH' })
  })

  it('keeps only the error type, never the message', async () => {
    vi.stubGlobal('fetch', respond(400, { __type: 'com.amazon.coral.service#NotAuthorizedException', message: 'Incorrect username or password for a@example.test' }))
    const err = await signIn(config, 'a@example.test', 'pw').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(CognitoError)
    expect((err as CognitoError).code).toBe('NotAuthorizedException')
    expect((err as Error).message).not.toContain('a@example.test')
  })

  it('reports a challenge (for example a forced password change) as one the app cannot handle', async () => {
    vi.stubGlobal('fetch', respond(200, { ChallengeName: 'NEW_PASSWORD_REQUIRED' }))
    await expect(signIn(config, 'a@example.test', 'pw')).rejects.toMatchObject({ code: 'ChallengeRequired' })
  })

  it('a refresh returns a new id token and no new refresh token', async () => {
    vi.stubGlobal('fetch', respond(200, { AuthenticationResult: { IdToken: 'id2', ExpiresIn: 3600 } }))
    expect(await refreshSession(config, 'refresh')).toEqual({ idToken: 'id2', expiresIn: 3600 })
  })

  it('reports a network failure as its own error', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('failed') }))
    await expect(signIn(config, 'a@example.test', 'pw')).rejects.toMatchObject({ code: 'NetworkError' })
  })

  it('starts a password reset with the ForgotPassword call', async () => {
    const fetchMock = respond(200, { CodeDeliveryDetails: {} })
    vi.stubGlobal('fetch', fetchMock)
    await forgotPassword(config, 'a@example.test')
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect((init.headers as Record<string, string>)['x-amz-target']).toBe('AWSCognitoIdentityProviderService.ForgotPassword')
    expect(JSON.parse(init.body as string)).toEqual({ ClientId: 'client-1', Username: 'a@example.test' })
  })

  it('finishes a password reset with the code and the new password', async () => {
    const fetchMock = respond(200, {})
    vi.stubGlobal('fetch', fetchMock)
    await confirmForgotPassword(config, 'a@example.test', '123456', 'new-password-1')
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect((init.headers as Record<string, string>)['x-amz-target']).toBe('AWSCognitoIdentityProviderService.ConfirmForgotPassword')
    expect(JSON.parse(init.body as string)).toEqual({ ClientId: 'client-1', Username: 'a@example.test', ConfirmationCode: '123456', Password: 'new-password-1' })
  })

  it('reports a wrong reset code by its type only', async () => {
    vi.stubGlobal('fetch', respond(400, { __type: 'CodeMismatchException', message: 'Invalid code for a@example.test' }))
    const err = await confirmForgotPassword(config, 'a@example.test', '000000', 'new-password-1').catch((e: unknown) => e)
    expect((err as CognitoError).code).toBe('CodeMismatchException')
    expect((err as Error).message).not.toContain('a@example.test')
  })
})

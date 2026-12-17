import { describe, expect, it } from 'vitest'
import { apiMessage, cognitoMessage } from './api/errors.ts'
import { passwordProblem } from './auth/cognito.ts'
import { jwtExpiry } from './auth/jwt.ts'
import { ConfigError, loadConfig } from './config.ts'
import { formatInviteInput, isCompleteInvite } from './invite.ts'
import { inviteLink, parseHash } from './router.ts'

const b64url = (value: unknown) => btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

describe('loadConfig', () => {
  it('reads the settings, trims the API address and defaults the region', () => {
    expect(loadConfig({ VITE_API_URL: ' https://api.example.test/ ', VITE_COGNITO_CLIENT_ID: 'abc' })).toEqual({
      apiUrl: 'https://api.example.test',
      clientId: 'abc',
      region: 'ap-south-1',
    })
  })

  it('names every missing setting', () => {
    try {
      loadConfig({})
      expect.unreachable()
    } catch (err) {
      expect(err).toBeInstanceOf(ConfigError)
      expect((err as ConfigError).missing).toEqual(['VITE_API_URL', 'VITE_COGNITO_CLIENT_ID'])
    }
  })
})

describe('invite codes', () => {
  it('tidies what was typed or pasted into XXXX-XXXX-XXXX', () => {
    expect(formatInviteInput('k7m2 9qxa-4tle')).toBe('K7M2-9QXA-4TLE')
    expect(formatInviteInput('k7m2')).toBe('K7M2')
    expect(formatInviteInput('')).toBe('')
  })

  it('stops at 12 characters and drops symbols', () => {
    expect(formatInviteInput('K7M29QXA4TLEEXTRA!!')).toBe('K7M2-9QXA-4TLE')
  })

  it('knows when a code is complete', () => {
    expect(isCompleteInvite('K7M2-9QXA-4TLE')).toBe(true)
    expect(isCompleteInvite('K7M2-9QXA')).toBe(false)
  })
})

describe('addresses', () => {
  it('reads an invite link and tidies the code', () => {
    expect(parseHash('#/join?code=k7m2-9qxa-4tle')).toEqual({ name: 'join', code: 'K7M2-9QXA-4TLE' })
    expect(parseHash('#/join')).toEqual({ name: 'join', code: '' })
  })

  it('treats anything else as home', () => {
    expect(parseHash('')).toEqual({ name: 'home' })
    expect(parseHash('#/nowhere')).toEqual({ name: 'home' })
  })

  it('builds a link with the code after the #, where browsers never send it to a server', () => {
    const link = inviteLink('https://app.example.test', 'K7M2-9QXA-4TLE')
    expect(link).toBe('https://app.example.test/#/join?code=K7M2-9QXA-4TLE')
    expect(new URL(link).search).toBe('')
  })
})

describe('jwtExpiry', () => {
  it('reads the expiry from the payload', () => {
    expect(jwtExpiry(`h.${b64url({ exp: 1800000000 })}.s`)).toBe(1800000000)
  })

  it('returns null for anything unreadable', () => {
    expect(jwtExpiry('')).toBeNull()
    expect(jwtExpiry('only-one-part')).toBeNull()
    expect(jwtExpiry('h.!!!.s')).toBeNull()
    expect(jwtExpiry(`h.${b64url({ sub: 'x' })}.s`)).toBeNull()
    expect(jwtExpiry(`h.${b64url('text')}.s`)).toBeNull()
  })
})

describe('messages', () => {
  it('gives plain language for each contract error', () => {
    for (const code of ['NOT_A_MEMBER', 'NOT_HOST', 'INVITE_INVALID', 'VERSION_CONFLICT', 'ALREADY_MEMBER', 'GROUP_FULL', 'LOCKED', 'TOO_FEW_MEMBERS', 'DRAW_IMPOSSIBLE']) {
      const text = apiMessage({ status: 409, code })
      expect(text.length).toBeGreaterThan(10)
      expect(text).not.toBe(code)
    }
  })

  it('handles the gateway cases that have no contract code', () => {
    expect(apiMessage({ status: 429 })).toMatch(/too many/i)
    expect(apiMessage({ status: 401 })).toMatch(/sign in/i)
    expect(apiMessage({ status: 0, code: 'NETWORK' })).toMatch(/reach the server/i)
  })

  it('never shows an unknown code or server text', () => {
    const text = apiMessage({ status: 500, code: 'SOMETHING_ODD_sub-123' })
    expect(text).not.toContain('SOMETHING_ODD')
    expect(text).not.toContain('sub-123')
  })

  it('maps Cognito failures, and treats an unknown user like a wrong password', () => {
    expect(cognitoMessage('NotAuthorizedException')).toBe(cognitoMessage('UserNotFoundException'))
    expect(cognitoMessage('CodeMismatchException')).toMatch(/code/i)
    expect(cognitoMessage('Surprise')).toMatch(/try again/i)
  })
})

describe('passwordProblem', () => {
  it('accepts what the user pool accepts', () => {
    expect(passwordProblem('longenough1')).toBeNull()
  })

  it('explains what is missing', () => {
    expect(passwordProblem('short1')).toMatch(/10/)
    expect(passwordProblem('LONGENOUGH123')).toMatch(/lowercase/)
    expect(passwordProblem('longenoughhh')).toMatch(/number/)
  })
})

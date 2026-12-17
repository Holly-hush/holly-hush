import { ERROR_CODES, ERROR_HTTP_STATUS } from '@holly-hush/shared'
import { describe, expect, it } from 'vitest'
import { requireHost, requireMember, subFromClaims } from './auth.ts'
import { ServiceError, toErrorResponse } from './errors.ts'
import { openGroup } from './group/testkit.ts'

describe('subFromClaims', () => {
  it('returns the verified sub', () => {
    expect(subFromClaims({ sub: 'abc-123', email: 'x' })).toBe('abc-123')
  })

  it('rejects missing, empty and non-string subs', () => {
    for (const claims of [undefined, null, {}, { sub: '' }, { sub: 12 }, { sub: null }, { Sub: 'x' }]) {
      expect(() => subFromClaims(claims)).toThrow(ServiceError)
      try {
        subFromClaims(claims)
      } catch (e) {
        expect((e as ServiceError).code).toBe('UNAUTHENTICATED')
      }
    }
  })
})

describe('membership and host checks', () => {
  const group = openGroup(4)

  it('finds a member by sub, and refuses a stranger', () => {
    expect(requireMember(group, 'sub-2').memberId).toBe('m2')
    expect(() => requireMember(group, 'sub-99')).toThrow(/not a member/i)
  })

  it('lets only the host through', () => {
    expect(requireHost(group, 'sub-0').memberId).toBe('m0')
    expect(() => requireHost(group, 'sub-1')).toThrow(/only the host/i)
    expect(() => requireHost(group, 'sub-99')).toThrow(/not a member/i)
  })
})

describe('error bodies', () => {
  it('every code maps to its contract status with a fixed message and no ids', () => {
    for (const code of ERROR_CODES) {
      const { status, body } = toErrorResponse(new ServiceError(code))
      expect(status).toBe(ERROR_HTTP_STATUS[code])
      expect(body.error).toBe(code)
      expect(body.message).not.toMatch(/m\d|sub|g1/)
    }
  })

  it('DRAW_IMPOSSIBLE carries the blocked member ids and nothing else', () => {
    const { status, body } = toErrorResponse(new ServiceError('DRAW_IMPOSSIBLE', ['m1', 'm2']))
    expect(status).toBe(422)
    expect(body).toEqual({ error: 'DRAW_IMPOSSIBLE', message: 'No valid draw with the current blocks', blockedMemberIds: ['m1', 'm2'] })
  })

  it('an unknown error reveals nothing about itself', () => {
    const { status, body } = toErrorResponse(new Error('m1 gives to m2'))
    expect(status).toBe(500)
    expect(JSON.stringify(body)).not.toContain('m1')
  })
})

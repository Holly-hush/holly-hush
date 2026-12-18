import { describe, expect, it } from 'vitest'
import { ERROR_CODES, ERROR_HTTP_STATUS } from './index.ts'

// Expected statuses are copied from the error table in docs/contract.md, section 4.
const EXPECTED: Record<string, number> = {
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
}

describe('error codes match the contract', () => {
  it('has exactly the contract codes, each with the contract status', () => {
    expect({ ...ERROR_HTTP_STATUS }).toEqual(EXPECTED)
  })

  it('every code has a client or conflict status (4xx)', () => {
    for (const code of ERROR_CODES) {
      const status = ERROR_HTTP_STATUS[code]
      expect(status).toBeGreaterThanOrEqual(400)
      expect(status).toBeLessThan(500)
    }
  })

  it('lists every code once', () => {
    expect(new Set(ERROR_CODES).size).toBe(ERROR_CODES.length)
    expect(ERROR_CODES).toHaveLength(Object.keys(EXPECTED).length)
  })
})

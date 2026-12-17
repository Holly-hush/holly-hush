import { describe, expect, it } from 'vitest'
import { HARD_LIMITS, LIMITS } from './index.ts'

// Expected values are copied from the limits table in docs/contract.md, section 3.
describe('LIMITS match the contract', () => {
  it('members per group is 3 to 20', () => {
    expect(LIMITS.members).toEqual({ min: 3, max: 20 })
  })

  it('text lengths', () => {
    expect(LIMITS.groupNameLength).toEqual({ min: 1, max: 60 })
    expect(LIMITS.displayNameLength).toEqual({ min: 1, max: 40 })
    expect(LIMITS.wishlistItems).toEqual({ max: 5 })
    expect(LIMITS.wishlistItemLength).toEqual({ min: 1, max: 100 })
  })

  it('budget, blocked pairs and invite rules', () => {
    expect(LIMITS.budgetInr).toEqual({ min: 1, max: 100000 })
    expect(LIMITS.blockedPairs).toEqual({ max: 50 })
    expect(LIMITS.inviteCodeLength).toBe(12)
    expect(LIMITS.inviteValidHours).toBe(48)
  })

  it('hard limit is the 400 KB DynamoDB item size', () => {
    expect(HARD_LIMITS.groupItemMaxBytes).toBe(400 * 1024)
  })
})

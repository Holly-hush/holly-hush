/**
 * Single source of every limit. Frontend, backend and tests read from here.
 * Soft limits are our choice and change only through a contract PR that also
 * updates this file, the validation and the tests. Hard limits come from the
 * platform. See docs/contract.md, section 3.
 */
export const LIMITS = {
  members: { min: 3, max: 20 },
  groupNameLength: { min: 1, max: 60 },
  displayNameLength: { min: 1, max: 40 },
  wishlistItems: { max: 5 },
  wishlistItemLength: { min: 1, max: 100 },
  budgetInr: { min: 1, max: 100000 },
  blockedPairs: { max: 50 },
  inviteCodeLength: 12,
  inviteValidHours: 48,
  /** Days after the exchange day the group waits for the last tick; then the pairs open anyway (docs/contract.md, section 2a). */
  finalRevealWaitDays: 3,
  /** Most active groups one person can be in at a time (create and join are refused beyond this). */
  activeGroupsMax: 5,
  /** Most groups one person can see in the "my groups" list, finished ones included. */
  myGroupsMax: 50,
} as const

/** Limits that come from the platform and cannot be changed by us. */
export const HARD_LIMITS = {
  /** DynamoDB maximum item size, in bytes (400 KB). */
  groupItemMaxBytes: 400 * 1024,
} as const

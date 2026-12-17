/** Group states. The first reveal moves DRAWN to LOCKED. No way back. */
export const GROUP_STATES = ['OPEN', 'DRAWN', 'LOCKED'] as const
export type GroupState = (typeof GROUP_STATES)[number]

export const ROLES = ['HOST', 'MEMBER'] as const
export type Role = (typeof ROLES)[number]

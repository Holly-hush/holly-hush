import type { GroupStatus } from '@holly-hush/shared'

/**
 * What the group page offers for each state and role, as plain data so it can be tested. The server enforces all of
 * this too; the page only avoids offering what would be refused. See docs/contract.md, sections 2 and 5.
 */
export interface GroupView {
  /** The host can make an invite link only while people can still join. */
  canInvite: boolean
  /** Wishlists freeze at the draw. */
  canEditWishlist: boolean
  /** 'allowed', or why not: the host cannot leave, and nobody can once a match has been revealed. */
  leave: 'allowed' | 'host' | 'locked'
}

export function groupView(status: Pick<GroupStatus, 'state' | 'me'>): GroupView {
  const host = status.me.role === 'HOST'
  return {
    canInvite: host && status.state === 'OPEN',
    canEditWishlist: status.state === 'OPEN',
    leave: host ? 'host' : status.state === 'LOCKED' ? 'locked' : 'allowed',
  }
}

/** The warning shown before leaving. After the draw nobody can join, so leaving cannot be undone. */
export function leaveWarning(groupName: string, state: GroupStatus['state']): string {
  return state === 'OPEN'
    ? `Leave "${groupName}"? You will need a new invite to come back.`
    : `Leave "${groupName}"? This is permanent: nobody can join after the draw, so you cannot come back. The draw will be adjusted for the others.`
}

/** What to tell someone whose group has gone from under them (the next load returned this error code). */
export function goneNotice(code: string | undefined): string {
  return code === 'NOT_A_MEMBER'
    ? 'You are no longer in that group. The host may have removed you.'
    : 'We could not find that group any more.'
}

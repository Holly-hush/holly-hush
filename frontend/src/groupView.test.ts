import type { GroupState, Role } from '@holly-hush/shared'
import { describe, expect, it } from 'vitest'
import { goneNotice, groupView, leaveWarning } from './groupView.ts'

const status = (state: GroupState, role: Role) => ({
  state,
  me: { memberId: 'm_1', role, hasWishlist: false, matchUpdated: false, ready: false },
})

describe('what the group page offers', () => {
  it('lets the host invite, edit wishlists, but not leave, while OPEN', () => {
    expect(groupView(status('OPEN', 'HOST'))).toEqual({ canInvite: true, canEditWishlist: true, leave: 'host' })
  })

  it('lets a member edit their wishlist and leave while OPEN, but not invite', () => {
    expect(groupView(status('OPEN', 'MEMBER'))).toEqual({ canInvite: false, canEditWishlist: true, leave: 'allowed' })
  })

  it('freezes wishlists and invites at the draw, and still lets a member leave', () => {
    expect(groupView(status('DRAWN', 'MEMBER'))).toEqual({ canInvite: false, canEditWishlist: false, leave: 'allowed' })
    expect(groupView(status('DRAWN', 'HOST'))).toEqual({ canInvite: false, canEditWishlist: false, leave: 'host' })
  })

  it('stops everyone leaving once a match has been revealed (the host still cannot leave)', () => {
    expect(groupView(status('LOCKED', 'MEMBER'))).toEqual({ canInvite: false, canEditWishlist: false, leave: 'locked' })
    expect(groupView(status('LOCKED', 'HOST'))).toEqual({ canInvite: false, canEditWishlist: false, leave: 'host' })
  })
})

describe('messages', () => {
  it('says leaving needs a new invite before the draw, and is permanent after it', () => {
    expect(leaveWarning('Family', 'OPEN')).toContain('new invite')
    expect(leaveWarning('Family', 'DRAWN')).toContain('permanent')
    expect(leaveWarning('Family', 'DRAWN')).not.toContain('new invite')
  })

  it('explains a group that has gone from under someone', () => {
    expect(goneNotice('NOT_A_MEMBER')).toContain('no longer in that group')
    expect(goneNotice('NOT_FOUND')).toContain('could not find')
    expect(goneNotice(undefined)).toContain('could not find')
  })
})

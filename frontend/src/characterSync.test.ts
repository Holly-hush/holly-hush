import { describe, expect, it } from 'vitest'
import { characterToSend } from './characterSync.ts'
import { readPairs } from './finalReveal.ts'
import { readReveal } from './reveal.ts'

const status = (character?: string) => ({
  me: { memberId: 'm1', role: 'MEMBER' as const, hasWishlist: false, matchUpdated: false, ready: false },
  members: [
    { memberId: 'm0', displayName: 'Asha', hasWishlist: false, character: 'star' },
    { memberId: 'm1', displayName: 'Riya', hasWishlist: false, ...(character ? { character } : {}) },
  ],
})

describe('sharing my character with the group', () => {
  it('sends the local choice when the server does not hold it yet', () => {
    expect(characterToSend(status(), 'bell')).toBe('bell')
    expect(characterToSend(status('tree'), 'bell')).toBe('bell')
  })
  it('sends nothing when the server already holds the same one', () => {
    expect(characterToSend(status('bell'), 'bell')).toBeUndefined()
    expect(characterToSend(status(), null)).toBeUndefined()
  })
  it('clears the server copy when the person went back to their initial', () => {
    expect(characterToSend(status('bell'), null)).toBeNull()
  })
  it('never sends an id that is not on the fixed list, and looks only at my own entry', () => {
    expect(characterToSend(status(), 'dragon')).toBeUndefined()
    expect(characterToSend(status('dragon'), null)).toBeUndefined()
    expect(characterToSend({ ...status(), me: { ...status().me, memberId: 'nobody' } }, 'bell')).toBeUndefined()
  })
})

describe('characters in answers', () => {
  it('the pairs board keeps a fixed id and drops anything else', () => {
    const board = readPairs({ pairs: [{ giverName: 'A', receiverName: 'B', giverCharacter: 'bell', receiverCharacter: '../x' }] })
    expect(board?.pairs[0]).toEqual({ giverName: 'A', receiverName: 'B', giverCharacter: 'bell' })
  })
  it('a reveal keeps a fixed id and drops anything else', () => {
    const base = { receiverName: 'Riya', wishlist: ['Mug'], state: 'LOCKED' }
    expect(readReveal({ ...base, receiverCharacter: 'star' })?.receiverCharacter).toBe('star')
    expect(readReveal({ ...base, receiverCharacter: '<img>' })).toEqual(base)
  })
})

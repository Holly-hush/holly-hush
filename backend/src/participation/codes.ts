import { createHash } from 'node:crypto'
import { LIMITS, type RandomInt } from '@holly-hush/shared'

/** 31 symbols with no I, L, O, 0 or 1, so a code read aloud or copied by hand is hard to get wrong. */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const ID_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789'

function pick(alphabet: string, length: number, randomInt: RandomInt): string {
  let out = ''
  for (let i = 0; i < length; i++) out += alphabet[randomInt(alphabet.length)] as string
  return out
}

/** A 12-character code shown as XXXX-XXXX-XXXX (about 59 bits). Only its hash is ever stored. */
export function newInviteCode(randomInt: RandomInt): string {
  const raw = pick(CODE_ALPHABET, LIMITS.inviteCodeLength, randomInt)
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`
}

/**
 * What a person typed, reduced to the 12 symbols, or null if it cannot be a code.
 * Case, dashes and spaces are ignored. A wrong-looking code is treated like an unknown one.
 */
export function normalizeInviteCode(input: unknown): string | null {
  if (typeof input !== 'string' || input.length > 64) return null
  const raw = input.toUpperCase().replace(/[\s-]/g, '')
  if (raw.length !== LIMITS.inviteCodeLength) return null
  for (const ch of raw) if (!CODE_ALPHABET.includes(ch)) return null
  return raw
}

export function hashInviteCode(normalized: string): string {
  return createHash('sha256').update(normalized).digest('hex')
}

/** Opaque random ids (about 82 bits for a group, 62 for a member). Never derived from the `sub`. */
export const newGroupId = (randomInt: RandomInt): string => `g_${pick(ID_ALPHABET, 16, randomInt)}`
export const newMemberId = (randomInt: RandomInt): string => `m_${pick(ID_ALPHABET, 12, randomInt)}`

import { LIMITS } from '@holly-hush/shared'

/**
 * Invite codes are 12 letters and digits shown as XXXX-XXXX-XXXX. This only tidies what a person types or
 * pastes (case, spaces, dashes). The server decides whether a code is real, so a wrong code and an expired
 * one look the same to the person.
 */
export function formatInviteInput(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, LIMITS.inviteCodeLength)
  return clean.match(/.{1,4}/g)?.join('-') ?? ''
}

/** True when the code has all 12 characters, so it is worth sending. */
export function isCompleteInvite(formatted: string): boolean {
  return formatted.replace(/-/g, '').length === LIMITS.inviteCodeLength
}

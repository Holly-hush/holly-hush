import type { GroupStatus } from '@holly-hush/shared'
import { isCharacterId } from '@holly-hush/shared'

/** Told to every open group screen when the person picks a different character, so the change reaches the others at once. */
export const PROFILE_CHANGED = 'hh-profile-changed'

/**
 * What to send to the server so other members see this person's character: the local choice if the server does not
 * already hold it, or `undefined` when there is nothing to do. `null` means "clear it" (the person chose their initial).
 * Only the person's own member entry is ever compared, and only a fixed id is ever sent.
 */
export function characterToSend(status: Pick<GroupStatus, 'members' | 'me'>, local: string | null): string | null | undefined {
  const mine = status.members.find((m) => m.memberId === status.me.memberId)
  if (!mine) return undefined
  const wanted = local !== null && isCharacterId(local) ? local : null
  const stored = mine.character !== undefined && isCharacterId(mine.character) ? mine.character : null
  return wanted === stored ? undefined : wanted
}

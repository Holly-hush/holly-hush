import type { GroupStatus } from '@holly-hush/shared'
import { isCharacterId } from '@holly-hush/shared'

/** Told to every open group screen when the person picks a different character, so the change reaches the others at once. */
export const PROFILE_CHANGED = 'hh-profile-changed'

/**
 * What to send to the server so other members see this person's character, or `undefined` when there is nothing to do.
 * `null` means "clear it" (the person chose their initial). Only the person's own member entry is ever compared, and only
 * a fixed id is ever sent.
 *
 * A character the person picked is always sent. A default (handed out from the email, never picked) is sent only when the
 * server has none yet, so a device where nothing was picked can never overwrite a pick made on another device.
 */
export function characterToSend(
  status: Pick<GroupStatus, 'members' | 'me'>,
  local: string | null,
  picked: boolean,
): string | null | undefined {
  const mine = status.members.find((m) => m.memberId === status.me.memberId)
  if (!mine) return undefined
  const wanted = local !== null && isCharacterId(local) ? local : null
  const stored = mine.character !== undefined && isCharacterId(mine.character) ? mine.character : null
  if (wanted === stored) return undefined
  if (!picked && stored !== null) return undefined
  return wanted
}

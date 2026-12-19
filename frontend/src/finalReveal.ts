import { LIMITS, isCharacterId, type GroupStatus, type PairsResponse, type SetReadyRequest, type SetReadyResponse } from '@holly-hush/shared'
import { formatShortDate } from './share.ts'

/**
 * The final reveal, as the screens see it: on the exchange day each person ticks "I am ready to reveal my pair", and when
 * everyone has (or the wait is over) the group reads all the pairs. The tick counts and the board hold first names only:
 * no ids, nothing else. Nothing here is stored or logged.
 */

export const readyPath = (groupId: string): string => `/groups/${encodeURIComponent(groupId)}/me/ready`
export const pairsPath = (groupId: string): string => `/groups/${encodeURIComponent(groupId)}/pairs`

export const readyBody = (ready: boolean): SetReadyRequest => ({ ready })

const isCount = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0

/** Checks the tick answer has the shape we expect and keeps only the public fields. Null for anything else. */
export function readSetReady(json: unknown): SetReadyResponse | null {
  if (typeof json !== 'object' || json === null) return null
  const { ready, readyCount, memberCount, pairsOpen, version } = json as Record<string, unknown>
  if (typeof ready !== 'boolean' || typeof pairsOpen !== 'boolean') return null
  if (!isCount(readyCount) || !isCount(memberCount) || !isCount(version) || readyCount > memberCount) return null
  return { ready, readyCount, memberCount, pairsOpen, version }
}

const isName = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '' && v.length <= LIMITS.displayNameLength.max

/** Checks the board: a bounded list of two first names each, and keeps only those two fields. Null for anything else. */
export function readPairs(json: unknown): PairsResponse | null {
  if (typeof json !== 'object' || json === null) return null
  const { pairs } = json as Record<string, unknown>
  if (!Array.isArray(pairs) || pairs.length === 0 || pairs.length > LIMITS.members.max) return null
  const clean: PairsResponse['pairs'] = []
  for (const item of pairs as unknown[]) {
    if (typeof item !== 'object' || item === null) return null
    const { giverName, receiverName, giverCharacter, receiverCharacter } = item as Record<string, unknown>
    if (!isName(giverName) || !isName(receiverName)) return null
    // A character is a fixed id or nothing: anything else is dropped.
    clean.push({
      giverName,
      receiverName,
      ...(isCharacterId(giverCharacter) ? { giverCharacter } : {}),
      ...(isCharacterId(receiverCharacter) ? { receiverCharacter } : {}),
    })
  }
  return { pairs: clean }
}

/** What the reveal-day card shows. */
export type DayView =
  | { kind: 'not-yet'; opensOn: string }
  | { kind: 'tick'; ready: boolean; readyCount: number; memberCount: number; autoOpensOn: string }
  | { kind: 'open' }

export function dayView(status: Pick<GroupStatus, 'state' | 'memberCount' | 'me' | 'reveal'>): DayView {
  if (status.reveal.pairsOpen) return { kind: 'open' }
  if (!status.reveal.dayReached) return { kind: 'not-yet', opensOn: status.reveal.opensOn }
  return { kind: 'tick', ready: status.me.ready, readyCount: status.reveal.readyCount, memberCount: status.memberCount, autoOpensOn: status.reveal.autoOpensOn }
}

/** "3 of 5 are ready", counts only. */
export function readyLine(readyCount: number, memberCount: number): string {
  return `${readyCount} of ${memberCount} ${readyCount === 1 && memberCount === 1 ? 'is' : 'are'} ready`
}

/** The plain sentence under the tick. */
export function waitLine(autoOpensOn: string): string {
  return `Everyone sees all the pairs once everyone has ticked, or on ${formatShortDate(autoOpensOn)} at the latest.`
}

export function notYetLine(opensOn: string): string {
  return `On ${formatShortDate(opensOn)} you can tick "I am ready to reveal my pair". The board opens when everyone has.`
}

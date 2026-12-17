import type { DrawRequest, DrawResponse, GroupState, GroupStatus, RemoveMemberRequest, RemoveMemberResponse, RepairCounts } from '@holly-hush/shared'
import { labelsFor, nameOf } from './exclusions.ts'

/**
 * Screen 4, the host dashboard: pure rules and small state machines. The view only draws what these say.
 * Nothing here knows a pairing. The host sees counts and opaque ids from the contract, nothing else.
 */

export const MIN_MEMBERS = 3

export function drawPath(groupId: string): string {
  return `/groups/${encodeURIComponent(groupId)}/draw`
}

export function removePath(groupId: string, memberId: string): string {
  return `/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(memberId)}/remove`
}

export function drawBody(version: number): DrawRequest {
  return { expectedVersion: version }
}

export function removeBody(version: number): RemoveMemberRequest {
  return { expectedVersion: version }
}

/* ---------- what the host can do right now ---------- */

export type DrawBlock = 'NOT_HOST' | 'NOT_OPEN' | 'TOO_FEW'

/** Why the draw button is off, or null when the host can draw. */
export function drawBlocker(status: Pick<GroupStatus, 'state' | 'memberCount' | 'me'>): DrawBlock | null {
  if (status.me.role !== 'HOST') return 'NOT_HOST'
  if (status.state !== 'OPEN') return 'NOT_OPEN'
  if (status.memberCount < MIN_MEMBERS) return 'TOO_FEW'
  return null
}

export function describeDrawBlocker(blocker: DrawBlock, memberCount: number): string {
  switch (blocker) {
    case 'NOT_HOST':
      return 'Only the host can draw the names.'
    case 'NOT_OPEN':
      return 'The names have already been drawn.'
    case 'TOO_FEW': {
      const need = MIN_MEMBERS - memberCount
      return `You need ${need} more ${need === 1 ? 'person' : 'people'} before the draw (at least ${MIN_MEMBERS}).`
    }
  }
}

export type RemoveBlock = 'NOT_HOST' | 'LOCKED' | 'IS_HOST' | 'TOO_FEW'

/** Why removing this person is off, or null when it is allowed. After any reveal removal is always refused. */
export function removeBlocker(status: Pick<GroupStatus, 'state' | 'memberCount' | 'me'>, memberId: string): RemoveBlock | null {
  if (status.me.role !== 'HOST') return 'NOT_HOST'
  if (status.state === 'LOCKED') return 'LOCKED'
  if (memberId === status.me.memberId) return 'IS_HOST'
  if (status.state === 'DRAWN' && status.memberCount - 1 < MIN_MEMBERS) return 'TOO_FEW'
  return null
}

export function describeRemoveBlocker(blocker: RemoveBlock): string {
  switch (blocker) {
    case 'NOT_HOST':
      return 'Only the host can remove people.'
    case 'LOCKED':
      return 'Someone has seen their match, so nobody can be removed now.'
    case 'IS_HOST':
      return 'The host cannot leave their own group.'
    case 'TOO_FEW':
      return `A drawn group needs at least ${MIN_MEMBERS} people.`
  }
}

/* ---------- the journey strip: Gather, Draw, Reveal ---------- */

export interface Stage {
  key: GroupState
  label: string
  status: 'done' | 'now' | 'next'
}

const ORDER: { key: GroupState; label: string }[] = [
  { key: 'OPEN', label: 'Gather' },
  { key: 'DRAWN', label: 'Drawn' },
  { key: 'LOCKED', label: 'Revealing' },
]

export function stages(state: GroupState): Stage[] {
  const at = ORDER.findIndex((s) => s.key === state)
  return ORDER.map((s, i) => ({ ...s, status: i < at ? 'done' : i === at ? 'now' : 'next' }))
}

/** One friendly sentence for what the host should do next. */
export function nextHint(status: Pick<GroupStatus, 'state' | 'memberCount' | 'members'>): string {
  if (status.state === 'OPEN') {
    if (status.memberCount < MIN_MEMBERS) return 'Share the invite and wait for friends to join.'
    const waiting = status.members.filter((m) => !m.hasWishlist).length
    if (waiting > 0) return `Everyone can draw now. ${waiting} ${waiting === 1 ? 'person has' : 'people have'} no wishlist yet.`
    return 'Everyone is in and ready. Time to draw the names.'
  }
  if (status.state === 'DRAWN') return 'Names are drawn. Tell everyone to open their gift. Nobody has looked yet, so you can still remove a dropout.'
  return 'Gifts are being opened. The group is locked, so nobody can be removed now.'
}

export function wishlistProgress(members: readonly { hasWishlist: boolean }[]): { ready: number; total: number } {
  return { ready: members.filter((m) => m.hasWishlist).length, total: members.length }
}

/* ---------- the draw ---------- */

export type DrawStep =
  | { kind: 'idle' }
  | { kind: 'confirm' }
  | { kind: 'working' }
  | { kind: 'impossible'; blockedMemberIds: string[] }
  | { kind: 'error'; status: number; code: string }

export type DrawEvent =
  | { type: 'ask' }
  | { type: 'cancel' }
  | { type: 'go' }
  | { type: 'done' }
  | { type: 'failed'; status: number; code: string; blockedMemberIds?: string[] }
  | { type: 'dismiss' }

export function drawReducer(step: DrawStep, event: DrawEvent): DrawStep {
  switch (event.type) {
    case 'ask':
      return step.kind === 'idle' || step.kind === 'impossible' || step.kind === 'error' ? { kind: 'confirm' } : step
    case 'cancel':
      return step.kind === 'confirm' ? { kind: 'idle' } : step
    case 'go':
      return step.kind === 'confirm' ? { kind: 'working' } : step
    case 'done':
      return step.kind === 'working' ? { kind: 'idle' } : step
    case 'failed':
      if (step.kind !== 'working') return step
      if (event.code === 'DRAW_IMPOSSIBLE') return { kind: 'impossible', blockedMemberIds: [...(event.blockedMemberIds ?? [])] }
      return { kind: 'error', status: event.status, code: event.code }
    case 'dismiss':
      return step.kind === 'impossible' || step.kind === 'error' ? { kind: 'idle' } : step
  }
}

/** The names of the people the draw cannot place, for the "relax a block" hint. Ids that are not in the group are ignored. */
export function blockedNames(status: Pick<GroupStatus, 'members'>, ids: readonly string[]): string[] {
  const labels = labelsFor(status.members)
  const known = new Set(status.members.map((m) => m.memberId))
  return ids.filter((id) => known.has(id)).map((id) => nameOf(labels, id))
}

/* ---------- removing a dropout ---------- */

export type RemoveStep =
  | { kind: 'idle' }
  | { kind: 'confirm'; memberId: string }
  | { kind: 'working'; memberId: string }
  | { kind: 'done'; name: string; counts?: RepairCounts }
  | { kind: 'error'; memberId: string; status: number; code: string }

export type RemoveEvent =
  | { type: 'ask'; memberId: string }
  | { type: 'cancel' }
  | { type: 'go' }
  | { type: 'done'; name: string; counts?: RepairCounts }
  | { type: 'failed'; status: number; code: string }
  | { type: 'dismiss' }

export function removeReducer(step: RemoveStep, event: RemoveEvent): RemoveStep {
  switch (event.type) {
    case 'ask':
      return step.kind === 'working' ? step : { kind: 'confirm', memberId: event.memberId }
    case 'cancel':
      return step.kind === 'confirm' ? { kind: 'idle' } : step
    case 'go':
      return step.kind === 'confirm' ? { kind: 'working', memberId: step.memberId } : step
    case 'done':
      if (step.kind !== 'working') return step
      return event.counts ? { kind: 'done', name: event.name, counts: event.counts } : { kind: 'done', name: event.name }
    case 'failed':
      return step.kind === 'working' ? { kind: 'error', memberId: step.memberId, status: event.status, code: event.code } : step
    case 'dismiss':
      return step.kind === 'done' || step.kind === 'error' ? { kind: 'idle' } : step
  }
}

/** The repair, in counts only: "1 person got a new match, 3 kept theirs". Never says who. */
export function describeRepair(counts: RepairCounts): string {
  const changed = counts.changed === 0 ? 'Nobody needed a new match' : `${counts.changed} ${counts.changed === 1 ? 'person' : 'people'} got a new match`
  const kept = counts.preserved === 1 ? '1 kept theirs' : `${counts.preserved} kept theirs`
  return `${changed}, ${kept}.`
}

/* ---------- checking answers ---------- */

const isCount = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0

export function readDraw(json: unknown): DrawResponse | null {
  if (typeof json !== 'object' || json === null) return null
  const { state, version } = json as Record<string, unknown>
  if (state !== 'DRAWN' || !isCount(version)) return null
  return { state, version }
}

/** Keeps only `removed`, `version` and the two counts. Anything else the server sent is dropped. */
export function readRemove(json: unknown): RemoveMemberResponse | null {
  if (typeof json !== 'object' || json === null) return null
  const { removed, version, repair } = json as Record<string, unknown>
  if (removed !== true || !isCount(version)) return null
  if (repair === undefined) return { removed, version }
  if (typeof repair !== 'object' || repair === null) return null
  const { changed, preserved } = repair as Record<string, unknown>
  if (!isCount(changed) || !isCount(preserved)) return null
  return { removed, version, repair: { changed, preserved } }
}

/** The blocked ids from a failed draw: only strings, at most as many as a group can hold. */
export function readBlockedIds(json: unknown): string[] {
  if (typeof json !== 'object' || json === null) return []
  const ids = (json as Record<string, unknown>)['blockedMemberIds']
  if (!Array.isArray(ids)) return []
  return ids.filter((id): id is string => typeof id === 'string').slice(0, 20)
}

import type { IntegrityChecks, IntegrityResponse } from '@holly-hush/shared'

/** What a member sees when checking the draw. Flags and counts only: no pair, no id, no name. */

export function integrityPath(groupId: string): string {
  return `/groups/${encodeURIComponent(groupId)}/integrity`
}

const CHECK_KEYS = ['everyoneGivesOnce', 'everyoneReceivesOnce', 'noSelfPair', 'noBlockedPair'] as const

/**
 * Checks the answer has the shape we expect and keeps only the public fields. Anything else is null, which the
 * screen shows as a generic failure.
 */
export function readIntegrity(json: unknown): IntegrityResponse | null {
  if (typeof json !== 'object' || json === null) return null
  const { state, ok, checks, memberCount, assignmentCount } = json as Record<string, unknown>
  if (state !== 'DRAWN' && state !== 'LOCKED') return null
  if (typeof ok !== 'boolean') return null
  if (typeof checks !== 'object' || checks === null) return null
  const raw = checks as Record<string, unknown>
  if (!CHECK_KEYS.every((key) => typeof raw[key] === 'boolean')) return null
  if (!Number.isInteger(memberCount) || !Number.isInteger(assignmentCount)) return null
  const kept = {} as IntegrityChecks
  for (const key of CHECK_KEYS) kept[key] = raw[key] as boolean
  return { state, ok, checks: kept, memberCount: memberCount as number, assignmentCount: assignmentCount as number }
}

export interface CheckRow {
  label: string
  ok: boolean
}

const LABELS: Record<keyof IntegrityChecks, string> = {
  everyoneGivesOnce: 'Everyone gives once',
  everyoneReceivesOnce: 'Everyone receives once',
  noSelfPair: 'Nobody drew themselves',
  noBlockedPair: 'No blocked pair matched',
}

export function integrityRows(checks: IntegrityChecks): CheckRow[] {
  return CHECK_KEYS.map((key) => ({ label: LABELS[key], ok: checks[key] }))
}

/** All four flags and the overall flag must agree before the screen says everything passed. */
export function allPassed(answer: IntegrityResponse): boolean {
  return answer.ok && CHECK_KEYS.every((key) => answer.checks[key])
}

export function countLine(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`
}

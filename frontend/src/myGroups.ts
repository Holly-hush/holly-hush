import { LIMITS, type GroupListItem, type ListGroupsResponse } from '@holly-hush/shared'

/** "My groups": every group the person hosts or was invited to. Names, roles and counts only. */
export const groupsPath = '/groups'

const STATES = ['OPEN', 'DRAWN', 'LOCKED'] as const
const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.length > 0 && v.length <= max

/** Checks the list has the shape we expect and keeps only the public fields. Null for anything else. */
export function readListGroups(json: unknown): ListGroupsResponse | null {
  if (typeof json !== 'object' || json === null) return null
  const { groups } = json as Record<string, unknown>
  if (!Array.isArray(groups) || groups.length > LIMITS.myGroupsMax) return null
  const clean: GroupListItem[] = []
  for (const item of groups as unknown[]) {
    if (typeof item !== 'object' || item === null) return null
    const g = item as Record<string, unknown>
    const state = STATES.find((s) => s === g['state'])
    if (
      !text(g['groupId'], 64) ||
      !text(g['name'], LIMITS.groupNameLength.max) ||
      (g['role'] !== 'HOST' && g['role'] !== 'MEMBER') ||
      !state ||
      !text(g['exchangeDate'], 10) ||
      typeof g['memberCount'] !== 'number' ||
      !Number.isInteger(g['memberCount']) ||
      g['memberCount'] < 1 ||
      g['memberCount'] > LIMITS.members.max ||
      typeof g['hostName'] !== 'string' ||
      g['hostName'].length > LIMITS.displayNameLength.max ||
      typeof g['active'] !== 'boolean'
    ) {
      return null
    }
    clean.push({ groupId: g['groupId'], name: g['name'], role: g['role'], state, exchangeDate: g['exchangeDate'], memberCount: g['memberCount'], hostName: g['hostName'], active: g['active'] })
  }
  return { groups: clean }
}

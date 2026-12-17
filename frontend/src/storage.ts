/**
 * The app remembers a few things on this device: the ids of the groups you are in, because there is no
 * "list my groups" route (docs/contract.md, section 3). A group id is an opaque random string. The first one is
 * the group shown now; starting or joining another puts it first and keeps the old ones, so none is lost.
 * Nothing about people, wishlists or matches is ever stored here.
 */
const GROUPS_KEY = 'hh.groups'
/** The one-group key an earlier version used. It is still read, then dropped, so nobody loses their group. */
const LEGACY_KEY = 'hh.groupId'
export const MAX_REMEMBERED_GROUPS = 5

function read(): string[] {
  try {
    const raw = localStorage.getItem(GROUPS_KEY)
    if (raw !== null) {
      const parsed: unknown = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string' && id !== '') : []
    }
    const legacy = localStorage.getItem(LEGACY_KEY)
    return legacy ? [legacy] : []
  } catch {
    return []
  }
}

function write(ids: string[]): void {
  try {
    localStorage.setItem(GROUPS_KEY, JSON.stringify(ids.slice(0, MAX_REMEMBERED_GROUPS)))
    localStorage.removeItem(LEGACY_KEY)
  } catch {
    // storage unavailable: the person will need the invite again on this device
  }
}

/** Every remembered group id, the one shown now first. */
export function rememberedGroupIds(): string[] {
  return read()
}

/** The group to show now, or null. */
export function rememberedGroupId(): string | null {
  return read()[0] ?? null
}

/** Make this group the one shown now. Earlier groups stay in the list, up to five. */
export function rememberGroupId(groupId: string): void {
  write([groupId, ...read().filter((id) => id !== groupId)])
}

/** Forget one group on this device (the one shown now when no id is given). The next one, if any, is shown. */
export function forgetGroupId(groupId?: string): void {
  const ids = read()
  write(groupId === undefined ? ids.slice(1) : ids.filter((id) => id !== groupId))
}

/** Forget every group on this device. Signing out does this, so the next person to sign in does not inherit them. */
export function forgetAllGroups(): void {
  try {
    localStorage.removeItem(GROUPS_KEY)
    localStorage.removeItem(LEGACY_KEY)
  } catch {
    // nothing to do
  }
}

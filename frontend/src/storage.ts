/**
 * The app remembers one thing on this device: the id of the group you are in, because there is no
 * "list my groups" route (docs/contract.md, section 3). A group id is an opaque random string.
 * Nothing about people, wishlists or matches is ever stored here.
 */
const GROUP_KEY = 'hh.groupId'

export function rememberedGroupId(): string | null {
  try {
    return localStorage.getItem(GROUP_KEY)
  } catch {
    return null
  }
}

export function rememberGroupId(groupId: string): void {
  try {
    localStorage.setItem(GROUP_KEY, groupId)
  } catch {
    // storage unavailable: the person will need the invite again on this device
  }
}

export function forgetGroupId(): void {
  try {
    localStorage.removeItem(GROUP_KEY)
  } catch {
    // nothing to do
  }
}

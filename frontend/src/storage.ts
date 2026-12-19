/**
 * The app remembers the last opened group ID and the theme preference on this device.
 * Nothing about people, wishlists or matches is stored here.
 */
const GROUP_KEY = 'hh.groupId'
// Keep this key in sync with the first-paint script in index.html.
const THEME_KEY = 'hh.theme'

export function rememberedTheme(): string | null {
  try {
    return localStorage.getItem(THEME_KEY)
  } catch {
    return null
  }
}

export function rememberTheme(preference: 'light' | 'dark' | 'device'): void {
  try {
    localStorage.setItem(THEME_KEY, preference)
  } catch {
    // The choice still applies for this visit.
  }
}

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

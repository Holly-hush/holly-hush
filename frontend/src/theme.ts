export type Theme = 'dark' | 'light'
export type ThemePreference = Theme | 'device'

export function themePreference(saved: string | null): ThemePreference {
  return saved === 'light' || saved === 'device' ? saved : 'dark'
}

export function themePreview(search: string, development: boolean): Theme | undefined {
  if (!development) return
  const value = new URLSearchParams(search).get('theme')
  if (value === 'dark' || value === 'light') return value
}

export function resolveTheme(preference: ThemePreference, deviceIsLight: boolean, preview?: Theme): Theme {
  return preview ?? (preference === 'device' ? (deviceIsLight ? 'light' : 'dark') : preference)
}

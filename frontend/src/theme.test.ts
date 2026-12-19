import { describe, expect, it } from 'vitest'
import { resolveTheme, themePreference, themePreview } from './theme.ts'

describe('theme preference', () => {
  it.each([
    [null, 'dark'],
    ['', 'dark'],
    ['sepia', 'dark'],
    ['dark', 'dark'],
    ['light', 'light'],
    ['device', 'device'],
  ])('reads saved %s as %s', (saved, expected) => {
    expect(themePreference(saved)).toBe(expected)
  })

  it('follows the device only when chosen', () => {
    expect(resolveTheme('device', true)).toBe('light')
    expect(resolveTheme('device', false)).toBe('dark')
    expect(resolveTheme('dark', true)).toBe('dark')
    expect(resolveTheme('light', false)).toBe('light')
  })

  it('overrides a saved choice only for a supported development preview', () => {
    expect(resolveTheme('dark', false, themePreview('?demo=open&theme=light', true))).toBe('light')
    expect(resolveTheme('light', true, themePreview('?theme=dark', true))).toBe('dark')
    expect(resolveTheme('dark', false, themePreview('?theme=light', false))).toBe('dark')
    expect(resolveTheme('light', false, themePreview('?theme=sepia', true))).toBe('light')
  })
})

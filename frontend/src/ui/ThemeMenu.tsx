import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { rememberedTheme, rememberTheme } from '../storage.ts'
import { resolveTheme, themePreference, themePreview, type Theme, type ThemePreference } from '../theme.ts'
import './theme-menu.css'

const choices = [
  ['light', 'Light'],
  ['dark', 'Dark'],
  ['device', 'System'],
] as const

const ThemeContext = createContext<{
  theme: Theme
  selected: ThemePreference
  select: (choice: ThemePreference) => void
}>({ theme: 'dark', selected: 'dark', select: () => {} })

export function useTheme(): Theme {
  return useContext(ThemeContext).theme
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreference] = useState(() => themePreference(rememberedTheme()))
  const [preview, setPreview] = useState(() => themePreview(location.search, import.meta.env.DEV))
  const [device] = useState(() => matchMedia('(prefers-color-scheme: light)'))
  const [deviceIsLight, setDeviceIsLight] = useState(device.matches)
  const theme = resolveTheme(preference, deviceIsLight, preview)

  useEffect(() => {
    const update = () => setDeviceIsLight(device.matches)
    device.addEventListener('change', update)
    update()
    return () => device.removeEventListener('change', update)
  }, [device])

  useEffect(() => {
    if (theme === 'light') document.documentElement.dataset.theme = theme
    else document.documentElement.removeAttribute('data-theme')
  }, [theme])

  function select(choice: ThemePreference) {
    if (preview) {
      const url = new URL(location.href)
      url.searchParams.delete('theme')
      history.replaceState(history.state, '', url)
      setPreview(undefined)
    }
    rememberTheme(choice)
    setPreference(choice)
  }

  return <ThemeContext.Provider value={{ theme, selected: preview ?? preference, select }}>{children}</ThemeContext.Provider>
}

/** Light theme: a sun. Drawn with strokes so it stays crisp at any size. */
function SunIcon() {
  return (
    <svg className="theme-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="4.6" fill="currentColor" />
      <g fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
        <path d="M12 2.6v2.4M12 19v2.4M2.6 12H5M19 12h2.4M5.4 5.4l1.7 1.7M16.9 16.9l1.7 1.7M5.4 18.6l1.7-1.7M16.9 7.1l1.7-1.7" />
      </g>
    </svg>
  )
}

/** Dark theme: a crescent moon with a small star. */
function MoonIcon() {
  return (
    <svg className="theme-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path fill="currentColor" d="M20.2 14.6A8.4 8.4 0 0 1 9.4 3.8a8.4 8.4 0 1 0 10.8 10.8Z" />
    </svg>
  )
}

/** Match the device: a small screen on a stand. */
function DeviceIcon() {
  return (
    <svg className="theme-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="12.5" rx="2" />
        <path d="M12 16.5V20M8 20h8" />
      </g>
    </svg>
  )
}

const choiceIcon = { light: <SunIcon />, dark: <MoonIcon />, device: <DeviceIcon /> } as const

export function ThemeMenu({ corner = false }: { corner?: boolean }) {
  const { selected, select } = useContext(ThemeContext)

  return (
    <div className={corner ? 'theme-menu theme-menu-corner' : 'theme-menu'} role="group" aria-label="Color theme">
      {choices.map(([choice, label]) => (
        <button key={choice} type="button" aria-pressed={selected === choice} aria-label={label} title={label} onClick={() => select(choice)}>
          {choiceIcon[choice]}
        </button>
      ))}
    </div>
  )
}

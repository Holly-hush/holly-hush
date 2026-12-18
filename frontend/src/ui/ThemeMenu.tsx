import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { rememberedTheme, rememberTheme } from '../storage.ts'
import { resolveTheme, themePreference, themePreview, type Theme, type ThemePreference } from '../theme.ts'
import './theme-menu.css'

const choices = [
  ['light', 'Light'],
  ['dark', 'Dark'],
  ['device', 'Match my device'],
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

export function ThemeMenu({ corner = false }: { corner?: boolean }) {
  const { theme, selected, select } = useContext(ThemeContext)

  function close(menu: HTMLDetailsElement) {
    menu.open = false
    menu.querySelector('summary')?.focus()
  }

  return (
    <details
      className={corner ? 'theme-menu theme-menu-corner' : 'theme-menu'}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && event.currentTarget.open) {
          event.stopPropagation()
          close(event.currentTarget)
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false
      }}
    >
      <summary aria-label="Color theme" title="Color theme">
        <span aria-hidden="true">{theme === 'light' ? '☀' : '☾'}</span>
      </summary>
      <div className="theme-choices" role="group" aria-label="Color theme">
        {choices.map(([choice, label]) => (
          <button
            key={choice}
            type="button"
            aria-pressed={selected === choice}
            onClick={(event) => {
              select(choice)
              const menu = event.currentTarget.closest('details')
              if (menu) close(menu)
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </details>
  )
}

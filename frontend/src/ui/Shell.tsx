import type { MouseEvent, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { navigate, type Route } from '../router.ts'
import { Logo } from './Logo.tsx'
import { Sparkles } from './Sky.tsx'

interface NavItem {
  label: string
  icon: string
  path: string
  names: Route['name'][]
}

const NAV: NavItem[] = [
  { label: 'Home', icon: '/art/nav/home.png', path: '', names: ['home'] },
  { label: 'My groups', icon: '/art/nav/groups.png', path: '/groups', names: ['groups', 'group'] },
  { label: 'Start a group', icon: '/art/nav/start.png', path: '/create', names: ['create'] },
  { label: 'Join a group', icon: '/art/nav/join.png', path: '/join', names: ['join'] },
]

/** Two strings of lights drooping from the sides to the snowflake. They twinkle in turn. */
function Lights() {
  const hues = ['#ffd36b', '#ff8a9a', '#a8e8ff', '#ffe9a8']
  const side = (dir: 1 | -1) =>
    Array.from({ length: 5 }, (_, i) => {
      const t = (i + 0.6) / 5.4 // 0 at the snowflake, 1 at the side
      const x = 120 + dir * (t * 92)
      const y = 14 + Math.sin(t * Math.PI * 0.5) * 66 + Math.sin(t * Math.PI) * 10
      return { x, y, hue: hues[(i + (dir === 1 ? 0 : 2)) % 4]!, delay: -((i * 2 + (dir === 1 ? 0 : 1)) % 7) * 0.33 }
    })
  const bulbs = [...side(-1), ...side(1)]
  return (
    <svg className="side-lights" viewBox="0 0 240 100" aria-hidden="true" focusable="false">
      <path d="M120 12 Q60 30 28 84" fill="none" stroke="#e8c36a" strokeOpacity=".75" strokeWidth="1.2" />
      <path d="M120 12 Q180 30 212 84" fill="none" stroke="#e8c36a" strokeOpacity=".75" strokeWidth="1.2" />
      {bulbs.map((b, i) => (
        <circle key={i} className="bulb" cx={b.x} cy={b.y} r="3" fill={b.hue} style={{ animationDelay: `${b.delay}s`, color: b.hue }} />
      ))}
    </svg>
  )
}
export function Sidebar({ route, showReveal = false }: { route: Route; showReveal?: boolean }) {
  return (
    <nav className="sidebar" aria-label="Main">
      <span className="flake" aria-hidden="true"><img src="/art/nav/flake.png" alt="" /></span>
      <Lights />
      <ul>
        {NAV.map((item) => {
          const active = item.names.includes(route.name)
          return (
            <li key={item.label}>
              <button type="button" className={active ? 'nav on' : 'nav'} aria-current={active ? 'page' : undefined} onClick={() => navigate(item.path)}>
                <span className="nav-icon" aria-hidden="true"><img src={item.icon} alt="" /></span>
                <span className="nav-label">{item.label}</span>
                {active && <span className="nav-spark" aria-hidden="true">✦</span>}
              </button>
              {item.label === 'My groups' && showReveal && (
                <button type="button" className={route.name === 'reveal' ? 'nav sub on' : 'nav sub'} onClick={() => navigate('/reveal')}>
                  <span className="nav-icon" aria-hidden="true">🎅</span>
                  <span className="nav-label">Reveal my match</span>
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

/** The picture on the right of a page. It cross-fades when the page changes and drifts slowly while you read. */
export function Art({ src, position = 'center' }: { src: string; position?: string }) {
  return (
    <div className="art" aria-hidden="true">
      <img key={src} src={src} alt="" style={{ objectPosition: position }} />
      <Sparkles />
    </div>
  )
}

/** The account menu: a face, and the pages plus Sign out. */
export function AccountMenu({ onSignOut }: { onSignOut: () => void }) {
  const go = (path: string) => (e: MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.closest('details')?.removeAttribute('open')
    navigate(path)
  }
  return (
      <details className="account">
        <summary>
          <span className="account-face" aria-hidden="true">🦊</span>
          <span>My account</span>
          <span className="account-caret" aria-hidden="true">⌄</span>
        </summary>
        <div className="account-menu">
          <button type="button" onClick={go('')}>🏡 Home</button>
          <button type="button" onClick={go('/groups')}>🎄 My groups</button>
          <button type="button" onClick={go('/create')}>🎁 Start a group</button>
          <button type="button" onClick={go('/join')}>💌 Join a group</button>
          <button type="button" className="out" onClick={onSignOut}>Sign out</button>
        </div>
      </details>
  )
}

/** The blue header on every signed-in page: the logo, and the account menu. */
export function TopBar({ onSignOut }: { onSignOut: () => void }) {
  return (
    <header className="topbar">
      <Logo onClick={() => navigate('')} />
      <AccountMenu onSignOut={onSignOut} />
    </header>
  )
}

/** Header, fixed sidebar, art and a scrolling page. The sidebar and header never scroll. */
export function Shell({
  route,
  art,
  artPosition,
  showReveal,
  onSignOut,
  children,
}: {
  route: Route
  art: string
  artPosition?: string
  showReveal?: boolean
  onSignOut: () => void
  children: ReactNode
}) {
  return (
    <div className="shell-app">
      <TopBar onSignOut={onSignOut} />
      <Sidebar route={route} showReveal={showReveal} />
      <div className="stage">
        <Art src={art} position={artPosition} />
        <main key={route.name} className="page">
          {children}
        </main>
      </div>
    </div>
  )
}

/** Small dialog over the page. Esc and a click outside both close it. */
export function Modal({ title, icon, onClose, children }: { title: string; icon?: string; onClose: () => void; children: ReactNode }) {
  // Drawn at the top of the document, because the page it is opened from is animated and would otherwise
  // trap it (a fixed box inside a transformed one is fixed to that one, not to the window).
  return createPortal(
    <div
      className="modal-back"
      role="presentation"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        {icon && <span className="modal-icon" aria-hidden="true">{icon}</span>}
        <h2>{title}</h2>
        {children}
      </div>
    </div>,
    document.body,
  )
}

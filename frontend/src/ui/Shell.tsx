import type { ReactNode } from 'react'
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
  { label: 'Home', icon: '🏡', path: '', names: ['home'] },
  { label: 'My groups', icon: '🎄', path: '/groups', names: ['groups', 'group'] },
  { label: 'Start a group', icon: '🎁', path: '/create', names: ['create'] },
  { label: 'Join a group', icon: '💌', path: '/join', names: ['join'] },
]

/** A string of lights over the top of the sidebar. Twinkles in turn. */
function Lights() {
  const bulbs = Array.from({ length: 11 }, (_, i) => {
    const t = i / 10
    return { x: 14 + t * 192, y: 34 - Math.sin(t * Math.PI) * 24, hue: ['#ffd36b', '#ff7a8a', '#9fe6ff', '#b6f0a5'][i % 4]!, delay: -(i % 5) * 0.45 }
  })
  return (
    <svg className="side-lights" viewBox="0 0 220 44" aria-hidden="true" focusable="false">
      <path d="M14 34 Q110 -14 206 34" fill="none" stroke="#e8c36a" strokeOpacity=".7" strokeWidth="1.2" />
      {bulbs.map((b, i) => (
        <circle key={i} className="bulb" cx={b.x} cy={b.y + 3} r="2.6" fill={b.hue} style={{ animationDelay: `${b.delay}s` }} />
      ))}
    </svg>
  )
}

export function Sidebar({ route, showReveal = false }: { route: Route; showReveal?: boolean }) {
  return (
    <nav className="sidebar" aria-label="Main">
      <span className="flake" aria-hidden="true">❄</span>
      <Lights />
      <ul>
        {NAV.map((item) => {
          const active = item.names.includes(route.name)
          return (
            <li key={item.label}>
              <button type="button" className={active ? 'nav on' : 'nav'} aria-current={active ? 'page' : undefined} onClick={() => navigate(item.path)}>
                <span className="nav-icon" aria-hidden="true">{item.icon}</span>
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
      <header className="topbar">
        <Logo onClick={() => navigate('')} />
        <button type="button" className="signout" onClick={onSignOut}>
          Sign out
        </button>
      </header>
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

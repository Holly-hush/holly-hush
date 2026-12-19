import type { MouseEvent, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { navigate, type Route } from '../router.ts'
import { SceneGlints, SCENES } from './Glints.tsx'
import { ProfileMenu } from './ProfileMenu.tsx'
import { Snowfall, Sparkles } from './Sky.tsx'
import { SceneFx, RightSnow } from './SceneFx.tsx'
import { ThemeMenu, useTheme } from './ThemeMenu.tsx'

interface NavItem {
  label: string
  icon: string
  lightIcon?: string
  path: string
  names: Route['name'][]
  /** Width of the icon slot, so each label starts where the design puts it. */
  iw: number
}

const NAV: NavItem[] = [
  { label: 'Home', icon: '/art/nav/home.png', path: '', names: ['home'], iw: 103 },
  { label: 'My groups', icon: '/art/nav/globe.png', lightIcon: '/art/light/nav/bauble.png', path: '/groups', names: ['groups', 'group', 'exclusions', 'dashboard', 'integrity', 'reveal', 'pairs', 'gifts'], iw: 102 },
  { label: 'Start a group', icon: '/art/nav/start.png', path: '/create', names: ['create'], iw: 85 },
  { label: 'Join a group', icon: '/art/nav/join.png', path: '/join', names: ['join'], iw: 93 },
  { label: 'Playground', icon: '/art/nav/play.png', path: '/playground', names: ['playground'], iw: 90 },
]

export interface SubItem {
  label: string
  icon: string
  path: string
  name: Route['name']
  /** Set while the step is not open yet: when it unlocks. */
  wait?: string
}

const LIGHT_STEP_ICONS: Partial<Record<Route['name'], string>> = {
  reveal: '/art/light/nav/reveal-gift.png',
  integrity: '/art/light/nav/check-shield.png',
  pairs: '/art/light/nav/reveal-calendar.png',
}

type GroupState = 'OPEN' | 'DRAWN' | 'LOCKED'

/**
 * The steps of a group, in the order they are needed. A step that is not open yet is still listed, with when it unlocks, so people can see
 * what comes next. The group page itself is the host's board too, so it has no entry of its own.
 */
export function subSteps(groupState: GroupState | null, isHost: boolean): SubItem[] {
  if (groupState === null) return []
  const drawn = groupState !== 'OPEN'
  return [
    // Before the draw, and only for the host.
    ...(isHost && groupState === 'OPEN' ? [{ label: 'Pairs to avoid', icon: '/art/nav/avoid.svg', path: '/exclusions', name: 'exclusions' as const }] : []),
    // After the draw, everyone can reveal and check.
    { label: 'Reveal my match', icon: '/art/nav/gift.png', path: '/reveal', name: 'reveal' as const, ...(drawn ? {} : { wait: 'After the draw' }) },
    { label: 'Check the draw', icon: '/art/nav/book.png', path: '/integrity', name: 'integrity' as const, ...(drawn ? {} : { wait: 'After the draw' }) },
    // The board is readable once everyone has ticked (or the wait is over); the page explains it until then.
    { label: 'Reveal day', icon: '/art/nav/fox.png', path: '/pairs', name: 'pairs' as const, ...(groupState === 'LOCKED' ? {} : { wait: 'After the first reveal' }) },
  ]
}

/** The steps that are open now. */
export function subItems(groupState: GroupState | null, isHost: boolean): SubItem[] {
  return subSteps(groupState, isHost).filter((s) => s.wait === undefined)
}

/** A string of warm lights along the top of the arch, sagging between bulbs. They twinkle in turn. */
function Lights() {
  const r = 103
  const angles = [168, 152, 136, 120, 104, 76, 60, 44, 28, 12]
  const pts = angles.map((deg) => {
    const t = (deg * Math.PI) / 180
    return { x: 114 + r * Math.cos(t), y: 114 - r * Math.sin(t) }
  })
  const left = pts.slice(0, 5)
  const right = pts.slice(5)
  const string = (run: { x: number; y: number }[], end: { x: number; y: number }) => {
    const all = [...run, end]
    return all
      .slice(1)
      .map((p, i) => {
        const q = all[i]!
        return `M${q.x.toFixed(1)} ${q.y.toFixed(1)} Q${((q.x + p.x) / 2).toFixed(1)} ${((q.y + p.y) / 2 + 7).toFixed(1)} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`
      })
      .join(' ')
  }
  const top = { x: 114, y: 14 }
  return (
    <svg className="sb-lights" viewBox="0 0 228 120" aria-hidden="true" focusable="false">
      <path d={`${string(left, top)} ${string([...right].reverse(), top)}`} fill="none" stroke="#c99a52" strokeOpacity=".8" strokeWidth="1" />
      {pts.map((p, i) => (
        <g key={i} className="sb-bulb" style={{ animationDelay: `${-((i * 7) % 10) * 0.31}s` }}>
          <circle cx={p.x} cy={p.y + 2.5} r="7" fill="#ffc163" opacity=".4" />
          <circle cx={p.x} cy={p.y + 2.5} r="3.2" fill="#fff4d6" />
        </g>
      ))}
    </svg>
  )
}

/** The side panel from the design: the arch of pages with lights and a snowflake on top. */
export function Sidebar({ route, subs = [], guest = false }: { route: Route; subs?: SubItem[]; guest?: boolean }) {
  const theme = useTheme()
  return (
    <aside className="sb">
      <nav className="sb-arch" aria-label="Main">
        <img className="sb-flake" src="/art/nav/flake.png" alt="" />
        <img className="sb-sprig" src="/art/light/nav/sprig.png" alt="" hidden />
        <Lights />
        <ul>
          {(guest ? NAV.filter((item) => item.names.includes('playground')) : NAV).map((item) => {
            const active = item.names.includes(route.name)
            return (
              <li key={item.label}>
                <button type="button" className={active ? 'sb-item on' : 'sb-item'} aria-current={active ? 'page' : undefined} onClick={() => navigate(item.path)}>
                  <span className="sb-icon" aria-hidden="true" style={{ width: `calc(var(--u) * ${item.iw})` }}>
                    <img src={(theme === 'light' ? item.lightIcon : undefined) ?? item.icon} alt="" />
                  </span>
                  <span className="sb-label">{item.label}</span>
                  {active && <span className="sb-spark" aria-hidden="true">✦</span>}
                </button>
                {item.label === 'My groups' && active && subs.length > 0 && (
                  <div className="sb-sub">
                    {subs.map((sub) => {
                      const on = route.name === sub.name
                      return (
                        <button
                          key={sub.path}
                          type="button"
                          className={on ? 'sb-item small on' : sub.wait ? 'sb-item small wait' : 'sb-item small'}
                          aria-current={on ? 'page' : undefined}
                          disabled={sub.wait !== undefined}
                          title={sub.wait}
                          onClick={() => navigate(sub.path)}
                        >
                          <span className="sb-icon" aria-hidden="true">
                            <img src={(theme === 'light' ? LIGHT_STEP_ICONS[sub.name] : undefined) ?? sub.icon} alt="" />
                          </span>
                          <span className="sb-label">
                            {sub.label}
                            {sub.wait && <small className="sb-wait">{sub.wait}</small>}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </nav>
    </aside>
  )
}
/** Steam from the train: puffs rise from the chimney and drift, and a little steam trails by the wheels. Positions are shares of the picture. */
function Smoke() {
  return (
    <div className="smoke-fx" aria-hidden="true">
      {[0, 1.6, 3.2, 4.8].map((d) => (
        <span key={d} className="puff" style={{ animationDelay: `${d}s` }} />
      ))}
      {[0, 2.4].map((d) => (
        <span key={d} className="steam" style={{ animationDelay: `${d}s` }} />
      ))}
    </div>
  )
}

/** The picture on the right of a page. It cross-fades when the page changes and drifts slowly while you read. */
/** The rocking horse picture: the room without the horse, and the horse alone, which rocks on its own curve. Shares are of the picture. */
const HORSE = { bg: '/art/play-scene-bg.webp', fg: '/art/play-horse.webp', aspect: 1174 / 1736, left: 18.4, top: 30.7, width: 76.6, height: 45.9, pivotX: 51.6, pivotY: 97.9 }

export function Art({ src, position = 'center', ratio, fx, rock = false }: { src: string; position?: string; ratio?: number; fx?: 'smoke'; rock?: boolean }) {
  // With a ratio, the box takes the picture's own shape (width over height), so a tall picture is not zoomed in.
  const style = ratio ? { width: `min(68vw, max(36vw, calc((100vh - var(--header-h)) * ${ratio} * 1.16)))` } : undefined
  const fxTheme = useTheme()
  if (src.startsWith('/art/light/bg-') || src.startsWith('/art/dark/bg-')) {
    return (
      <div className="art art-full" aria-hidden="true">
        <img src={src} alt="" />
        {SCENES[src] && (
          <div className="art-fullframe" style={{ ['--ar' as string]: SCENES[src].w / SCENES[src].h }}>
            <SceneGlints src={src} />
          </div>
        )}
        <SceneFx src={src} night={fxTheme !== 'light'} smoke={fx === 'smoke'} />
        {fxTheme === 'light' && <RightSnow src={src} />}
        {fx === 'smoke' && fxTheme === 'light' && (
          <div className="train-smoke">
            {[0, 1.3, 2.6, 3.9, 5.2].map((d) => (
              <span key={d} className="puff" style={{ animationDelay: `${-d}s` }} />
            ))}
          </div>
        )}
      </div>
    )
  }
  const scene = SCENES[src]
  if (scene) {
    const aspect = scene.w / scene.h
    const light = src.startsWith('/art/light/')
    const sceneWidth = light ? `var(--light-scene-width, min(58vw, calc((100vh - var(--header-h)) * ${aspect})))` : undefined
    return (
      <div className={light ? 'art art-light' : 'art'} aria-hidden="true" style={sceneWidth ? { width: sceneWidth } : style}>
        <div className="art-frame" style={{ aspectRatio: String(aspect), width: light ? 'var(--light-frame-width, 100%)' : `max(100%, calc((100vh - var(--header-h)) * ${aspect}))` }}>
          <img className="art-bg" src={src} alt="" />
          <SceneGlints src={src} />
        </div>
      </div>
    )
  }
  if (rock) {
    return (
      <div className="art" aria-hidden="true" style={style}>
        <div className="art-frame" style={{ aspectRatio: String(HORSE.aspect) }}>
          <img className="art-bg" src={HORSE.bg} alt="" />
          <img
            className="art-horse"
            src={HORSE.fg}
            alt=""
            style={{ left: `${HORSE.left}%`, top: `${HORSE.top}%`, width: `${HORSE.width}%`, height: `${HORSE.height}%`, transformOrigin: `${HORSE.pivotX}% ${HORSE.pivotY}%` }}
          />
        </div>
      </div>
    )
  }
  return (
    <div className="art" aria-hidden="true" style={style}>
      <img key={src} src={src} alt="" style={{ objectPosition: position }} />
      {fx === 'smoke' && <Smoke />}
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

type ProfileRoles = () => Promise<{ groupId: string; role: 'HOST' | 'MEMBER' }[]>

/** The header on every signed-in page: the logo, the theme switch, the profile button (Sign out lives in its menu), and a gold line underneath. */
export function TopBar({ onSignOut, guest = false, loadRoles, openGroupId }: { onSignOut: () => void; guest?: boolean; loadRoles?: ProfileRoles; openGroupId?: string | null }) {
  const theme = useTheme()
  return (
    <header className="hh-top">
      <button type="button" className="hh-logo" onClick={() => navigate('')} aria-label="Holly Hush, home">
        <img src={theme === 'light' ? '/art/light/logo.png' : '/art/logo.png'} alt="" />
      </button>
      <div className="hh-top-actions">
        <ThemeMenu />
        {guest ? (
          <button type="button" className="hh-signout" onClick={() => navigate('/signin')}>
            Sign in
          </button>
        ) : (
          <ProfileMenu onSignOut={onSignOut} loadRoles={loadRoles} openGroupId={openGroupId} />
        )}
      </div>
    </header>
  )
}

/** The side panel, the page's scene on the right, and a scrolling page. The side panel never scrolls. */
export function Shell({
  route,
  art,
  artPosition,
  artRatio,
  artFx,
  artRock = false,
  groupState = null,
  isHost = false,
  guest = false,
  loadRoles,
  openGroupId,
  onSignOut,
  children,
}: {
  route: Route
  art: string
  artPosition?: string
  artRatio?: number
  artFx?: 'smoke'
  artRock?: boolean
  groupState?: 'OPEN' | 'DRAWN' | 'LOCKED' | null
  isHost?: boolean
  /** A visitor who is not signed in: only the Playground is offered, and the button says Sign in. */
  guest?: boolean
  /** Reads the roles from "my groups" for the profile menu. */
  loadRoles?: ProfileRoles
  openGroupId?: string | null
  onSignOut: () => void
  children: ReactNode
}) {
  const theme = useTheme()
  return (
    <div className="shell-app scene-shell">
      <TopBar onSignOut={onSignOut} guest={guest} loadRoles={loadRoles} openGroupId={openGroupId} />
      {route.name === 'home' && theme === 'dark' && <Snowfall />}
      <Sidebar route={route} guest={guest} subs={guest || route.name === 'groups' ? [] : subSteps(groupState, isHost || route.name === 'dashboard' || route.name === 'exclusions')} />
      <div className="stage">
        <Art src={art} position={artPosition} ratio={artRatio} fx={artFx} rock={artRock} />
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

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { createApi, type Api } from './api/client.ts'
import { session } from './auth/session.ts'
import { config as loadAppConfig, ConfigError, type AppConfig } from './config.ts'
import { navigate, useRoute, type Route } from './router.ts'
import { Create } from './screens/Create.tsx'
import { Home } from './screens/Home.tsx'
import { Join } from './screens/Join.tsx'
import { Landing } from './screens/Landing.tsx'
import { MyGroups } from './screens/MyGroups.tsx'
import { Dashboard } from './screens/Dashboard.tsx'
import { GiftIdeas } from './screens/GiftIdeas.tsx'
import { Playground, type PlayScene } from './screens/Playground.tsx'
import { Exclusions } from './screens/Exclusions.tsx'
import { Reveal, type RevealScene } from './screens/Reveal.tsx'
import { Integrity } from './screens/Integrity.tsx'
import { Pairs } from './screens/Pairs.tsx'
import { SignIn } from './screens/SignIn.tsx'
import { forgetGroupId, rememberGroupId, rememberedGroupId } from './storage.ts'
import { Shell } from './ui/Shell.tsx'
import { artPath } from './ui/art.ts'
import { Logo } from './ui/Logo.tsx'
import { Sky } from './ui/Sky.tsx'
import { ThemeMenu, useTheme } from './ui/ThemeMenu.tsx'
import type { Theme } from './theme.ts'

function Misconfigured({ missing }: { missing: string[] }) {
  return (
    <div className="public">
      <header className="site-header">
        <Logo />
      </header>
      <div className="auth" style={{ gridTemplateColumns: 'minmax(0, 560px)' }}>
        <section className="card">
          <h2>Not set up yet</h2>
          <p className="message error" role="alert">
            This copy of the app is not set up yet. Missing: {missing.join(', ')}. See frontend/.env.example.
          </p>
        </section>
      </div>
    </div>
  )
}

/** Which picture sits beside each page. */
/** Light theme: inner pages sit on a full-width scene. The sidebar pages keep their own pictures. */
function lightBg(name: string, theme: Theme, fallback: { src: string; position?: string; ratio?: number; fx?: 'smoke'; rock?: boolean }) {
  return theme === 'light' ? { src: `/art/light/bg-${name}.jpg`, fx: fallback.fx } : fallback
}

/** Dark inner pages use a full-width scene with a clear left side for the text, like light. */
function darkBg<T extends { src: string; fx?: 'smoke' }>(name: string, theme: Theme, fallback: T): T | { src: string; fx?: 'smoke' } {
  return theme === 'dark' ? { src: `/art/dark/bg-${name}.webp`, fx: fallback.fx } : fallback
}

function artFor(route: Route, groupMade: boolean, revealScene: RevealScene, playScene: PlayScene, theme: Theme): { src: string; position?: string; ratio?: number; fx?: 'smoke'; rock?: boolean } {
  switch (route.name) {
    case 'groups':
      return darkBg('snowmen', theme, lightBg('snowmen', theme, { src: artPath('snowmenPair', theme), ratio: 0.67 }))
    case 'group':
      return darkBg('square', theme, lightBg('square', theme, { src: artPath('snowmenPair', theme), ratio: 0.67 }))
    case 'create':
      return groupMade ? darkBg('square', theme, lightBg('globe', theme, { src: artPath('bells', theme), ratio: 0.689 })) : darkBg('market', theme, lightBg('market', theme, { src: artPath('market', theme), ratio: 0.634 }))
    case 'join':
      return darkBg('train', theme, lightBg('train', theme, { src: artPath('train', theme), ratio: 0.796, fx: 'smoke' }))
    case 'playground':
      if (playScene === 'draw') return darkBg('draw', theme, lightBg('draw', theme, { src: artPath('drawScene', theme), ratio: 0.9 }))
      if (playScene === 'hub' && theme === 'light') return lightBg('states', theme, { src: '' })
      if (playScene !== 'hub' && theme === 'light') return lightBg(playScene === 'roulette' ? 'village' : playScene === 'note' ? 'note' : 'desk', theme, { src: '' })
      if (theme === 'dark') return { src: playScene === 'hub' ? '/art/dark/bg-workshop.webp' : playScene === 'roulette' ? '/art/dark/bg-sleigh.webp' : playScene === 'wish' ? '/art/dark/bg-wrap.webp' : '/art/dark/bg-desk.webp' }
      return { src: artPath(playScene === 'hub' ? 'playWorkshop' : playScene === 'roulette' ? 'playRouletteScene' : 'playScene', theme), ratio: 0.676 }
    case 'gifts':
      return darkBg('book', theme, lightBg('letter', theme, { src: artPath('globe', theme), ratio: 0.806 }))
    case 'dashboard':
      return darkBg('square', theme, lightBg('square', theme, { src: artPath('snowmenPair', theme), ratio: 0.67 }))
    case 'exclusions':
      return darkBg('bridge', theme, lightBg('pairs', theme, { src: artPath('snowmenLights', theme), ratio: 0.665 }))
    case 'integrity':
      return darkBg('globe', theme, lightBg('check', theme, { src: artPath('balconyQuiet', theme), ratio: 0.774 }))
    case 'pairs':
      return darkBg('village', theme, lightBg('village', theme, { src: artPath('clockSquare', theme), ratio: 0.76, position: 'center 22%' }))
    case 'reveal':
      if (theme === 'light') return lightBg('globe', theme, { src: '' })
      if (theme === 'dark') return { src: `/art/dark/bg-${revealScene === 'globe' ? 'globe' : revealScene === 'quiet' ? 'globe' : 'gift'}.webp` }
      return revealScene === 'globe' ? { src: artPath('globe', theme), ratio: 0.806 } : revealScene === 'quiet' && theme === 'dark' ? { src: artPath('balconyQuiet', theme), ratio: 0.774 } : { src: artPath('balconyWrapped', theme), ratio: 0.95, position: 'center top' }
    default:
      return darkBg('home', theme, lightBg('home', theme, { src: artPath('sleighMoon', theme), position: theme === 'light' ? 'right top' : 'center 30%' }))
  }
}

function Signed({ api, onSignOut, demo = false, demoEmpty = false }: { api: Api; onSignOut: () => void; demo?: boolean; demoEmpty?: boolean }) {
  const route = useRoute()
  const theme = useTheme()
  const [groupId, setGroupId] = useState<string | null>(() => (demo ? (demoEmpty ? null : 'demo') : rememberedGroupId()))
  const [notice, setNotice] = useState<string | null>(null)
  const [groupMade, setGroupMade] = useState(false)
  const [groupState, setGroupState] = useState<'OPEN' | 'DRAWN' | 'LOCKED' | null>(null)
  const [groupHost, setGroupHost] = useState(false)
  const [revealScene, setRevealScene] = useState<RevealScene>('wrapped')
  const [playScene, setPlayScene] = useState<PlayScene>('hub')

  // Signing in from the start page leaves its address behind; go on to where the person was heading (or home).
  const afterSignIn = route.name === 'signin' ? route.next : null
  useEffect(() => {
    if (afterSignIn !== null) navigate(afterSignIn)
  }, [afterSignIn])

  const enter = useCallback((id: string) => {
    setGroupId(id)
    setNotice(null)
    navigate('/group')
  }, [])
  const leaveGroup = useCallback((why?: string) => {
    forgetGroupId()
    setGroupId(null)
    setGroupState(null)
    setGroupHost(false)
    setNotice(why ?? null)
    navigate('')
  }, [])

  let screen
  if (route.name === 'join') screen = <Join api={api} initialCode={route.code} onJoined={enter} />
  else if (route.name === 'create') screen = <Create api={api} onDone={enter} onMade={setGroupMade} />
  else if (route.name === 'groups') screen = <MyGroups api={api} groupId={groupId} onOpen={(id) => { rememberGroupId(id); enter(id) }} />
  else if (route.name === 'playground') screen = <Playground onScene={setPlayScene} />
  else if (route.name === 'gifts') screen = <GiftIdeas onBack={() => window.history.back()} />
  else if (route.name === 'exclusions' && groupId) screen = <Exclusions api={api} groupId={groupId} onState={setGroupState} onHost={setGroupHost} onBack={() => navigate('/group')} />
  else if (route.name === 'reveal' && groupId) screen = <Reveal api={api} groupId={groupId} onScene={setRevealScene} onState={setGroupState} onBack={() => navigate('/group')} onPairs={() => navigate('/pairs')} />
  else if (route.name === 'integrity' && groupId) screen = <Integrity api={api} groupId={groupId} onState={setGroupState} onHost={setGroupHost} onBack={() => navigate('/group')} onReveal={() => navigate('/reveal')} />
  else if (route.name === 'pairs' && groupId) screen = <Pairs api={api} groupId={groupId} onState={setGroupState} onBack={() => navigate('/group')} />
  else if ((route.name === 'group' || route.name === 'dashboard') && groupId) screen = <Dashboard api={api} groupId={groupId} onGone={leaveGroup} onState={setGroupState} onHost={setGroupHost} />
  else screen = <Home notice={notice} hasGroup={groupId !== null} />

  const loadRoles = useCallback(() => api.listGroups().then((r) => r.groups), [api])
  const art = artFor(route, groupMade, revealScene, playScene, theme)
  return (
    <Shell route={route} art={art.src} artPosition={art.position} artRatio={art.ratio} artFx={art.fx} artRock={art.rock} groupState={groupState} isHost={groupHost} loadRoles={loadRoles} openGroupId={groupId} onSignOut={onSignOut}>
      {screen}
    </Shell>
  )
}

/** The Playground needs no account: a visitor who is not signed in sees it with only that page offered and a Sign in button. */
function GuestPlayground() {
  const route = useRoute()
  const theme = useTheme()
  const [playScene, setPlayScene] = useState<PlayScene>('hub')
  const art = artFor(route, false, 'wrapped', playScene, theme)
  return (
    <Shell guest route={route} art={art.src} artPosition={art.position} artRatio={art.ratio} artFx={art.fx} artRock={art.rock} onSignOut={() => navigate('/signin')}>
      <Playground onScene={setPlayScene} />
    </Shell>
  )
}

/** Development only: `?demo` shows the signed-in screens with made-up data, so a design can be reviewed without a login. */
function useDemo(): Api | null {
  const [api, setApi] = useState<Api | null>(null)
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const params = new URLSearchParams(window.location.search)
    if (!params.has('demo')) return
    const state = (params.get('demo') ?? '').toUpperCase()
    void import('./demo/demoApi.ts').then((m) =>
      setApi(m.createDemoApi({
        state: state === 'DRAWN' || state === 'LOCKED' ? state : 'OPEN',
        asHost: params.get('as') !== 'member',
        integrityFails: params.get('check') === 'fail',
        groupFails: params.get('groups') === 'fail',
        revealDay: params.get('day') === '1',
        pairsOpen: params.get('open') === '1',
        people: Number(params.get('n')) || undefined,
        empty: state === 'EMPTY',
      })),
    )
  }, [])
  return api
}

function App() {
  const [setup] = useState<{ config: AppConfig } | { missing: string[] }>(() => {
    try {
      return { config: loadAppConfig() }
    } catch (err) {
      return { missing: err instanceof ConfigError ? err.missing : ['configuration'] }
    }
  })
  const signedIn = useSyncExternalStore(session.subscribe, session.isSignedIn)
  const restoring = useSyncExternalStore(session.subscribe, session.isRestoring)
  const route = useRoute()
  const invitedByLink = route.name === 'join' && route.code !== ''
  const demoApi = useDemo()
  const demoMode = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('demo') : null
  const demoWanted = demoMode !== null

  const config = 'config' in setup ? setup.config : null
  const api = useMemo(() => (config ? createApi(config) : null), [config])
  useEffect(() => {
    if (config) void session.restore(config)
  }, [config])

  let screen
  if (demoWanted) screen = demoApi ? <Signed api={demoApi} demo demoEmpty={demoMode?.toUpperCase() === 'EMPTY'} onSignOut={() => window.location.assign(window.location.pathname)} /> : null
  else if (!config) screen = <Misconfigured missing={'missing' in setup ? setup.missing : []} />
  else if (restoring) screen = <div className="public"><div className="auth" style={{ gridTemplateColumns: '1fr' }}><p className="lead center">One moment…</p></div></div>
  else if (signedIn && api) screen = <Signed api={api} onSignOut={() => session.end()} />
  else if (route.name === 'playground') screen = <GuestPlayground />
  else if (invitedByLink || route.name === 'signin') screen = <SignIn config={config} invited={invitedByLink} />
  else screen = <Landing />

  return (
    <>
      <Sky />
      {!demoWanted && (!config || restoring || (!signedIn && route.name !== 'playground')) && <ThemeMenu corner />}
      {screen}
    </>
  )
}

export default App

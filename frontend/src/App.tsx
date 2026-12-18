import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { createApi, type Api } from './api/client.ts'
import { session } from './auth/session.ts'
import { config as loadAppConfig, ConfigError, type AppConfig } from './config.ts'
import { navigate, useRoute, type Route } from './router.ts'
import { Create } from './screens/Create.tsx'
import { GroupPage } from './screens/GroupPage.tsx'
import { Home } from './screens/Home.tsx'
import { Join } from './screens/Join.tsx'
import { Landing } from './screens/Landing.tsx'
import { MyGroups } from './screens/MyGroups.tsx'
import { Dashboard } from './screens/Dashboard.tsx'
import { Playground, type PlayScene } from './screens/Playground.tsx'
import { Exclusions } from './screens/Exclusions.tsx'
import { Reveal, type RevealScene } from './screens/Reveal.tsx'
import { Integrity } from './screens/Integrity.tsx'
import { Pairs } from './screens/Pairs.tsx'
import { SignIn } from './screens/SignIn.tsx'
import { forgetGroupId, rememberGroupId, rememberedGroupId } from './storage.ts'
import { Shell } from './ui/Shell.tsx'
import { ART } from './ui/art.ts'
import { Logo } from './ui/Logo.tsx'
import { Sky } from './ui/Sky.tsx'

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
function artFor(route: Route, groupMade: boolean, groupState: 'OPEN' | 'DRAWN' | 'LOCKED' | null, revealScene: RevealScene, playScene: PlayScene): { src: string; position?: string; ratio?: number; fx?: 'smoke'; rock?: boolean } {
  switch (route.name) {
    case 'groups':
      return { src: ART.snowmenPair, ratio: 0.67 }
    case 'group':
      return groupState === 'DRAWN' || groupState === 'LOCKED' ? { src: ART.tree, position: '60% center', ratio: 0.62 } : { src: ART.wreath, ratio: 0.56 }
    case 'create':
      return groupMade ? { src: ART.bells, ratio: 0.689 } : { src: ART.market, ratio: 0.634 }
    case 'join':
      return { src: ART.train, ratio: 0.796, fx: 'smoke' }
    case 'playground':
      return playScene === 'draw' ? { src: ART.drawScene, ratio: 0.9 } : { src: ART.playScene, ratio: 0.676, rock: true }
    case 'dashboard':
      return { src: ART.hallTree, ratio: 0.667 }
    case 'exclusions':
      return { src: ART.snowmenLights, ratio: 0.665 }
    case 'integrity':
      return { src: ART.balconyQuiet, ratio: 0.774 }
    case 'pairs':
      return { src: ART.clockSquare, ratio: 0.76, position: 'center 22%' }
    case 'reveal':
      return revealScene === 'globe' ? { src: ART.globe, ratio: 0.806 } : revealScene === 'quiet' ? { src: ART.balconyQuiet, ratio: 0.774 } : { src: ART.balconyWrapped, ratio: 0.95, position: 'center top' }
    default:
      return { src: ART.sleighMoon, position: 'center 30%' }
  }
}

function Signed({ api, onSignOut, demo = false }: { api: Api; onSignOut: () => void; demo?: boolean }) {
  const route = useRoute()
  const [groupId, setGroupId] = useState<string | null>(() => (demo ? 'demo' : rememberedGroupId()))
  const [notice, setNotice] = useState<string | null>(null)
  const [groupMade, setGroupMade] = useState(false)
  const [groupState, setGroupState] = useState<'OPEN' | 'DRAWN' | 'LOCKED' | null>(null)
  const [groupHost, setGroupHost] = useState(false)
  const [revealScene, setRevealScene] = useState<RevealScene>('wrapped')
  const [playScene, setPlayScene] = useState<PlayScene>('room')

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
  else if (route.name === 'dashboard' && groupId) screen = <Dashboard api={api} groupId={groupId} onState={setGroupState} onBack={() => navigate('/group')} />
  else if (route.name === 'playground') screen = <Playground onScene={setPlayScene} />
  else if (route.name === 'exclusions' && groupId) screen = <Exclusions api={api} groupId={groupId} onState={setGroupState} onHost={setGroupHost} onBack={() => navigate('/group')} />
  else if (route.name === 'reveal' && groupId) screen = <Reveal api={api} groupId={groupId} onScene={setRevealScene} onState={setGroupState} onBack={() => navigate('/group')} onPairs={() => navigate('/pairs')} />
  else if (route.name === 'integrity' && groupId) screen = <Integrity api={api} groupId={groupId} onState={setGroupState} onHost={setGroupHost} onBack={() => navigate('/group')} onReveal={() => navigate('/reveal')} />
  else if (route.name === 'pairs' && groupId) screen = <Pairs api={api} groupId={groupId} onState={setGroupState} onBack={() => navigate('/group')} />
  else if (route.name === 'group' && groupId) screen = <GroupPage api={api} groupId={groupId} onGone={leaveGroup} onState={setGroupState} onHost={setGroupHost} />
  else screen = <Home notice={notice} hasGroup={groupId !== null} />

  const art = artFor(route, groupMade, groupState, revealScene, playScene)
  return (
    <Shell route={route} art={art.src} artPosition={art.position} artRatio={art.ratio} artFx={art.fx} artRock={art.rock} groupState={groupState} isHost={groupHost} onSignOut={onSignOut}>
      {screen}
    </Shell>
  )
}

/** The Playground needs no account: a visitor who is not signed in sees it with only that page offered and a Sign in button. */
function GuestPlayground() {
  const route = useRoute()
  const [playScene, setPlayScene] = useState<PlayScene>('room')
  const art = artFor(route, false, null, 'wrapped', playScene)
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
      setApi(m.createDemoApi({ state: state === 'DRAWN' || state === 'LOCKED' ? state : 'OPEN', asHost: params.get('as') !== 'member', integrityFails: params.get('check') === 'fail', revealDay: params.get('day') === '1', pairsOpen: params.get('open') === '1', people: Number(params.get('n')) || undefined })),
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
  const demoWanted = import.meta.env.DEV && new URLSearchParams(window.location.search).has('demo')

  const config = 'config' in setup ? setup.config : null
  const api = useMemo(() => (config ? createApi(config) : null), [config])
  useEffect(() => {
    if (config) void session.restore(config)
  }, [config])

  let screen
  if (demoWanted) screen = demoApi ? <Signed api={demoApi} demo onSignOut={() => window.location.assign(window.location.pathname)} /> : null
  else if (!config) screen = <Misconfigured missing={'missing' in setup ? setup.missing : []} />
  else if (restoring) screen = <div className="public"><div className="auth" style={{ gridTemplateColumns: '1fr' }}><p className="lead center">One moment…</p></div></div>
  else if (signedIn && api) screen = <Signed api={api} onSignOut={() => session.end()} />
  else if (route.name === 'playground') screen = <GuestPlayground />
  else if (invitedByLink || route.name === 'signin') screen = <SignIn config={config} invited={invitedByLink} />
  else screen = <Landing />

  return (
    <>
      <Sky />
      {screen}
    </>
  )
}

export default App

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { createApi } from './api/client.ts'
import { session } from './auth/session.ts'
import { config as loadAppConfig, ConfigError, type AppConfig } from './config.ts'
import { navigate, useRoute } from './router.ts'
import { Pines, Sleigh, Stars } from './components/Scenery.tsx'
import { BackButton } from './components/BackButton.tsx'
import { Snow } from './components/Snow.tsx'
import { Create } from './screens/Create.tsx'
import { GroupPage } from './screens/GroupPage.tsx'
import { Home } from './screens/Home.tsx'
import { Join } from './screens/Join.tsx'
import { Landing } from './screens/Landing.tsx'
import { SignIn } from './screens/SignIn.tsx'
import './screens/draw-kit.css'
import { forgetAllGroups, forgetGroupId, rememberedGroupId, rememberedGroupIds, rememberGroupId } from './storage.ts'

function Misconfigured({ missing }: { missing: string[] }) {
  return (
    <main>
      <section className="dw-card shell">
        <h1>Holly Hush</h1>
      <p className="message error" role="alert">
        This copy of the app is not set up yet. Missing: {missing.join(', ')}. See frontend/.env.example.
      </p>
      </section>
    </main>
  )
}

function Signed({ config }: { config: AppConfig }) {
  const route = useRoute()
  const api = useMemo(() => createApi(config), [config])
  const [groupId, setGroupId] = useState<string | null>(() => rememberedGroupId())
  const [notice, setNotice] = useState<string | null>(null)

  // Signing in from the landing page leaves its address behind; go to the home page.
  useEffect(() => {
    if (route.name === 'signin') navigate('')
  }, [route.name])

  const enter = useCallback((id: string) => {
    setGroupId(id)
    setNotice(null)
    navigate('')
  }, [])
  // Forget the group shown now. If this device remembers another, that one is shown next.
  const leaveGroup = useCallback((why?: string) => {
    forgetGroupId()
    setGroupId(rememberedGroupId())
    setNotice(why ?? null)
  }, [])
  const switchGroup = useCallback((id: string) => {
    rememberGroupId(id)
    setGroupId(id)
    setNotice(null)
    navigate('')
  }, [])

  let screen
  if (route.name === 'join') screen = <Join key={route.code} api={api} initialCode={route.code} onJoined={enter} />
  else if (route.name === 'create') screen = <Create api={api} onDone={enter} />
  else if (groupId) screen = <GroupPage key={groupId} api={api} groupId={groupId} otherGroupIds={rememberedGroupIds().filter((id) => id !== groupId)} onGone={leaveGroup} onSwitch={switchGroup} />
  else screen = <Home notice={notice} />

  return (
    <>
      <header className="bar">
        <div className="bar-left">
          {route.name !== 'home' && <BackButton onClick={() => navigate('')} />}
          <button type="button" className="brand" onClick={() => navigate('')}>
            Holly Hush
          </button>
        </div>
        <button
          type="button"
          className="link"
          onClick={() => {
            forgetAllGroups() // the next person to sign in on this device must not inherit these
            session.end()
          }}
        >
          Sign out
        </button>
      </header>
      <main>
        {notice && groupId && route.name === 'home' && (
          <p className="message" role="status">
            {notice}
          </p>
        )}
        {screen}
      </main>
    </>
  )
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

  const config = 'config' in setup ? setup.config : null
  useEffect(() => {
    if (config) void session.restore(config)
  }, [config])

  let screen
  let onLanding = false
  if (!config) screen = <Misconfigured missing={'missing' in setup ? setup.missing : []} />
  else if (restoring) screen = <main><section className="dw-card shell"><p>One moment…</p></section></main>
  else if (signedIn) screen = <Signed config={config} />
  else if (invitedByLink || route.name === 'signin') screen = <SignIn config={config} invited={invitedByLink} />
  else {
    screen = <Landing />
    onLanding = true
  }

  return (
    <>
      <Stars />
      <Snow />
      {!onLanding && (
        <>
          <Pines className="ground" />
          <Sleigh className="drift" />
        </>
      )}
      <div className="app">{screen}</div>
    </>
  )
}

export default App

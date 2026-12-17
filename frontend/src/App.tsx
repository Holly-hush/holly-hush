import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { createApi } from './api/client.ts'
import { session } from './auth/session.ts'
import { config as loadAppConfig, ConfigError, type AppConfig } from './config.ts'
import { useRoute } from './router.ts'
import { Join } from './screens/Join.tsx'
import { SignIn } from './screens/SignIn.tsx'

function Misconfigured({ missing }: { missing: string[] }) {
  return (
    <main className="card">
      <h1>Holly Hush</h1>
      <p className="message error" role="alert">
        This copy of the app is not set up yet. Missing: {missing.join(', ')}. See frontend/.env.example.
      </p>
    </main>
  )
}

function Signed({ config }: { config: AppConfig }) {
  const route = useRoute()
  const api = useMemo(() => createApi(config), [config])
  const [joined, setJoined] = useState(false)

  return (
    <>
      <header className="bar">
        <strong>Holly Hush</strong>
        <button type="button" className="link" onClick={() => session.end()}>
          Sign out
        </button>
      </header>
      <main>
        {joined ? (
          <section className="card">
            <h2>You are in</h2>
            <p>You have joined the group. Your group page comes in the next update.</p>
            <button type="button" onClick={() => setJoined(false)}>
              Join another group
            </button>
          </section>
        ) : (
          <Join api={api} initialCode={route.name === 'join' ? route.code : ''} onJoined={() => setJoined(true)} />
        )}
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

  const config = 'config' in setup ? setup.config : null
  useEffect(() => {
    if (config) void session.restore(config)
  }, [config])

  if (!config) return <Misconfigured missing={'missing' in setup ? setup.missing : []} />
  if (restoring) return <main className="card"><p>One moment…</p></main>
  return signedIn ? <Signed config={config} /> : <SignIn config={config} />
}

export default App

import { useState, type FormEvent } from 'react'
import { cognitoMessage } from '../api/errors.ts'
import { navigate } from '../router.ts'
import { CognitoError, confirmSignUp, passwordProblem, resendCode, signIn, signUp } from '../auth/cognito.ts'
import { session } from '../auth/session.ts'
import type { AppConfig } from '../config.ts'
import { Logo } from '../ui/Logo.tsx'
import { ART } from '../ui/art.ts'
import { Sparkles } from '../ui/Sky.tsx'

type Mode = 'signin' | 'signup' | 'confirm'

const errorCode = (err: unknown): string => (err instanceof CognitoError ? err.code : 'Unknown')

/** Sign in, create an account, and confirm the emailed code. The password is held in memory only. */
export function SignIn({ config, invited = false }: { config: AppConfig; invited?: boolean }) {
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [message, setMessage] = useState<{ kind: 'error' | 'info'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const fail = (err: unknown) => setMessage({ kind: 'error', text: cognitoMessage(errorCode(err)) })

  async function enter() {
    session.start(await signIn(config, email.trim(), password))
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setMessage(null)
    const address = email.trim()
    if (!address) return setMessage({ kind: 'error', text: 'Enter your email.' })
    if (mode === 'signup') {
      const problem = passwordProblem(password)
      if (problem) return setMessage({ kind: 'error', text: problem })
    }
    setBusy(true)
    try {
      if (mode === 'signin') {
        await enter()
      } else if (mode === 'signup') {
        await signUp(config, address, password)
        setMode('confirm')
        setMessage({ kind: 'info', text: 'We emailed you a code. Enter it below to finish.' })
      } else {
        await confirmSignUp(config, address, code.trim())
        await enter() // the password typed a moment ago is still in memory
      }
    } catch (err) {
      if (mode === 'signin' && errorCode(err) === 'UserNotConfirmedException') {
        setMode('confirm')
        setMessage({ kind: 'info', text: cognitoMessage('UserNotConfirmedException') })
      } else {
        fail(err)
      }
    } finally {
      setBusy(false)
    }
  }

  async function sendAgain() {
    setMessage(null)
    setBusy(true)
    try {
      await resendCode(config, email.trim())
      setMessage({ kind: 'info', text: 'We sent a new code.' })
    } catch (err) {
      fail(err)
    } finally {
      setBusy(false)
    }
  }

  // Switching between sign in and create account starts the form afresh, so a password typed for one
  // is never sent by the other. (Going on from sign up to the code step keeps it, on purpose.)
  function switchTo(next: Mode) {
    setMode(next)
    setPassword('')
    setCode('')
    setMessage(null)
  }

  const title = mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create your account' : 'Confirm your email'

  return (
    <div className="public">
      <header className="site-header">
        <Logo onClick={() => navigate('')} />
        {!invited && (
          <button type="button" className="ghost secondary" onClick={() => navigate('')}>
            ← Back to the start
          </button>
        )}
      </header>
      <div className="auth">
      <section className="card">
      <p className="kicker">Secret Santa, sorted</p>
      <h2 className="script-title">{title}</h2>
      {invited && <p className="note">You have been invited to a Secret Santa. Sign in or create an account, and you can join with one tap.</p>}
      <form onSubmit={submit} noValidate>
        <label>
          Email
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={mode === 'confirm'} required />
        </label>
        {mode !== 'confirm' && (
          <label>
            Password
            <input
              type="password"
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            {mode === 'signup' && <small>At least 10 characters, with a lowercase letter and a number. We will email you a code to confirm your address.</small>}
          </label>
        )}
        {mode === 'confirm' && (
          <label>
            Code from the email
            <input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} required />
          </label>
        )}
        {message && (
          <p className={message.kind === 'error' ? 'message error' : 'message'} role={message.kind === 'error' ? 'alert' : 'status'}>
            {message.text}
          </p>
        )}
        <button type="submit" disabled={busy}>
          {busy ? 'One moment…' : mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Confirm'}
        </button>
      </form>
      <p className="switch">
        {mode === 'confirm' ? (
          <button type="button" className="link" onClick={sendAgain} disabled={busy}>
            Send the code again
          </button>
        ) : mode === 'signin' ? (
          <>
            New here?{' '}
            <button type="button" className="link" onClick={() => switchTo('signup')}>
              Create an account
            </button>
          </>
        ) : (
          <>
            Already have an account?{' '}
            <button type="button" className="link" onClick={() => switchTo('signin')}>
              Sign in
            </button>
          </>
        )}
      </p>
      </section>
      <figure className="frame">
        <div className="inner">
          <img src={ART.snowmenForest} alt="Two snowmen in knitted hats and scarves, each holding a small gift" />
          <Sparkles count={14} />
        </div>
      </figure>
      </div>
    </div>
  )
}

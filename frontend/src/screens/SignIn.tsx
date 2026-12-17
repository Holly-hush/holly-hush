import { useState, type FormEvent } from 'react'
import { cognitoMessage } from '../api/errors.ts'
import { BackButton } from '../components/BackButton.tsx'
import { navigate } from '../router.ts'
import { CognitoError, confirmForgotPassword, confirmSignUp, forgotPassword, passwordProblem, resendCode, signIn, signUp } from '../auth/cognito.ts'
import { session } from '../auth/session.ts'
import type { AppConfig } from '../config.ts'
import { KnitHem, LightString, SantaHat } from './DrawKit.tsx'
import './draw-kit.css'

type Mode = 'signin' | 'signup' | 'confirm' | 'forgot' | 'reset'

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
    if (mode === 'signup' || mode === 'reset') {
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
      } else if (mode === 'forgot') {
        await forgotPassword(config, address)
        setMode('reset')
        setMessage({ kind: 'info', text: 'If there is an account for that email, we have sent a code. Enter it below with a new password.' })
      } else if (mode === 'reset') {
        await confirmForgotPassword(config, address, code.trim(), password)
        setMode('signin')
        setPassword('')
        setCode('')
        setMessage({ kind: 'info', text: 'Your password is changed. Sign in with the new one.' })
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
      if (mode === 'reset') await forgotPassword(config, email.trim())
      else await resendCode(config, email.trim())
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

  const title =
    mode === 'signin'
      ? 'Sign in'
      : mode === 'signup'
        ? 'Create your account'
        : mode === 'confirm'
          ? 'Confirm your email'
          : mode === 'forgot'
            ? 'Forgot your password?'
            : 'Set a new password'

  return (
    <>
      {!invited && (
        <header className="bar">
          <BackButton onClick={() => navigate('')} label="Back to the start" />
        </header>
      )}
    <main>
      <section className="dw-card shell">
      <LightString />
      <SantaHat className="dw-hat hat-corner" />
      <h1>Holly Hush</h1>
      <p className="tagline">Secret Santa, Sorted.</p>
      <h2>{title}</h2>
      {invited && <p className="note">You have been invited to a Secret Santa. Sign in or create an account, and you can join with one tap.</p>}
      <form onSubmit={submit} noValidate>
        <label>
          Email
          <input type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} disabled={mode === 'confirm' || mode === 'reset'} required />
        </label>
        {mode === 'forgot' && <p className="note">Enter your email and we will send you a code to choose a new password.</p>}
        {mode !== 'confirm' && mode !== 'forgot' && (
          <label>
            {mode === 'reset' ? 'New password' : 'Password'}
            <input
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            {(mode === 'signup' || mode === 'reset') && <small>At least 10 characters, with a lowercase letter and a number. {mode === 'signup' ? 'We will email you a code to confirm your address.' : ''}</small>}
          </label>
        )}
        {(mode === 'confirm' || mode === 'reset') && (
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
          {busy
            ? 'One moment…'
            : mode === 'signin'
              ? 'Sign in'
              : mode === 'signup'
                ? 'Create account'
                : mode === 'forgot'
                  ? 'Send code'
                  : mode === 'reset'
                    ? 'Set new password'
                    : 'Confirm'}
        </button>
      </form>
      <p className="switch">
        {mode === 'confirm' ? (
          <button type="button" className="link" onClick={sendAgain} disabled={busy}>
            Send the code again
          </button>
        ) : mode === 'reset' ? (
          <>
            <button type="button" className="link" onClick={sendAgain} disabled={busy}>
              Send the code again
            </button>
            {' · '}
            <button type="button" className="link" onClick={() => switchTo('signin')}>
              Back to sign in
            </button>
          </>
        ) : mode === 'forgot' ? (
          <button type="button" className="link" onClick={() => switchTo('signin')}>
            Back to sign in
          </button>
        ) : mode === 'signin' ? (
          <>
            <button type="button" className="link" onClick={() => switchTo('forgot')}>
              Forgot your password?
            </button>
            <br />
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
      <KnitHem />
      </section>
    </main>
    </>
  )
}

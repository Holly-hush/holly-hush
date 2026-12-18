import { useState, type FormEvent } from 'react'
import { cognitoMessage } from '../api/errors.ts'
import { navigate } from '../router.ts'
import { CognitoError, confirmForgotPassword, confirmSignUp, forgotPassword, passwordProblem, resendCode, signIn, signUp } from '../auth/cognito.ts'
import { session } from '../auth/session.ts'
import type { AppConfig } from '../config.ts'
import { Paper } from '../ui/Paper.tsx'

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
        setMessage({ kind: 'info', text: 'If that email has an account, we sent a code. Enter it with a new password.' })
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
        ? 'Create account'
        : mode === 'confirm'
          ? 'Confirm email'
          : mode === 'forgot'
            ? 'Reset password'
            : 'New password'
  const buttonText =
    mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send code' : mode === 'reset' ? 'Set new password' : 'Confirm'

  return (
    <div className="authpage">
      {!invited && (
        <button type="button" className="float-back" onClick={() => navigate('')}>
          <span className="leaf flip" aria-hidden="true">❧</span>
          Back to the start
        </button>
      )}
      <img className="scene-extend" src="/art/signin-scene-2.webp" alt="" style={{ left: 'calc(100vh * 1671 / 869)' }} />
      <div className="scene-fit signin-fit">
        <img className="scene-art" src="/art/signin-scene-2.webp" alt="" />
        <div className="lamp-glow" aria-hidden="true" />
        <div className="lamp-pool" aria-hidden="true" />
        <Paper variant="letter">
          <p className="paper-tag">A little Secret Santa magic.</p>
          <h1 className="paper-title">{title}</h1>
          <div className="paper-rule" aria-hidden="true">
            <i>✦</i>
          </div>
          {invited && <p className="paper-note">You have been invited to a Secret Santa. Sign in or create an account, and you can join with one tap.</p>}
          <form onSubmit={submit} noValidate>
            {/* On the reset step the address is already known and fixed, so the field is left out to keep the card short. */}
            {mode !== 'reset' && (
              <label>
                Email
                <input type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} disabled={mode === 'confirm'} required />
              </label>
            )}
            {mode === 'forgot' && <p className="paper-note">Enter your email and we will send you a code to choose a new password.</p>}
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
                {(mode === 'signup' || mode === 'reset') && <small>10+ characters, a lowercase letter, and a number.</small>}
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
            <button type="submit" className="paper-btn" disabled={busy}>
              {busy ? 'One moment…' : buttonText}
            </button>
          </form>
          <p className="paper-switch">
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
                <button type="button" className="link" onClick={() => switchTo('signup')}>
                  New here? Create an account
                </button>
              </>
            ) : (
              <button type="button" className="link" onClick={() => switchTo('signin')}>
                I have an account
              </button>
            )}
          </p>
        </Paper>
      </div>
    </div>
  )
}
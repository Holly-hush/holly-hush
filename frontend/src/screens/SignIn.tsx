import { useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react'
import { cognitoMessage } from '../api/errors.ts'
import { navigate } from '../router.ts'
import { CognitoError, confirmForgotPassword, confirmSignUp, forgotPassword, passwordProblem, resendCode, signIn, signUp } from '../auth/cognito.ts'
import { emailProblem } from '../auth/email.ts'
import { session } from '../auth/session.ts'
import type { AppConfig } from '../config.ts'
import { artPath } from '../ui/art.ts'
import { AuthGlints } from '../ui/AuthGlints.tsx'
import { Paper } from '../ui/Paper.tsx'
import { useTheme } from '../ui/ThemeMenu.tsx'

type Mode = 'signin' | 'signup' | 'confirm' | 'forgot' | 'reset'

/** The eye that shows or hides what is typed in a password field. It is the page's own button, so it looks and works the same in every browser. */
function EyeIcon({ off }: { off: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      {off && <path d="M4 4l16 16" />}
    </svg>
  )
}

function initialMode(): Mode {
  if (import.meta.env.DEV) {
    const step = new URLSearchParams(location.search).get('step')
    if (step === 'signup' || step === 'confirm' || step === 'forgot' || step === 'reset') return step
  }
  return 'signin'
}

const errorCode = (err: unknown): string => (err instanceof CognitoError ? err.code : 'Unknown')

const CODE_LENGTH = 6

/** Six boxes for the emailed code. Typing moves on, Backspace goes back, and a pasted code fills them all. */
function CodeBoxes({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const boxes = useRef<Array<HTMLInputElement | null>>([])
  const digits = value.replace(/\D/g, '').slice(0, CODE_LENGTH)
  const focus = (i: number) => boxes.current[Math.max(0, Math.min(CODE_LENGTH - 1, i))]?.focus()

  function type(i: number, raw: string) {
    const typed = raw.replace(/\D/g, '')
    if (!typed) return
    const next = (digits.slice(0, i) + typed).slice(0, CODE_LENGTH)
    onChange(next + digits.slice(next.length))
    focus(next.length)
  }
  function key(i: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace') {
      e.preventDefault()
      const at = digits[i] ? i : i - 1
      if (at >= 0) onChange(digits.slice(0, at) + digits.slice(at + 1))
      focus(at)
    } else if (e.key === 'ArrowLeft') focus(i - 1)
    else if (e.key === 'ArrowRight') focus(i + 1)
  }
  function paste(e: ClipboardEvent<HTMLInputElement>) {
    e.preventDefault()
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, CODE_LENGTH)
    onChange(pasted)
    focus(pasted.length)
  }

  return (
    <div className="code-boxes" role="group" aria-label="Confirmation code">
      {Array.from({ length: CODE_LENGTH }, (_, i) => (
        <input
          key={i}
          autoFocus={i === 0}
          ref={(el) => { boxes.current[i] = el }}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={CODE_LENGTH}
          aria-label={`Digit ${i + 1} of ${CODE_LENGTH}`}
          value={digits[i] ?? ''}
          onChange={(e) => type(i, e.target.value)}
          onKeyDown={(e) => key(i, e)}
          onPaste={paste}
          onFocus={(e) => e.target.select()}
        />
      ))}
    </div>
  )
}

/** Sign in, create an account, and confirm the emailed code. The password is held in memory only. */
export function SignIn({ config, invited = false }: { config: AppConfig; invited?: boolean }) {
  const theme = useTheme()
  const [mode, setMode] = useState<Mode>(initialMode)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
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
    const addressProblem = emailProblem(address, { signUp: mode === 'signup' })
    if (addressProblem) return setMessage({ kind: 'error', text: addressProblem })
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
        setMode('confirm') // the note on the letter says the code is on its way
      } else if (mode === 'forgot') {
        await forgotPassword(config, address)
        setMode('reset')
        setMessage({ kind: 'info', text: 'If that email has an account, we sent a code. Enter it with a new password.' })
      } else if (mode === 'reset') {
        if (code.length !== CODE_LENGTH) return setMessage({ kind: 'error', text: 'Enter the six-digit code from the email.' })
        await confirmForgotPassword(config, address, code.trim(), password)
        setMode('signin')
        setPassword('')
        setCode('')
        setMessage({ kind: 'info', text: 'Your password is changed. Sign in with the new one.' })
      } else {
        if (code.length !== CODE_LENGTH) return setMessage({ kind: 'error', text: 'Enter the six-digit code from the email.' })
        await confirmSignUp(config, address, code.trim())
        await enter() // the password typed a moment ago is still in memory
      }
    } catch (err) {
      if (mode === 'signin' && errorCode(err) === 'UserNotConfirmedException') {
        setMode('confirm')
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
    setShowPassword(false)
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
    mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send code' : mode === 'reset' ? 'Set new password' : 'Confirm email'
  const scene = artPath(mode === 'signin' ? 'signinScene' : 'postOffice', theme)

  return (
    <div className="authpage">
      {theme === 'light' && <img className="auth-light-logo" src={artPath('startLogo', theme)} alt="Holly Hush" />}
      {!invited && (
        <button type="button" className="float-back" onClick={() => navigate('')}>
          <span className="leaf flip" aria-hidden="true">❧</span>
          <span className="auth-back-arrow" aria-hidden="true" hidden>←</span>
          Back to the start
        </button>
      )}
      <img className="scene-extend" src={scene} alt="" style={{ left: 'calc(100vh * 1671 / 869)' }} />
      <div className="scene-fit signin-fit">
        <img className="scene-art" src={scene} alt="" />
        <AuthGlints src={scene} />
        <div className="lamp-glow" aria-hidden="true" />
        <div className="lamp-pool" aria-hidden="true" />
        <Paper variant="letter">
          <p className="paper-tag">A little Secret Santa magic.</p>
          <h1 className="paper-title">{title}</h1>
          <div className="paper-rule" aria-hidden="true">
            <i>✦</i>
            <i className="auth-snowflake" hidden>❄</i>
          </div>
          {mode === 'confirm' && <p className="paper-note code-note">Enter the six-digit code we sent to your email.</p>}
          {invited && <p className="paper-note">You are invited! Sign in or create an account to join.</p>}
          <form onSubmit={submit} noValidate>
            {/* The address is already known on the confirm and reset steps, so the field is left out to keep the card short. */}
            {mode !== 'confirm' && mode !== 'reset' && (
              <label>
                Email
                <input type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </label>
            )}
            {mode === 'forgot' && <p className="paper-note">Enter your email and we will send you a code to choose a new password.</p>}
            {mode !== 'confirm' && mode !== 'forgot' && (
              <label>
                {mode === 'reset' ? 'New password' : 'Password'}
                <span className="pw-wrap">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="pw-eye"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((v) => !v)}
                  >
                    <EyeIcon off={showPassword} />
                  </button>
                </span>
                <small>10+ characters, a lowercase letter, and a number.</small>
              </label>
            )}
            {(mode === 'confirm' || mode === 'reset') && (
              <div className="code-field">
                <span className="code-label">{mode === 'reset' ? 'Reset code' : 'Confirmation code'}</span>
                <CodeBoxes value={code} onChange={setCode} />
              </div>
            )}
            {message && (
              <p className={message.kind === 'error' ? 'message error' : 'message'} role={message.kind === 'error' ? 'alert' : 'status'}>
                {message.text}
              </p>
            )}
            <button type="submit" className="paper-btn" disabled={busy}>
              {busy ? 'One moment…' : buttonText}
              <span className="auth-chevron" aria-hidden="true" hidden />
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

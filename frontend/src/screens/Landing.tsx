import { navigate } from '../router.ts'
import { Snowfall, Sparkles } from '../ui/Sky.tsx'

/** Outline gift box, drawn to match the design's button icon. */
function GiftIcon() {
  return (
    <svg className="start-icon" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="4" y="12" width="24" height="16" rx="1.5" />
        <rect x="2.5" y="8.5" width="27" height="4.5" rx="1" />
        <path d="M16 8.5V28" />
        <path d="M16 8.5C13 8.5 9.5 7 10.5 4.5 12 2 16 6 16 8.5Z" />
        <path d="M16 8.5C19 8.5 22.5 7 21.5 4.5 20 2 16 6 16 8.5Z" />
      </g>
    </svg>
  )
}

/** Outline envelope, drawn to match the design's button icon. */
function MailIcon() {
  return (
    <svg className="start-icon" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="7" width="26" height="18" rx="2.5" />
        <path d="M4 9.5 16 18.5 28 9.5" />
      </g>
    </svg>
  )
}

/**
 * The start page: the logo, one line, and two ways in. Creating or joining needs an account, so both buttons
 * go to sign in first and carry on to the right page afterwards.
 */
export function Landing() {
  return (
    <div className="start">
      <img className="pine pine-top" src="/art/pine-top.webp" alt="" />
      <img className="pine pine-bottom" src="/art/pine-bottom.webp" alt="" />
      <div className="start-santa" aria-hidden="true">
        <img src="/art/santa.webp" alt="" />
        <Sparkles count={24} />
      </div>
      <Snowfall />

      <main className="start-copy">
        <div className="start-ornament" aria-hidden="true">
          <span />
          <i>✦</i>
          <span />
        </div>
        <h1 className="start-logo">
          <img src="/art/logo-start.png" alt="Holly Hush" />
        </h1>
        <p className="start-tag">A little Secret Santa magic.</p>
        <button type="button" className="start-btn red" onClick={() => navigate('/signin?next=/create')}>
          <GiftIcon />
          Create a group
        </button>
        <button type="button" className="start-btn green" onClick={() => navigate('/signin?next=/join')}>
          <MailIcon />
          Join a group
        </button>
        <p className="start-signin">
          Already have an account?{' '}
          <button type="button" className="link" onClick={() => navigate('/signin')}>
            Sign in
          </button>
        </p>
      </main>
    </div>
  )
}

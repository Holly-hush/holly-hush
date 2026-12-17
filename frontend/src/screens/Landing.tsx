import { navigate } from '../router.ts'

/** Outline gift box, as on the design's button. */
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

/** Outline envelope, as on the design's button. */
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
 * The start page, laid out on the design's 16:9 frame so every part keeps its proportions: pine corners,
 * the logo, one line, two ways in, and Santa with his own background. Both buttons go to sign in first and
 * carry on afterwards; sign in also offers creating an account.
 */
export function Landing() {
  return (
    <div className="start">
      <div className="start-frame">
        <img className="start-santa" src="/art/santa.webp" alt="" />
        <div className="start-santa-fade" aria-hidden="true" />
        <img className="start-pine top" src="/art/pine-top.webp" alt="" />
        <img className="start-pine bottom" src="/art/pine-bottom.webp" alt="" />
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
          <button type="button" className="start-btn blue" onClick={() => navigate('/signin?next=/join')}>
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
    </div>
  )
}

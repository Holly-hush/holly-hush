import { navigate } from '../router.ts'
import { artPath } from '../ui/art.ts'
import { SceneGlints } from '../ui/Glints.tsx'
import { useTheme } from '../ui/ThemeMenu.tsx'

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

/** Two outline figures, as on the design's Join button. */
function PeopleIcon() {
  return (
    <svg className="start-icon" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="16" cy="10" r="4.5" />
        <path d="M7.5 27c0-5.2 3.8-9 8.5-9s8.5 3.8 8.5 9" />
        <circle cx="6.5" cy="13" r="3" />
        <path d="M1.5 24c0-3.6 2-6 5-6.2" />
        <circle cx="25.5" cy="13" r="3" />
        <path d="M30.5 24c0-3.6-2-6-5-6.2" />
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
  const theme = useTheme()
  const scene = artPath('startScene', theme)
  return (
    <div className="start">
      <div className="start-frame">
        {theme === 'light' ? (
          <div className="start-light-scene" aria-hidden="true">
            <img className="start-scene" src={scene} alt="" />
            <div className="start-trees">
              <img className="sway sway-left" src={scene} alt="" />
              <img className="sway sway-branch" src={scene} alt="" />
              <img className="sway sway-right" src={scene} alt="" />
            </div>
            <SceneGlints src={scene} />
          </div>
        ) : (
          <>
            <img className="start-scene" src={scene} alt="" />
            <SceneGlints src={scene} />
          </>
        )}
        <main className="start-copy">
          <div className="start-ornament" aria-hidden="true">
            <span />
            <i>✦</i>
            <span />
          </div>
          <h1 className="start-logo">
            <img src={artPath('startLogo', theme)} alt="Holly Hush" />
          </h1>
          <p className="start-tag">A little Secret Santa magic.</p>
          <button type="button" className="start-btn red" onClick={() => navigate('/signin?next=/create')}>
            <GiftIcon />
            Create a group
            <span className="start-chevron" aria-hidden="true" hidden />
          </button>
          <button type="button" className="start-btn blue" onClick={() => navigate('/signin?next=/join')}>
            {theme === 'light' ? <PeopleIcon /> : <MailIcon />}
            Join a group
            <span className="start-chevron" aria-hidden="true" hidden />
          </button>
          {theme === 'light' ? (
            <div className="start-links">
              <p className="start-have">
                Already have an account?{' '}
                <button type="button" className="link" onClick={() => navigate('/signin')}>
                  Sign in
                </button>
              </p>
              <button type="button" className="start-play-btn" onClick={() => navigate('/playground')}>
                <span className="start-play-star" aria-hidden="true">✦</span>
                Just looking? Try the playground
              </button>
            </div>
          ) : (
            <>
          <p className="start-signin">
            Already have an account?{' '}
            <button type="button" className="link" onClick={() => navigate('/signin')}>
              Sign in
            </button>
          </p>
          <p className="start-play">
            <button type="button" className="start-play-btn" onClick={() => navigate('/playground')}>
              <span className="start-play-star" aria-hidden="true">✦</span>
              Just looking? Try the playground
            </button>
          </p>
            </>
          )}
        </main>
      </div>
    </div>
  )
}

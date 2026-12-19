import { navigate } from '../router.ts'
import { artPath } from '../ui/art.ts'
import { useTheme } from '../ui/ThemeMenu.tsx'

/** The first page after sign-in: what you can do, and a way back into the group this device remembers. */
export function Home({ notice, hasGroup }: { notice?: string | null; hasGroup: boolean }) {
  const theme = useTheme()
  return (
    <div className="home">
      <h1 className="home-title">Christmas spirit is real.</h1>
      <p className="home-sub">Only you can see your match until reveal day. Even the host sees only their own.</p>
      {notice && (
        <p className="message" role="status">
          {notice}
        </p>
      )}
      <div className="home-cards">
        {hasGroup && (
          <div className="hc wide" style={{ animationDelay: '0.1s' }}>
            <div className="hc-words">
              <span className="hc-title">{theme === 'light' ? 'Open my group' : 'My Secret Santa'}</span>
              <span className="hc-text">Check the draw or update your wishlist.</span>
              <button type="button" className="hc-go" onClick={() => navigate('/group')}>
                Open my group
                <span className="hc-chevron" aria-hidden="true" hidden />
              </button>
            </div>
            <img className="hc-art" src={artPath('homeOrnaments', theme)} alt="" />
          </div>
        )}
        <button type="button" className="hc hc-start" style={{ animationDelay: '0.2s' }} onClick={() => navigate('/create')}>
          <img className="hc-art" src={artPath('homeGift', theme)} alt="" />
          <span className="hc-words">
            <span className="hc-title">Start a group</span>
            <span className="hc-text">Set a date and invite your people.</span>
          </span>
          <span className="hc-chevron" aria-hidden="true" hidden />
        </button>
        <button type="button" className="hc hc-join" style={{ animationDelay: '0.3s' }} onClick={() => navigate('/join')}>
          <img className="hc-art" src={artPath('homeLetter', theme)} alt="" />
          <span className="hc-words">
            <span className="hc-title">I have an invite</span>
            <span className="hc-text">Enter your invite code.</span>
          </span>
          <span className="hc-chevron" aria-hidden="true" hidden />
        </button>
      </div>
    </div>
  )
}

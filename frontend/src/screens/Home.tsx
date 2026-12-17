import { navigate } from '../router.ts'

/** The first page after sign-in: what you can do, and a way back into the group this device remembers. */
export function Home({ notice, hasGroup }: { notice?: string | null; hasGroup: boolean }) {
  return (
    <>
      <p className="kicker">Welcome back</p>
      <h1 className="page-title">
        Draw names.
        <br />
        Keep the secret.
      </h1>
      <p className="lead">Everyone gets only their own match. No one in the app can see who has whom, not even the host.</p>
      {notice && (
        <p className="message" role="status">
          {notice}
        </p>
      )}
      <div className="choices">
        {hasGroup && (
          <button type="button" className="choice" onClick={() => navigate('/group')}>
            <span className="choice-icon" aria-hidden="true">🎄</span>
            <span className="choice-title">Open my group</span>
            <span className="choice-text">See who is in, add your wishlist and check the draw.</span>
          </button>
        )}
        <button type="button" className="choice" onClick={() => navigate('/create')}>
          <span className="choice-icon" aria-hidden="true">🎁</span>
          <span className="choice-title">Start a group</span>
          <span className="choice-text">Set a budget and a date, then invite your people.</span>
        </button>
        <button type="button" className="choice" onClick={() => navigate('/join')}>
          <span className="choice-icon" aria-hidden="true">💌</span>
          <span className="choice-title">I have an invite</span>
          <span className="choice-text">Enter the code or open the link the host sent you.</span>
        </button>
      </div>
    </>
  )
}

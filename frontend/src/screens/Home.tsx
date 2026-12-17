import { navigate } from '../router.ts'
import { KnitHem, LightString, SantaHat } from './DrawKit.tsx'
import './draw-kit.css'

/** Where a signed-in person with no group lands: start a group, or join one with a code. */
export function Home({ notice }: { notice?: string | null }) {
  return (
    <section className="dw-card shell wide">
      <LightString />
      <SantaHat className="dw-hat hat-corner" />
      <div className="hero">
        <h1>
          Draw names. <span className="mark">Keep the secret.</span>
        </h1>
        <p>Everyone gets only their own match. No one in the app can see who has whom, not even the host.</p>
      </div>
      {notice && (
        <p className="message" role="status">
          {notice}
        </p>
      )}
      <div className="choices">
        <button type="button" className="choice" onClick={() => navigate('/create')}>
          <span className="choice-title">Start a group</span>
          <span className="choice-text">Set a budget and a date, then invite your people.</span>
        </button>
        <button type="button" className="choice secondary" onClick={() => navigate('/join')}>
          <span className="choice-title">I have an invite</span>
          <span className="choice-text">Enter the code the host sent you.</span>
        </button>
      </div>
      <KnitHem />
    </section>
  )
}

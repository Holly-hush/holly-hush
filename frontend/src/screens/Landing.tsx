import { useState } from 'react'
import { navigate } from '../router.ts'
import { Modal } from '../ui/Shell.tsx'

/**
 * The signed-out start page. One screen on desktop: a slim header, then the pitch on the left and Santa on the
 * right. Creating or joining needs an account, so both buttons go to sign in first and carry on afterwards.
 */
export function Landing() {
  const [how, setHow] = useState(false)
  return (
    <div className="start">
      <header className="start-head">
        <img className="start-mark" src="/art/logo.png" alt="Holly Hush" />
        <button type="button" className="start-signin-btn" onClick={() => navigate('/signin')}>
          Sign in
        </button>
      </header>

      <div className="start-hero">
        <div className="start-art" aria-hidden="true">
          <img className="start-pine" src="/art/pine-top.webp" alt="" />
          <img className="start-santa-img" src="/art/santa-cutout.png" alt="" />
        </div>

        <main className="start-copy">
          <h1 className="start-title">
            <span>Draw names.</span>
            <em>Keep the secret.</em>
          </h1>
          <p className="start-lead">Send one link, draw names, and reveal your own match in private.</p>
          <div className="start-actions">
            <button type="button" className="hero-btn red" onClick={() => navigate('/signin?next=/create')}>
              Create a group
            </button>
            <button type="button" className="hero-btn outline" onClick={() => navigate('/signin?next=/join')}>
              Join a group
            </button>
          </div>
          <p className="start-facts">Free · No paper slips · Works on your phone</p>
          <button type="button" className="start-how" onClick={() => setHow(true)}>
            How it works <span aria-hidden="true">⌄</span>
          </button>
        </main>
      </div>

      {how && (
        <Modal title="How it works" onClose={() => setHow(false)}>
          <ol className="how-list">
            <li>Create a group and send one link to everyone.</li>
            <li>The host draws the names. Each person gets exactly one match.</li>
            <li>Everyone opens the app and reveals only their own match, in private.</li>
          </ol>
          <button type="button" className="secondary" onClick={() => setHow(false)}>
            Close
          </button>
        </Modal>
      )}
    </div>
  )
}

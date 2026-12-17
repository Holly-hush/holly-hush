import { Moon, Pines, Sleigh } from '../components/Scenery.tsx'
import { navigate } from '../router.ts'
import { KnitHem, LightString, SantaHat } from './DrawKit.tsx'
import './draw-kit.css'

const STEPS = [
  { title: 'Make a group', text: 'Name it, set a budget and pick the gift day. You are the host, and a player too.' },
  { title: 'Send one link', text: 'Share it on WhatsApp or by mail. Friends open it, sign in and join with one tap.' },
  { title: 'Add wishlists', text: 'Everyone adds up to five ideas. Only the person who draws you will ever see them.' },
  { title: 'Draw and reveal', text: 'The host runs the draw. Each person looks at their own match, and nobody else can.' },
]

const PROMISES = [
  { title: 'Nobody sees who has whom', text: 'No one in the app can see who has whom, not even the host. Your match is yours alone.' },
  { title: 'Someone drops out? We fix it', text: 'Before anyone looks, the draw is repaired with as few changes as possible.' },
  { title: 'Made for phones', text: 'One link, no app to install, and no paper slips to lose.' },
]

/** The page a signed-out visitor sees first: what the app does, how it works, and a way in. */
export function Landing() {
  const toHow = () => document.getElementById('how')?.scrollIntoView({ behavior: 'smooth' })
  return (
    <div className="landing">
      <header className="site-header">
        <span className="brand-name">Holly Hush</span>
        <button type="button" className="ghost" onClick={() => navigate('/signin')}>
          Sign in
        </button>
      </header>

      <section className="sky">
        <Moon />
        <Sleigh />
        <div className="sky-copy">
          <h1>
            Secret Santa, <span className="mark">sorted.</span>
          </h1>
          <p>Set a budget, send one link, and let everyone find out who they are gifting. Only you can see your own match.</p>
          <button type="button" className="big" onClick={() => navigate('/signin')}>
            Start a Secret Santa
          </button>
          <p className="fine">Free · No paper slips · Works on your phone</p>
          <button type="button" className="link" onClick={toHow}>
            How it works ↓
          </button>
        </div>
        <Pines />
      </section>

      <section id="how" className="band">
        <h2>How it works</h2>
        <ol className="steps">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <span className="step-no">{i + 1}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="band">
        <h2>Why it feels fair</h2>
        <ul className="promises">
          {PROMISES.map((p) => (
            <li key={p.title}>
              <h3>{p.title}</h3>
              <p>{p.text}</p>
            </li>
          ))}
        </ul>
        <div className="dw-card shell ready">
          <LightString />
          <SantaHat className="dw-hat hat-corner" />
          <h2>Ready when you are</h2>
          <p>Make a group in a minute and send one link. Your friends do the rest.</p>
          <button type="button" className="big" onClick={() => navigate('/signin')}>
            Start a Secret Santa
          </button>
          <KnitHem />
        </div>
      </section>

      <footer className="site-footer">Holly Hush · Winter Hacks 2026</footer>
    </div>
  )
}

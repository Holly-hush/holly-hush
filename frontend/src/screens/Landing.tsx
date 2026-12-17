import { navigate } from '../router.ts'
import { Logo } from '../ui/Logo.tsx'
import { ART } from '../ui/art.ts'
import { Sparkles } from '../ui/Sky.tsx'
import { useReveal } from '../ui/useReveal.ts'

const STEPS = [
  { icon: '🎄', title: 'Make a group', text: 'Name it, set a budget and pick the gift day. You are the host, and a player too.' },
  { icon: '🔗', title: 'Send one link', text: 'Share it on WhatsApp or by mail. Friends open it, sign in and join with one tap.' },
  { icon: '🎁', title: 'Add wishlists', text: 'Everyone adds up to five ideas. Only the person who draws you will ever see them.' },
  { icon: '🎅', title: 'Draw and reveal', text: 'The host runs the draw. Each person looks at their own match, and nobody else can.' },
]

const PROMISES = [
  { title: 'Nobody sees who has whom', text: 'No one in the app can see who has whom, not even the host. Your match is yours alone.' },
  { title: 'Someone drops out? We fix it', text: 'Before anyone looks, the draw is repaired with as few changes as possible.' },
  { title: 'Made for your phone', text: 'One link, no app to install, and no paper slips to lose.' },
]

/** The page a signed-out visitor sees first: what the app does, how it works, and a way in. */
export function Landing() {
  const ref = useReveal<HTMLDivElement>()
  const toHow = () => document.getElementById('how')?.scrollIntoView({ behavior: 'smooth' })
  return (
    <div className="public" ref={ref}>
      <header className="site-header">
        <Logo />
        <button type="button" className="ghost secondary" onClick={() => navigate('/signin')}>
          Sign in
        </button>
      </header>

      <section className="hero">
        <div>
          <p className="kicker">Secret Santa, sorted</p>
          <h1>
            Draw names.
            <span className="mark">Keep the secret.</span>
          </h1>
          <p className="lead">Set a budget, send one link, and let everyone find out who they are gifting. Only you can see your own match.</p>
          <div className="hero-actions">
            <button type="button" className="big" onClick={() => navigate('/signin')}>
              🎅 Start a Secret Santa
            </button>
            <button type="button" className="link" onClick={toHow}>
              How it works ↓
            </button>
          </div>
          <p className="fine">Free · No paper slips · Works on your phone</p>
        </div>
        <figure className="frame">
          <div className="inner">
            <img src={ART.sleigh} alt="Santa's sleigh flying over a snowy village, a glowing trail rising from an open gift" />
            <Sparkles count={22} />
          </div>
        </figure>
      </section>

      <section id="how" className="band">
        <h2>How it works</h2>
        <ol className="steps">
          {STEPS.map((s, i) => (
            <li key={s.title} className="rise">
              <span className="step-no">{i + 1}</span>
              <span className="step-emoji" aria-hidden="true">{s.icon}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="band">
        <div className="fair">
          <figure className="frame square rise">
            <div className="inner">
              <img src={ART.santa} alt="Santa with a finger to his lips, a sack of gifts over his shoulder" />
            </div>
          </figure>
          <div>
            <h2 style={{ textAlign: 'left' }}>Why it feels fair</h2>
            <ul className="promises">
              {PROMISES.map((p) => (
                <li key={p.title} className="rise">
                  <h3>{p.title}</h3>
                  <p>{p.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="cta rise">
          <div>
            <h2>Ready when you are</h2>
            <p className="lead">Make a group in a minute and send one link. Your friends do the rest.</p>
            <button type="button" className="big" onClick={() => navigate('/signin')}>
              🎁 Start a Secret Santa
            </button>
          </div>
          <img src={ART.train} alt="" />
        </div>
      </section>

      <footer className="site-footer">Holly Hush · Winter Hacks 2026</footer>
    </div>
  )
}

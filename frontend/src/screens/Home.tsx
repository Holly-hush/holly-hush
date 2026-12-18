import { navigate } from '../router.ts'

/** The first page after sign-in: what you can do, and a way back into the group this device remembers. */
export function Home({ notice, hasGroup }: { notice?: string | null; hasGroup: boolean }) {
  const ways = [
    ...(hasGroup
      ? [{ icon: '/art/nav/groups.png', title: 'Open my group', text: 'See who is in, add your wishlist and check the draw.', path: '/group' }]
      : []),
    { icon: '/art/nav/start.png', title: 'Start a group', text: 'Set a budget and a date, then invite your people.', path: '/create' },
    { icon: '/art/nav/join.png', title: 'I have an invite', text: 'Enter the code or open the link the host sent you.', path: '/join' },
  ]
  return (
    <div className="home">
      <p className="home-kicker">Welcome back</p>
      <h1 className="scene-title">Ready when you are</h1>
      <p className="scene-lead">Everyone gets only their own match. No one else can see it, not even the host, until reveal day, when the whole group sees the pairs together.</p>
      {notice && (
        <p className="message" role="status">
          {notice}
        </p>
      )}
      <div className="ways">
        {ways.map((w, i) => (
          <button key={w.title} type="button" className="way" style={{ animationDelay: `${0.15 + i * 0.1}s` }} onClick={() => navigate(w.path)}>
            <span className="way-icon" aria-hidden="true">
              <img src={w.icon} alt="" />
            </span>
            <span className="way-words">
              <span className="way-title">{w.title}</span>
              <span className="way-text">{w.text}</span>
            </span>
            <span className="way-arrow" aria-hidden="true">
              →
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

import type { Api } from '../api/client.ts'
import { apiMessage } from '../api/errors.ts'
import { navigate } from '../router.ts'
import { formatRupees, formatShortDate } from '../share.ts'
import { CalendarIcon, CoinsIcon, HollySprig } from '../ui/Ornaments.tsx'
import { useGroup } from '../useGroup.ts'

const BADGE = { OPEN: 'Open', DRAWN: 'Drawn', LOCKED: 'Locked' } as const

function GroupCard({ api, groupId }: { api: Api; groupId: string }) {
  const { status, error, reload } = useGroup(api, groupId)
  if (!status) {
    return (
      <section className="card">
        {error ? (
          <>
            <p className="message error" role="alert">{apiMessage(error)}</p>
            <div className="actions">
              <button type="button" onClick={() => void reload()}>Try again</button>
            </div>
          </>
        ) : (
          <p className="muted">Loading your group…</p>
        )}
      </section>
    )
  }
  return (
    <section className="gp-card gp-groupcard">
      <HollySprig />
      <h2>
        <img className="gp-bauble" src="/art/baubles/red.png" alt="" />
        {status.name}
        <span className={`gp-badge ${status.state.toLowerCase()}`}>{BADGE[status.state]}</span>
      </h2>
      <p className="gp-meta">
        <span>
          {status.memberCount} {status.memberCount === 1 ? 'member' : 'members'}
        </span>
        <span className="gp-sep" aria-hidden="true" />
        <span>
          <CoinsIcon /> {formatRupees(status.budgetInr)}
        </span>
        <span className="gp-sep" aria-hidden="true" />
        <span>
          <CalendarIcon /> {formatShortDate(status.exchangeDate)}
        </span>
        {status.me.role === 'HOST' && <span className="gp-host">Host</span>}
      </p>
      <button type="button" className="gp-cta" onClick={() => navigate('/group')}>
        Open group
      </button>
    </section>
  )
}

/** The groups this device knows about. There is no "list my groups" route yet, so it shows the one it remembers. */
export function MyGroups({ api, groupId }: { api: Api; groupId: string | null }) {
  return (
    <>
      <p className="kicker">Your circle</p>
      <h1 className="page-title">My groups</h1>
      {groupId ? (
        <>
          <GroupCard api={api} groupId={groupId} />
          <p className="muted">Groups you joined on another device appear here once you open their invite on this one.</p>
        </>
      ) : (
        <section className="card empty">
          <span className="big-emoji" aria-hidden="true">⛄</span>
          <h2 style={{ marginBottom: 0 }}>No groups yet</h2>
          <p className="muted">Start one for your friends, or join with the invite someone sent you.</p>
          <div className="actions">
            <button type="button" onClick={() => navigate('/create')}>🎁 Start a group</button>
            <button type="button" className="secondary" onClick={() => navigate('/join')}>💌 I have an invite</button>
          </div>
        </section>
      )}
    </>
  )
}

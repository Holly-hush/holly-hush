import { useEffect, useState } from 'react'
import { ApiError, apiMessage } from '../api/errors.ts'
import type { Api } from '../api/client.ts'
import { goneNotice, groupView, leaveWarning } from '../groupView.ts'
import { formatDate, formatRupees } from '../share.ts'
import { useGroup } from '../useGroup.ts'
import { navigate } from '../router.ts'
import { InvitePanel } from './InvitePanel.tsx'
import { Wishlist } from './Wishlist.tsx'
import { KnitHem, LightString } from './DrawKit.tsx'
import { OtherGroups } from './OtherGroups.tsx'
import './draw-kit.css'

const STATE_TEXT = {
  OPEN: { badge: 'Open', text: 'People can still join and add wishlists. The host will run the draw when everyone is in.' },
  DRAWN: { badge: 'Drawn', text: 'The draw is done. Your match is ready, and the reveal screen comes in the next update.' },
  LOCKED: { badge: 'Locked', text: 'Names have been revealed, so nobody can be removed now.' },
} as const

/** The group as a member sees it: details, who is in, my own wishlist, and leaving. */
export function GroupPage({
  api,
  groupId,
  otherGroupIds,
  onGone,
  onSwitch,
}: {
  api: Api
  groupId: string
  otherGroupIds: string[]
  onGone: (notice?: string) => void
  onSwitch: (groupId: string) => void
}) {
  const { status, error, reload } = useGroup(api, groupId)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [confirmForget, setConfirmForget] = useState(false)
  const [leaveError, setLeaveError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // The group is gone for this person (not a member any more, or it does not exist): forget it on this device.
  const gone = error !== null && (error.code === 'NOT_A_MEMBER' || error.code === 'NOT_FOUND')
  useEffect(() => {
    if (gone) onGone(goneNotice(error?.code))
  }, [gone, error, onGone])

  if (!status) {
    return (
      <section className="dw-card shell">
        {error && !gone ? (
          <>
            <p className="message error" role="alert">{apiMessage(error)}</p>
            <button type="button" onClick={() => void reload()}>Try again</button>
          </>
        ) : (
          <p className="muted">Loading your group…</p>
        )}
      </section>
    )
  }

  const info = STATE_TEXT[status.state]
  const view = groupView(status)

  async function leave() {
    if (!status) return
    setBusy(true)
    setLeaveError(null)
    try {
      await api.removeMember(groupId, status.me.memberId, { expectedVersion: status.version })
      onGone('You left the group.')
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : new ApiError(0, 'UNKNOWN')
      setLeaveError(apiMessage(apiErr))
      if (apiErr.code === 'VERSION_CONFLICT') await reload()
      setConfirmLeave(false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="group-grid">
      <div className="col">
      <section className="dw-card shell group-head">
        <LightString />
        <div className="head-row">
          <h2>{status.name}</h2>
          <span className={`badge ${status.state.toLowerCase()}`}>{info.badge}</span>
        </div>
        <p className="facts">
          <span>{formatRupees(status.budgetInr)} budget</span>
          <span>Gifts on {formatDate(status.exchangeDate)}</span>
        </p>
        <p>{info.text}</p>
        {status.me.matchUpdated && (
          <p className="message" role="status">
            Someone left and the draw was adjusted. Your match changed, so check it when you reveal.
          </p>
        )}
        {view.canInvite && (
          <p className="note">You are the host. Use "Invite friends" below to bring people in. The draw and the exclusions are coming in the next update.</p>
        )}
        <KnitHem />
      </section>

      {view.canInvite && (
        <InvitePanel api={api} groupId={groupId} details={{ name: status.name, budgetInr: status.budgetInr, exchangeDate: status.exchangeDate }} />
      )}

      <section className="dw-card shell">
        <h2>Who is in ({status.memberCount})</h2>
        <ul className="members">
          {status.members.map((m) => (
            <li key={m.memberId}>
              <span className="avatar" aria-hidden="true">{[...m.displayName][0]?.toUpperCase()}</span>
              <span className="who">
                {m.displayName}
                {m.memberId === status.me.memberId && <em> (you)</em>}
              </span>
              <span className={m.hasWishlist ? 'tick yes' : 'tick'}>{m.hasWishlist ? 'Wishlist added' : 'No wishlist yet'}</span>
            </li>
          ))}
        </ul>
      </section>

      </div>
      <div className="col">
      <Wishlist api={api} groupId={groupId} editable={view.canEditWishlist} onSaved={() => void reload()} />

      <section className="dw-card shell">
        <h2>Leave this group</h2>
        {view.leave === 'host' ? (
          <p className="muted">The host cannot leave their own group.</p>
        ) : view.leave === 'locked' ? (
          <p className="muted">Names have been revealed, so nobody can leave now.</p>
        ) : confirmLeave ? (
          <>
            <p>{leaveWarning(status.name, status.state)}</p>
            <div className="actions">
              <button type="button" className="danger" onClick={leave} disabled={busy}>
                {busy ? 'Leaving…' : 'Yes, leave'}
              </button>
              <button type="button" className="secondary" onClick={() => setConfirmLeave(false)} disabled={busy}>
                Stay
              </button>
            </div>
          </>
        ) : (
          <button type="button" className="secondary" onClick={() => setConfirmLeave(true)}>
            Leave group
          </button>
        )}
        {leaveError && (
          <p className="message error" role="alert">
            {leaveError}
          </p>
        )}
      </section>

      </div>
      </div>

      <OtherGroups api={api} ids={otherGroupIds} onSwitch={onSwitch} />

      <p className="switch center">
        <button type="button" className="link" onClick={() => navigate('/create')}>
          Start another group
        </button>
        {' · '}
        <button type="button" className="link" onClick={() => navigate('/join')}>
          Join with an invite
        </button>
        {' · '}
        {confirmForget ? (
          <span>
            Forget "{status.name}" here? You will need a new invite to get back.{' '}
            <button type="button" className="link" onClick={() => onGone()}>
              Yes, forget it
            </button>{' '}
            <button type="button" className="link" onClick={() => setConfirmForget(false)}>
              Keep it
            </button>
          </span>
        ) : (
          <button type="button" className="link" onClick={() => setConfirmForget(true)}>
            Forget this group on this device
          </button>
        )}
      </p>
    </>
  )
}

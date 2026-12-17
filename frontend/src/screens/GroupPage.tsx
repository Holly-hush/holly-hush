import { useEffect, useMemo, useState } from 'react'
import { ApiError, apiMessage } from '../api/errors.ts'
import type { Api } from '../api/client.ts'
import { goneNotice, groupView, leaveWarning } from '../groupView.ts'
import { formatDate, formatRupees } from '../share.ts'
import { useGroup } from '../useGroup.ts'
import { navigate } from '../router.ts'
import { animalsFor } from '../ui/avatars.ts'
import { Modal } from '../ui/Shell.tsx'
import { InvitePanel } from './InvitePanel.tsx'
import { Wishlist } from './Wishlist.tsx'

const STATE = {
  OPEN: { badge: 'Open', icon: '❄', text: 'Waiting for the host to draw' },
  DRAWN: { badge: 'Drawn', icon: '🎁', text: 'The draw is done. Your match is ready.' },
  LOCKED: { badge: 'Locked', icon: '🔒', text: 'Names have been revealed, so nobody can be removed now.' },
} as const

/** The group as a member sees it: details, who is in, my own wishlist, and leaving. */
export function GroupPage({
  api,
  groupId,
  onGone,
  onState,
}: {
  api: Api
  groupId: string
  onGone: (notice?: string) => void
  onState?: (state: 'OPEN' | 'DRAWN' | 'LOCKED' | null) => void
}) {
  const { status, error, reload } = useGroup(api, groupId)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [leaveError, setLeaveError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const animals = useMemo(() => animalsFor((status?.members ?? []).map((m) => m.displayName)), [status?.members])

  // The group is gone for this person (not a member any more, or it does not exist): forget it on this device.
  const gone = error !== null && (error.code === 'NOT_A_MEMBER' || error.code === 'NOT_FOUND')
  useEffect(() => {
    if (gone) onGone(goneNotice(error?.code))
  }, [gone, error, onGone])
  useEffect(() => {
    onState?.(status?.state ?? null)
  }, [status?.state, onState])

  if (!status) {
    return (
      <section className="card">
        {error && !gone ? (
          <>
            <p className="message error" role="alert">{apiMessage(error)}</p>
            <div className="actions">
              <button type="button" onClick={() => void reload()}>Try again</button>
            </div>
          </>
        ) : (
          <p className="muted">Loading group…</p>
        )}
      </section>
    )
  }

  const info = STATE[status.state]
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
      <button type="button" className="back" onClick={() => navigate('/groups')}>
        ← My groups
      </button>
      <h1 className="page-title">{status.name}</h1>
      <p className="chips-row">
        <span>🪙 {formatRupees(status.budgetInr)} budget</span>
        <span className="sep" aria-hidden="true" />
        <span>📅 {formatDate(status.exchangeDate)}</span>
        <span className="sep" aria-hidden="true" />
        <span className={`badge ${status.state.toLowerCase()}`}>{info.badge}</span>
      </p>

      <p className="banner" role="status">
        <span className="snow-i" aria-hidden="true">{info.icon}</span>
        {info.text}
      </p>
      {status.me.matchUpdated && (
        <p className="message" role="status" style={{ marginBottom: 22 }}>
          Your match was updated after someone left. Check it when you reveal.
        </p>
      )}

      <div className="grid-2">
        <section className="card">
          <h2>Who is in ({status.memberCount})</h2>
          <ul className="members">
            {status.members.map((m, i) => (
              <li key={m.memberId} style={{ animationDelay: `${i * 0.08}s` }}>
                <span className="avatar" aria-hidden="true">{animals[i]}</span>
                <span className="who">
                  {m.displayName}
                  {m.memberId === status.me.memberId && <em> (you)</em>}
                  {m.memberId === status.me.memberId && status.me.role === 'HOST' && <span className="tag">Host</span>}
                </span>
                <span className={m.hasWishlist ? 'tick yes' : 'tick'}>{m.hasWishlist ? 'Wishlist added' : ''}</span>
              </li>
            ))}
          </ul>
        </section>
        <Wishlist api={api} groupId={groupId} editable={view.canEditWishlist} onSaved={() => void reload()} />
      </div>

      {view.canInvite && (
        <InvitePanel api={api} groupId={groupId} details={{ name: status.name, budgetInr: status.budgetInr, exchangeDate: status.exchangeDate }} />
      )}

      <section className="card">
        <h2>Leave this group</h2>
        {view.leave === 'host' ? (
          <p className="muted">The host cannot leave their own group.</p>
        ) : view.leave === 'locked' ? (
          <p className="muted">Names have been revealed, so nobody can leave now.</p>
        ) : (
          <button type="button" className="secondary danger" onClick={() => setConfirmLeave(true)}>
            Leave this group
          </button>
        )}
        {leaveError && (
          <p className="message error" role="alert" style={{ marginTop: 12 }}>
            {leaveError}
          </p>
        )}
      </section>

      <p className="switch">
        <button type="button" className="link" onClick={() => onGone()}>
          Forget this group on this device
        </button>
      </p>

      {confirmLeave && (
        <Modal title="Leave this group?" icon="🚪" onClose={() => !busy && setConfirmLeave(false)}>
          <p>{leaveWarning(status.name, status.state)}</p>
          <div className="actions">
            <button type="button" className="secondary" autoFocus onClick={() => setConfirmLeave(false)} disabled={busy}>
              Cancel
            </button>
            <button type="button" onClick={leave} disabled={busy}>
              {busy ? 'Leaving…' : 'Leave'}
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}

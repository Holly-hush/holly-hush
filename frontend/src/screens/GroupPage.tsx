import type { Member, RepairCounts } from '@holly-hush/shared'
import { useEffect, useState } from 'react'
import { ApiError, apiMessage } from '../api/errors.ts'
import type { Api } from '../api/client.ts'
import { goneNotice, groupView, leaveWarning } from '../groupView.ts'
import { formatRupees, formatShortDate } from '../share.ts'
import { useGroup } from '../useGroup.ts'
import { navigate } from '../router.ts'
import { CalendarIcon, CheckBadge, CoinsIcon, HollyBranch, HollyFlourish } from '../ui/Ornaments.tsx'
import { Modal } from '../ui/Shell.tsx'
import { InvitePanel } from './InvitePanel.tsx'
import { Wishlist } from './Wishlist.tsx'

const STATE = {
  OPEN: { badge: 'Open', icon: '❄', text: 'Waiting for the host to draw' },
  DRAWN: { badge: 'Drawn', icon: '🎁', text: 'The draw is done. Your match is ready.' },
  LOCKED: { badge: 'Locked', icon: '🔒', text: 'Names have been revealed, so nobody can be removed now.' },
} as const

/** Each person gets an ornament, in the order the group lists them. */
const BAUBLES = ['gold', 'red', 'green', 'cream'] as const

/** What the host is told before removing someone. After the draw nobody can join, so it cannot be undone. */
function removeWarning(name: string, groupName: string, state: 'OPEN' | 'DRAWN' | 'LOCKED'): string {
  return state === 'OPEN'
    ? `${name} will leave "${groupName}". They need a new invite to come back.`
    : `${name} will leave "${groupName}". The draw is repaired with the fewest changes, and only the people whose match changes are told, privately. Nobody can join after the draw, so this cannot be undone.`
}

/** The group as a member sees it: details, who is in, the draw or my wishlist, and leaving. The host can also remove people. */
export function GroupPage({
  api,
  groupId,
  onGone,
  onState,
  onHost,
}: {
  api: Api
  groupId: string
  onGone: (notice?: string) => void
  onState?: (state: 'OPEN' | 'DRAWN' | 'LOCKED' | null) => void
  onHost?: (isHost: boolean) => void
}) {
  const { status, error, reload } = useGroup(api, groupId)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [leaveError, setLeaveError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [removing, setRemoving] = useState<Member | null>(null)
  const [removeError, setRemoveError] = useState<string | null>(null)
  const [removed, setRemoved] = useState<{ name: string; repair?: RepairCounts } | null>(null)

  // The group is gone for this person (not a member any more, or it does not exist): forget it on this device.
  const gone = error !== null && (error.code === 'NOT_A_MEMBER' || error.code === 'NOT_FOUND')
  useEffect(() => {
    if (gone) onGone(goneNotice(error?.code))
  }, [gone, error, onGone])
  useEffect(() => {
    onState?.(status?.state ?? null)
  }, [status?.state, onState])
  useEffect(() => {
    if (status) onHost?.(status.me.role === 'HOST')
  }, [status, onHost])

  if (!status) {
    return (
      <section className="gp-card gp-solo">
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
  const isHost = status.me.role === 'HOST'
  const canRemove = isHost && status.state !== 'LOCKED'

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

  // The answer holds counts only: who changed is never shown, not even to the host.
  async function removeOther() {
    if (!status || !removing) return
    setBusy(true)
    setRemoveError(null)
    setRemoved(null)
    try {
      const res = await api.removeMember(groupId, removing.memberId, { expectedVersion: status.version })
      setRemoved(res.repair ? { name: removing.displayName, repair: { changed: res.repair.changed, preserved: res.repair.preserved } } : { name: removing.displayName })
      await reload()
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : new ApiError(0, 'UNKNOWN')
      setRemoveError(apiMessage(apiErr))
      if (apiErr.code === 'VERSION_CONFLICT') await reload()
    } finally {
      setBusy(false)
      setRemoving(null)
    }
  }

  return (
    <div className="gp">
      <nav className="gp-crumbs" aria-label="Breadcrumb">
        <button type="button" className="crumb" onClick={() => navigate('/groups')}>
          <span aria-hidden="true">←</span> <u>My groups</u>
        </button>
        {isHost && (
          <button type="button" className="crumb crumb-side" onClick={() => navigate('/dashboard')}>
            <u>Host dashboard</u>
          </button>
        )}
      </nav>
      <div className="gp-head">
        <h1 className="gp-title">{status.name}</h1>
        <span className={`gp-badge ${status.state.toLowerCase()}`}>{info.badge}</span>
      </div>
      <p className="gp-meta">
        <span>
          <CoinsIcon /> {formatRupees(status.budgetInr)} budget
        </span>
        <span className="gp-sep" aria-hidden="true" />
        <span>
          <CalendarIcon /> {formatShortDate(status.exchangeDate)}
        </span>
      </p>

      <p className="gp-banner" role="status">
        <HollyBranch side="left" id="gbl" />
        <HollyBranch side="right" id="gbr" />
        {removed?.repair ? (
          <>
            <CheckBadge />
            <span>
              Repaired: {removed.repair.changed} changed, {removed.repair.preserved} kept
            </span>
          </>
        ) : removed ? (
          <>
            <CheckBadge />
            <span>{removed.name} was removed.</span>
          </>
        ) : (
          <>
            <span className="gp-banner-icon" aria-hidden="true">{info.icon}</span>
            <span>{info.text}</span>
          </>
        )}
      </p>
      {status.me.matchUpdated && (
        <p className="gp-note" role="status">
          Your match was updated after someone left. Check it when you reveal.
        </p>
      )}

      <div className="gp-cards">
        <section className="gp-card gp-members">
          <HollyBranch side="right" id="gm" />
          <h2>Members ({status.memberCount})</h2>
          <HollyFlourish id="gmf" />
          <ul>
            {status.members.map((m, i) => {
              const me = m.memberId === status.me.memberId
              return (
                <li key={m.memberId} style={{ animationDelay: `${i * 0.08}s` }}>
                  <img className="gp-bauble" src={`/art/baubles/${BAUBLES[i % BAUBLES.length]}.png`} alt="" />
                  <span className="gp-name">
                    {m.displayName}
                    {me && ' (you)'}
                    {status.state === 'OPEN' && <small className={m.hasWishlist ? 'yes' : ''}>{m.hasWishlist ? 'Wishlist added' : 'No wishlist yet'}</small>}
                  </span>
                  {me && isHost ? (
                    <span className="gp-host">Host</span>
                  ) : canRemove && !me ? (
                    <button type="button" className="gp-remove" onClick={() => setRemoving(m)} aria-label={`Remove ${m.displayName}`}>
                      Remove
                    </button>
                  ) : null}
                </li>
              )
            })}
          </ul>
          {removeError && (
            <p className="message error" role="alert">
              {removeError}
            </p>
          )}
        </section>

        {status.state === 'OPEN' ? (
          <Wishlist api={api} groupId={groupId} editable={view.canEditWishlist} onSaved={() => void reload()} />
        ) : (
          <section className="gp-card gp-draw">
            <h2>{status.state === 'DRAWN' ? 'The draw is done' : 'Names are revealed'}</h2>
            <HollyFlourish id="gd" />
            <p>{status.state === 'DRAWN' ? 'Everyone’s match stays private until reveal day.' : 'Your match stays private to you until reveal day.'}</p>
            <button type="button" className="gp-cta" onClick={() => navigate('/reveal')}>
              {status.state === 'DRAWN' ? 'Reveal my match' : 'See my match'}
            </button>
            <button type="button" className="link gp-check" onClick={() => navigate('/integrity')}>
              Check the draw
            </button>
          </section>
        )}
      </div>

      {view.canInvite && (
        <InvitePanel api={api} groupId={groupId} details={{ name: status.name, budgetInr: status.budgetInr, exchangeDate: status.exchangeDate }} />
      )}

      <div className="gp-cards gp-more">
        {status.state !== 'OPEN' && <Wishlist api={api} groupId={groupId} editable={false} onSaved={() => void reload()} />}
        <section className="gp-card gp-leave">
          <h2>Leave this group</h2>
          <HollyFlourish id="glf" />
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
          <button type="button" className="link" onClick={() => onGone()}>
            Forget this group on this device
          </button>
        </section>
      </div>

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
      {removing && (
        <Modal title={`Remove ${removing.displayName}?`} icon="🎄" onClose={() => !busy && setRemoving(null)}>
          <p>{removeWarning(removing.displayName, status.name, status.state)}</p>
          <div className="actions">
            <button type="button" className="secondary" autoFocus onClick={() => setRemoving(null)} disabled={busy}>
              Cancel
            </button>
            <button type="button" onClick={removeOther} disabled={busy}>
              {busy ? 'Removing…' : 'Remove'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

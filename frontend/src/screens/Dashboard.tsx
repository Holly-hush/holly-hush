import { isCharacterId, type GroupStatus, type Member } from '@holly-hush/shared'
import { useEffect, useReducer, useRef, useState } from 'react'
import type { Api } from '../api/client.ts'
import { ApiError, apiMessage } from '../api/errors.ts'
import {
  blockedNames,
  describeDrawBlocker,
  describeRepair,
  drawBlocker,
  drawBody,
  drawReducer,
  removeBlocker,
  removeBody,
  removeReducer,
} from '../dashboard.ts'
import { goneNotice, groupView, leaveWarning } from '../groupView.ts'
import { formatRupees, formatShortDate } from '../share.ts'
import { navigate } from '../router.ts'
import { useGroup } from '../useGroup.ts'
import { CalendarIcon, CheckBadge, CoinsIcon, FrostSprig, HollyFlourish, HollySprig } from '../ui/Ornaments.tsx'
import { Modal } from '../ui/Shell.tsx'
import { CHARACTER_PICTURE } from '../ui/Characters.tsx'
import { InviteShare } from './InviteShare.tsx'
import { Wishlist } from './Wishlist.tsx'

const BAUBLES = ['gold', 'red', 'green', 'cream'] as const

const HINT = {
  OPEN: 'Invite your people, then draw the names.',
  DRAWN: 'The names are drawn. Nobody has looked yet, so you can still remove a dropout.',
  LOCKED: 'Gifts are being opened, so nobody can be removed now.',
} as const
const MEMBER_HINT = {
  OPEN: 'Waiting for the host to draw.',
  DRAWN: 'The draw is done. Your match is ready.',
  LOCKED: 'Names have been revealed, so nobody can be removed now.',
} as const
const BADGE = { OPEN: 'Open', DRAWN: 'Drawn', LOCKED: 'Locked' } as const

/**
 * The one page for a group, for the host and for members. Everyone sees who is in, their own wishlist, the draw step and leaving.
 * The host also gets a new invite, the exclusions, the draw and removing people. Nobody sees a pairing: the draw and the removal
 * answer with a version and counts only.
 */
export function Dashboard({
  api,
  groupId,
  onGone,
  onState,
  onHost,
}: {
  api: Api
  groupId: string
  onGone: (notice?: string) => void
  onState: (s: GroupStatus['state'] | null) => void
  onHost: (isHost: boolean) => void
}) {
  const { status, error, reload } = useGroup(api, groupId)
  // The group is gone for this person (not a member any more, or it does not exist): forget it on this device.
  const gone = error !== null && (error.code === 'NOT_A_MEMBER' || error.code === 'NOT_FOUND')
  useEffect(() => {
    if (gone) onGone(goneNotice(error?.code))
  }, [gone, error, onGone])
  useEffect(() => {
    onState(status?.state ?? null)
  }, [status?.state, onState])
  useEffect(() => {
    if (status) onHost(status.me.role === 'HOST')
  }, [status, onHost])

  const crumb = (
    <nav className="gp-crumbs" aria-label="Breadcrumb">
      <button type="button" className="crumb" onClick={() => navigate('/groups')}>
        <span aria-hidden="true">←</span> <u>My groups</u>
      </button>
    </nav>
  )
  if (!status) {
    return (
      <div className="gp">
        {crumb}
        {error && !gone ? (
          <>
            <p className="message error" role="alert">
              {apiMessage(error)}
            </p>
            <div className="actions">
              <button type="button" onClick={() => void reload()}>
                Try again
              </button>
            </div>
          </>
        ) : (
          <p className="muted" role="status">
            Loading group…
          </p>
        )}
      </div>
    )
  }
  return <Body api={api} status={status} reload={reload} crumb={crumb} onGone={onGone} />
}

function Body({ api, status, reload, crumb, onGone }: { api: Api; status: GroupStatus; reload: () => Promise<void>; crumb: React.ReactNode; onGone: (notice?: string) => void }) {
  const [draw, sendDraw] = useReducer(drawReducer, { kind: 'idle' })
  const [remove, sendRemove] = useReducer(removeReducer, { kind: 'idle' })
  const [invite, setInvite] = useState<{ phase: 'idle' | 'working' | 'shown' | 'error'; code?: string }>({ phase: 'idle' })
  const [result, setResult] = useState<string | null>(null)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [leaveError, setLeaveError] = useState<string | null>(null)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const blocker = drawBlocker(status)
  const blockedCount = status.blocks?.length ?? 0
  const isHost = status.me.role === 'HOST'
  const view = groupView(status)
  const canRemove = isHost && status.state !== 'LOCKED'
  const picked = remove.kind === 'confirm' || remove.kind === 'working' || remove.kind === 'error' ? status.members.find((m) => m.memberId === remove.memberId) : undefined

  async function runDraw() {
    sendDraw({ type: 'go' })
    try {
      await api.draw(status.groupId, drawBody(status.version))
      if (!alive.current) return
      sendDraw({ type: 'done' })
      await reload()
    } catch (err) {
      if (!alive.current) return
      const e = err instanceof ApiError ? err : new ApiError(0, 'UNKNOWN')
      sendDraw({ type: 'failed', status: e.status, code: e.code, blockedMemberIds: [...e.blockedMemberIds] })
      if (e.code === 'VERSION_CONFLICT' || e.code === 'WRONG_STATE') await reload()
    }
  }

  async function runRemove(member: Member) {
    sendRemove({ type: 'go' })
    try {
      const answer = await api.removeMember(status.groupId, member.memberId, removeBody(status.version))
      if (!alive.current) return
      sendRemove(answer.repair ? { type: 'done', name: member.displayName, counts: answer.repair } : { type: 'done', name: member.displayName })
      setResult(answer.repair ? `${member.displayName} is out. ${describeRepair(answer.repair)}` : `${member.displayName} was removed.`)
      sendRemove({ type: 'dismiss' })
      await reload()
    } catch (err) {
      if (!alive.current) return
      const e = err instanceof ApiError ? err : new ApiError(0, 'UNKNOWN')
      sendRemove({ type: 'failed', status: e.status, code: e.code })
      if (e.code === 'VERSION_CONFLICT' || e.code === 'LOCKED' || e.code === 'WRONG_STATE') await reload()
    }
  }

  async function leave() {
    setLeaving(true)
    setLeaveError(null)
    try {
      await api.removeMember(status.groupId, status.me.memberId, { expectedVersion: status.version })
      onGone('You left the group.')
    } catch (err) {
      if (!alive.current) return
      const e = err instanceof ApiError ? err : new ApiError(0, 'UNKNOWN')
      setLeaveError(apiMessage(e))
      setConfirmLeave(false)
      if (e.code === 'VERSION_CONFLICT') await reload()
    } finally {
      if (alive.current) setLeaving(false)
    }
  }

  async function makeInvite() {
    setInvite({ phase: 'working' })
    try {
      const made = await api.createInvite(status.groupId)
      if (alive.current) setInvite({ phase: 'shown', code: made.inviteCode })
    } catch {
      if (alive.current) setInvite({ phase: 'error' })
    }
  }

  const working = draw.kind === 'working' || remove.kind === 'working'

  return (
    <div className="gp hd" aria-busy={working}>
      {crumb}
      <div className="gp-head">
        <h1 className="gp-title">{status.name}</h1>
        <span className={`gp-badge ${status.state.toLowerCase()}`}>{BADGE[status.state]}</span>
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
        <FrostSprig side="left" />
        <FrostSprig side="right" />
        {result ? (
          <>
            <CheckBadge />
            <span>{result}</span>
          </>
        ) : (
          <>
            <span className="gp-banner-icon" aria-hidden="true">{status.state === 'OPEN' ? '❄' : status.state === 'DRAWN' ? '🎁' : '🔒'}</span>
            <span>{isHost ? HINT[status.state] : MEMBER_HINT[status.state]}</span>
          </>
        )}
      </p>
      {status.me.matchUpdated && (
        <p className="gp-note" role="status">
          Your match was updated after someone left. Check it when you reveal.
        </p>
      )}

      <div className="gp-cards hd-cards">
        <div className="hd-main">
        <section className="gp-card gp-members">
          <HollySprig />
          <h2>Members ({status.memberCount})</h2>
          <ul>
            {status.members.map((m, i) => {
              const me = m.memberId === status.me.memberId
              const off = removeBlocker(status, m.memberId)
              return (
                <li key={m.memberId} style={{ animationDelay: `${i * 0.08}s` }}>
                  {m.character && isCharacterId(m.character) ? (
                    <img className="gp-bauble gp-chosen" src={CHARACTER_PICTURE(m.character)} alt="" />
                  ) : (
                    <img className="gp-bauble" src={`/art/baubles/${BAUBLES[i % BAUBLES.length]}.png`} alt="" />
                  )}
                  <span className="gp-name">
                    {m.displayName}
                    {me && ' (you)'}
                    {status.state === 'OPEN' && <small className={m.hasWishlist ? 'yes' : ''}>{m.hasWishlist ? 'Wishlist added' : 'No wishlist yet'}</small>}
                  </span>
                  {me && isHost ? (
                    <span className="gp-host">Host</span>
                  ) : canRemove && !me ? (
                    <button type="button" className="gp-remove" disabled={off !== null || working} aria-label={`Remove ${m.displayName}`} onClick={() => sendRemove({ type: 'ask', memberId: m.memberId })}>
                      Remove
                    </button>
                  ) : null}
                </li>
              )
            })}
          </ul>
        </section>
        {isHost && status.state === 'OPEN' && (
          <section className="gp-card hd-invite">
            <h2>Need to invite someone?</h2>
            <button type="button" className="hd-pill" disabled={invite.phase === 'working'} onClick={() => void makeInvite()}>
              {invite.phase === 'working' ? 'Making…' : 'New invite'}
            </button>
            {invite.phase === 'error' && (
              <p className="message error" role="alert">
                We could not make a new invite. Please try again.
              </p>
            )}
          </section>
        )}
        <section className="gp-card gp-leave hd-leave">
          <h2>Leave this group</h2>
          <HollyFlourish id="hlf" />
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
            <p className="message error" role="alert">
              {leaveError}
            </p>
          )}
          <button type="button" className="link" onClick={() => onGone()}>
            Forget this group on this device
          </button>
        </section>
        </div>

        <div className="hd-side">
          <section className="gp-card gp-draw hd-draw">
            <h2>Secret Santa draw</h2>
            <p>{status.state === 'OPEN' ? (isHost ? 'Matches stay private until reveal day.' : 'Waiting for the host. Matches stay private until reveal day.') : status.state === 'DRAWN' ? 'The names are drawn. Matches stay private until reveal day.' : 'Names are revealed, and the group is locked.'}</p>
            {status.state === 'OPEN' ? (
              isHost && (
                <button type="button" className="gp-cta" disabled={blocker !== null || working} onClick={() => sendDraw({ type: 'ask' })}>
                  Draw the names
                </button>
              )
            ) : (
              <>
                <button type="button" className="gp-cta" onClick={() => navigate('/reveal')}>
                  {status.state === 'DRAWN' ? 'Reveal my match' : 'See my match'}
                </button>
                <button type="button" className="link gp-check" onClick={() => navigate('/integrity')}>
                  Check the draw
                </button>
              </>
            )}
            {isHost && status.state === 'OPEN' && blocker && <p className="hd-why">{describeDrawBlocker(blocker, status.memberCount)}</p>}
          </section>
          <Wishlist api={api} groupId={status.groupId} editable={view.canEditWishlist} onSaved={() => void reload()} />
          {isHost && status.state === 'OPEN' && (
            <section className="gp-card hd-excl">
              <div>
                <h2>Exclusions</h2>
                <p>
                  {blockedCount} blocked {blockedCount === 1 ? 'pair' : 'pairs'}
                </p>
              </div>
              <button type="button" className="hd-pill" onClick={() => navigate('/exclusions')}>
                Edit exclusions
              </button>
            </section>
          )}
        </div>
      </div>

      {confirmLeave && (
        <Modal title="Leave this group?" icon="🚪" onClose={() => !leaving && setConfirmLeave(false)}>
          <p>{leaveWarning(status.name, status.state)}</p>
          <div className="actions">
            <button type="button" className="secondary" autoFocus onClick={() => setConfirmLeave(false)} disabled={leaving}>
              Cancel
            </button>
            <button type="button" onClick={() => void leave()} disabled={leaving}>
              {leaving ? 'Leaving…' : 'Leave'}
            </button>
          </div>
        </Modal>
      )}

      {picked && (
        <Modal title={`Remove ${picked.displayName}?`} icon="🎄" onClose={() => remove.kind !== 'working' && sendRemove({ type: 'cancel' })}>
          <p>
            {status.state === 'DRAWN'
              ? 'The draw is repaired with the fewest possible changes. You will only see how many matches changed, never who.'
              : `${picked.displayName} leaves the group, and any exclusions that involve them are dropped.`}
          </p>
          {remove.kind === 'error' && (
            <p className="message error" role="alert">
              {apiMessage(remove)}
            </p>
          )}
          <div className="actions">
            <button type="button" className="secondary" autoFocus onClick={() => sendRemove({ type: 'dismiss' })} disabled={remove.kind === 'working'}>
              Keep them
            </button>
            <button type="button" disabled={remove.kind === 'working'} onClick={() => void runRemove(picked)}>
              {remove.kind === 'working' ? 'Removing…' : 'Yes, remove'}
            </button>
          </div>
        </Modal>
      )}

      {(draw.kind === 'confirm' || draw.kind === 'working') && (
        <Modal title="Draw the names now?" icon="🎁" onClose={() => draw.kind === 'confirm' && sendDraw({ type: 'cancel' })}>
          <p>Nobody can join or change a wishlist after this. You can still remove a dropout until the first person opens their gift.</p>
          <div className="actions">
            <button type="button" className="secondary" autoFocus onClick={() => sendDraw({ type: 'cancel' })} disabled={draw.kind === 'working'}>
              Not yet
            </button>
            <button type="button" disabled={draw.kind === 'working'} onClick={() => void runDraw()}>
              {draw.kind === 'working' ? 'Shuffling…' : 'Draw the names'}
            </button>
          </div>
        </Modal>
      )}

      {draw.kind === 'impossible' && (
        <Modal title="No valid draw" icon="🚫" onClose={() => sendDraw({ type: 'dismiss' })}>
          <p>No valid draw exists with the current exclusions.</p>
          {(() => {
            const names = blockedNames(status, draw.blockedMemberIds)
            return names.length > 0 ? (
              <p>
                These people cannot all be matched: <strong>{names.join(', ')}</strong>. Relax a blocked pair that involves them.
              </p>
            ) : (
              <p>Relax one of the blocked pairs and try again.</p>
            )
          })()}
          <div className="actions">
            <button type="button" className="secondary" onClick={() => sendDraw({ type: 'dismiss' })}>
              Close
            </button>
            <button type="button" onClick={() => navigate('/exclusions')}>
              Edit exclusions
            </button>
          </div>
        </Modal>
      )}
      {draw.kind === 'error' && (
        <Modal title="The draw did not run" icon="⚠️" onClose={() => sendDraw({ type: 'dismiss' })}>
          <p className="message error" role="alert">
            {apiMessage(draw)}
          </p>
          <div className="actions">
            <button type="button" onClick={() => sendDraw({ type: 'dismiss' })}>
              Close
            </button>
          </div>
        </Modal>
      )}

      {invite.phase === 'shown' && invite.code && (
        <Modal title="New invite" icon="✉️" onClose={() => setInvite({ phase: 'idle' })}>
          <p>Shown only once. The old code no longer works.</p>
          <InviteShare code={invite.code} details={{ name: status.name, budgetInr: status.budgetInr, exchangeDate: status.exchangeDate }} />
          <div className="actions">
            <button type="button" onClick={() => setInvite({ phase: 'idle' })}>
              Done
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

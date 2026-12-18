import type { GroupStatus, Member } from '@holly-hush/shared'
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
import { formatRupees, formatShortDate } from '../share.ts'
import { navigate } from '../router.ts'
import { useGroup } from '../useGroup.ts'
import { CalendarIcon, CheckBadge, CoinsIcon, FrostSprig, HollySprig } from '../ui/Ornaments.tsx'
import { Modal } from '../ui/Shell.tsx'
import { InviteShare } from './InviteShare.tsx'

const BAUBLES = ['gold', 'red', 'green', 'cream'] as const

const HINT = {
  OPEN: 'Invite your people, then draw the names.',
  DRAWN: 'The names are drawn. Nobody has looked yet, so you can still remove a dropout.',
  LOCKED: 'Gifts are being opened, so nobody can be removed now.',
} as const
const BADGE = { OPEN: 'Open', DRAWN: 'Drawn', LOCKED: 'Locked' } as const

/**
 * The host's home for one group: who is in, a new invite, the exclusions, and the draw. The host sees counts only after a repair
 * and never a pairing: the draw and the removal answer with a version and counts.
 */
export function Dashboard({ api, groupId, onState, onBack }: { api: Api; groupId: string; onState: (s: GroupStatus['state'] | null) => void; onBack: () => void }) {
  const { status, error, reload } = useGroup(api, groupId)
  useEffect(() => {
    onState(status?.state ?? null)
  }, [status?.state, onState])

  const crumb = (
    <nav className="gp-crumbs" aria-label="Breadcrumb">
      <button type="button" className="crumb" onClick={onBack}>
        <span aria-hidden="true">←</span> <u>Host dashboard</u>
      </button>
    </nav>
  )
  if (!status) {
    return (
      <div className="gp">
        {crumb}
        <p className="muted" role={error ? 'alert' : 'status'}>
          {error ? apiMessage(error) : 'Loading…'}
        </p>
      </div>
    )
  }
  if (status.me.role !== 'HOST') {
    return (
      <div className="gp">
        {crumb}
        <p className="muted">Only the host can open the dashboard.</p>
      </div>
    )
  }
  return <Body api={api} status={status} reload={reload} crumb={crumb} />
}

function Body({ api, status, reload, crumb }: { api: Api; status: GroupStatus; reload: () => Promise<void>; crumb: React.ReactNode }) {
  const [draw, sendDraw] = useReducer(drawReducer, { kind: 'idle' })
  const [remove, sendRemove] = useReducer(removeReducer, { kind: 'idle' })
  const [invite, setInvite] = useState<{ phase: 'idle' | 'working' | 'shown' | 'error'; code?: string }>({ phase: 'idle' })
  const [result, setResult] = useState<string | null>(null)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const blocker = drawBlocker(status)
  const blockedCount = status.blocks?.length ?? 0
  const canRemove = status.state !== 'LOCKED'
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
            <span>{HINT[status.state]}</span>
          </>
        )}
      </p>

      <div className="gp-cards hd-cards">
        <section className="gp-card gp-members">
          <HollySprig />
          <h2>Members ({status.memberCount})</h2>
          <ul>
            {status.members.map((m, i) => {
              const me = m.memberId === status.me.memberId
              const off = removeBlocker(status, m.memberId)
              return (
                <li key={m.memberId} style={{ animationDelay: `${i * 0.08}s` }}>
                  <img className="gp-bauble" src={`/art/baubles/${BAUBLES[i % BAUBLES.length]}.png`} alt="" />
                  <span className="gp-name">
                    {m.displayName}
                    {me && ' (you)'}
                  </span>
                  {me ? (
                    <span className="gp-host">Host</span>
                  ) : canRemove ? (
                    <button type="button" className="gp-remove" disabled={off !== null || working} aria-label={`Remove ${m.displayName}`} onClick={() => sendRemove({ type: 'ask', memberId: m.memberId })}>
                      Remove
                    </button>
                  ) : null}
                </li>
              )
            })}
          </ul>
        </section>

        <div className="hd-side">
          {status.state === 'OPEN' && (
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
          {status.state === 'OPEN' && (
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
          <section className="gp-card gp-draw hd-draw">
            <h2>Secret Santa draw</h2>
            <p>{status.state === 'OPEN' ? 'Matches stay private until reveal day.' : status.state === 'DRAWN' ? 'The names are drawn. Matches stay private until reveal day.' : 'Names are revealed, and the group is locked.'}</p>
            {status.state === 'OPEN' ? (
              <button type="button" className="gp-cta" disabled={blocker !== null || working} onClick={() => sendDraw({ type: 'ask' })}>
                Draw the names
              </button>
            ) : (
              <button type="button" className="gp-cta" onClick={() => navigate('/reveal')}>
                {status.state === 'DRAWN' ? 'Reveal my match' : 'See my match'}
              </button>
            )}
            {status.state === 'OPEN' && blocker && <p className="hd-why">{describeDrawBlocker(blocker, status.memberCount)}</p>}
          </section>
        </div>
      </div>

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

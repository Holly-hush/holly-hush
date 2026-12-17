import type { CreateInviteResponse, GroupStatus } from '@holly-hush/shared'
import { useEffect, useReducer, useRef, useState } from 'react'
import type { Api } from '../api/client.ts'
import { apiMessage, ApiError } from '../api/errors.ts'
import {
  blockedNames,
  describeDrawBlocker,
  describeRemoveBlocker,
  describeRepair,
  drawBlocker,
  drawBody,
  drawReducer,
  nextHint,
  removeBlocker,
  removeBody,
  removeReducer,
  stages,
  wishlistProgress,
} from '../dashboard.ts'
import { labelsFor, nameOf } from '../exclusions.ts'
import { formatBudget, formatExchangeDate } from '../reveal.ts'
import { Banner, KnitHem, LightString, SantaHat } from './DrawKit.tsx'
import './draw-kit.css'
import './dashboard.css'

/**
 * Screen 4: the host's home for one group. The group page passes in the latest status and reloads it when
 * `onChanged` is called. The host sees who has joined, who has a wishlist, the journey so far, and can draw,
 * remove a dropout (counts only after a repair) and make a new invite. No pairing is ever shown: the draw and the
 * removal answer with a version and counts.
 */
export function Dashboard({
  api,
  status,
  onChanged,
  onEditExclusions,
  onNewInvite,
  onBack,
}: {
  api: Api
  status: GroupStatus
  onChanged?: () => void
  onEditExclusions?: () => void
  /** Makes a new invite and returns it. The code is shown once here and not kept. */
  onNewInvite?: () => Promise<CreateInviteResponse>
  onBack?: () => void
}) {
  const [draw, sendDraw] = useReducer(drawReducer, { kind: 'idle' })
  const [remove, sendRemove] = useReducer(removeReducer, { kind: 'idle' })
  const [invite, setInvite] = useState<{ phase: 'idle' | 'working' | 'shown' | 'error'; code?: string; expires?: string; copied?: boolean }>({ phase: 'idle' })
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const labels = labelsFor(status.members)
  const isHost = status.me.role === 'HOST'
  const blocker = drawBlocker(status)
  const progress = wishlistProgress(status.members)
  const blockedCount = status.blocks?.length ?? 0

  async function runDraw() {
    sendDraw({ type: 'go' })
    try {
      await api.draw(status.groupId, drawBody(status.version))
      if (!alive.current) return
      sendDraw({ type: 'done' })
      onChanged?.()
    } catch (err) {
      if (!alive.current) return
      const e = err instanceof ApiError ? err : new ApiError(0, 'UNKNOWN')
      sendDraw({ type: 'failed', status: e.status, code: e.code, blockedMemberIds: [...e.blockedMemberIds] })
      if (e.code === 'VERSION_CONFLICT' || e.code === 'WRONG_STATE') onChanged?.()
    }
  }

  async function runRemove(memberId: string) {
    const name = nameOf(labels, memberId)
    sendRemove({ type: 'go' })
    try {
      const answer = await api.removeMember(status.groupId, memberId, removeBody(status.version))
      if (!alive.current) return
      sendRemove(answer.repair ? { type: 'done', name, counts: answer.repair } : { type: 'done', name })
      onChanged?.()
    } catch (err) {
      if (!alive.current) return
      const e = err instanceof ApiError ? err : new ApiError(0, 'UNKNOWN')
      sendRemove({ type: 'failed', status: e.status, code: e.code })
      if (e.code === 'VERSION_CONFLICT' || e.code === 'LOCKED' || e.code === 'WRONG_STATE') onChanged?.()
    }
  }

  async function makeInvite() {
    if (!onNewInvite) return
    setInvite({ phase: 'working' })
    try {
      const made = await onNewInvite()
      if (alive.current) setInvite({ phase: 'shown', code: made.inviteCode, expires: made.inviteExpiresAt })
    } catch {
      if (alive.current) setInvite({ phase: 'error' })
    }
  }

  async function copyInvite() {
    if (!invite.code) return
    try {
      await navigator.clipboard.writeText(invite.code)
      if (alive.current) setInvite({ ...invite, copied: true })
    } catch {
      // Copying can be refused; the code stays on screen to copy by hand.
    }
  }

  const back = onBack && (
    <button type="button" className="dw-btn dw-btn--soft" onClick={onBack}>
      Back to the group
    </button>
  )

  const confirming = remove.kind === 'confirm' || remove.kind === 'working' || remove.kind === 'error' ? remove.memberId : null

  return (
    <section className="dw-card hd-card" aria-busy={draw.kind === 'working' || remove.kind === 'working'}>
      <LightString />
      <Banner />
      <div className="hd-head">
        <SantaHat />
        <div>
          <p className="dw-kicker">{isHost ? 'Host dashboard' : 'Your group'}</p>
          <h2 className="dw-title">
            <mark className="dw-mark">{status.name}</mark>
          </h2>
        </div>
      </div>
      <p className="hd-facts hd-pad">
        <span>{formatBudget(status.budgetInr)} each</span>
        <span>Exchange on {formatExchangeDate(status.exchangeDate)}</span>
        <span>
          {status.memberCount} {status.memberCount === 1 ? 'person' : 'people'}
        </span>
      </p>

      <ol className="hd-stages hd-pad" aria-label="Progress">
        {stages(status.state).map((s) => (
          <li key={s.key} className={`hd-stage is-${s.status}`} aria-current={s.status === 'now' ? 'step' : undefined}>
            <span className="hd-dot" aria-hidden="true">{s.status === 'done' ? '✓' : ''}</span>
            {s.label}
          </li>
        ))}
      </ol>
      <p className="dw-lead hd-pad">{nextHint(status)}</p>

      <h3 className="hd-sub hd-pad">
        Who is in <span className="hd-count">{progress.ready} of {progress.total} have a wishlist</span>
      </h3>
      <ul className="hd-people hd-pad">
        {status.members.map((m) => {
          const label = nameOf(labels, m.memberId)
          const isMe = m.memberId === status.me.memberId
          const off = removeBlocker(status, m.memberId)
          return (
            <li key={m.memberId} className={`hd-person${confirming === m.memberId ? ' is-picked' : ''}`}>
              <span className="hd-avatar" aria-hidden="true">{label.slice(0, 1).toUpperCase()}</span>
              <span className="hd-name">
                {label}
                {isMe && <small> (you)</small>}
              </span>
              <span className={`hd-wish${m.hasWishlist ? ' is-yes' : ''}`}>{m.hasWishlist ? '🎁 wishlist' : 'no wishlist yet'}</span>
              {isHost && !isMe && status.state !== 'LOCKED' && (
                <button
                  type="button"
                  className="hd-remove"
                  disabled={off !== null || remove.kind === 'working'}
                  title={off ? describeRemoveBlocker(off) : undefined}
                  aria-label={`Remove ${label}`}
                  onClick={() => sendRemove({ type: 'ask', memberId: m.memberId })}
                >
                  Remove
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {isHost && status.state === 'LOCKED' && <p className="hd-quiet hd-pad">{describeRemoveBlocker('LOCKED')}</p>}

      {remove.kind === 'confirm' && (
        <div className="hd-sheet hd-pad" role="alertdialog" aria-labelledby="hd-rm-title">
          <h3 id="hd-rm-title" className="hd-sub">Remove {nameOf(labels, remove.memberId)}?</h3>
          <p className="dw-lead">
            {status.state === 'DRAWN'
              ? 'The draw is repaired with the fewest possible changes. You will only see how many matches changed, never who.'
              : 'They leave the group and any exclusions that involve them are dropped.'}
          </p>
          <div className="dw-actions">
            <button type="button" className="dw-btn" onClick={() => void runRemove(remove.memberId)}>Yes, remove</button>
            <button type="button" className="dw-btn dw-btn--soft" onClick={() => sendRemove({ type: 'cancel' })}>Keep them</button>
          </div>
        </div>
      )}
      {remove.kind === 'working' && <p className="hd-quiet hd-pad" role="status">Removing and repairing…</p>}
      {remove.kind === 'done' && (
        <p className="hd-ok hd-pad" role="status">
          ✓ {remove.name} is out.{remove.counts ? ` ${describeRepair(remove.counts)}` : ''}{' '}
          <button type="button" className="hd-link" onClick={() => sendRemove({ type: 'dismiss' })}>Dismiss</button>
        </p>
      )}
      {remove.kind === 'error' && (
        <p className="message error hd-pad" role="alert">
          {apiMessage(remove)}{' '}
          <button type="button" className="hd-link" onClick={() => sendRemove({ type: 'dismiss' })}>Dismiss</button>
        </p>
      )}

      {isHost && status.state === 'OPEN' && (
        <div className="hd-tools hd-pad">
          <div className="hd-tool">
            <p>
              <strong>{blockedCount}</strong> blocked {blockedCount === 1 ? 'pair' : 'pairs'}
            </p>
            {onEditExclusions && (
              <button type="button" className="dw-btn dw-btn--soft" onClick={onEditExclusions}>Edit exclusions</button>
            )}
          </div>
          {onNewInvite && (
            <div className="hd-tool">
              <p>Need to invite someone?</p>
              <button type="button" className="dw-btn dw-btn--soft" disabled={invite.phase === 'working'} onClick={() => void makeInvite()}>
                {invite.phase === 'working' ? 'Making…' : 'New invite'}
              </button>
            </div>
          )}
        </div>
      )}
      {invite.phase === 'shown' && invite.code && (
        <div className="hd-ticket hd-pad" role="status">
          <p className="hd-quiet">Shown once. The old code no longer works.</p>
          <p className="hd-code">{invite.code}</p>
          {invite.expires && <p className="hd-quiet">Valid until {invite.expires.slice(0, 10)}</p>}
          <button type="button" className="dw-btn dw-btn--soft" onClick={() => void copyInvite()}>{invite.copied ? 'Copied ✓' : 'Copy code'}</button>
        </div>
      )}
      {invite.phase === 'error' && (
        <p className="message error hd-pad" role="alert">We could not make a new invite. Please try again.</p>
      )}

      {isHost && status.state === 'OPEN' && (
        <div className="hd-draw hd-pad">
          {draw.kind === 'confirm' ? (
            <div className="hd-sheet" role="alertdialog" aria-labelledby="hd-draw-title">
              <h3 id="hd-draw-title" className="hd-sub">Draw the names now?</h3>
              <p className="dw-lead">
                Nobody can join or change a wishlist after this. You can still remove a dropout until the first person opens their gift.
              </p>
              <div className="dw-actions">
                <button type="button" className="dw-btn" onClick={() => void runDraw()}>Draw the names</button>
                <button type="button" className="dw-btn dw-btn--soft" onClick={() => sendDraw({ type: 'cancel' })}>Not yet</button>
              </div>
            </div>
          ) : (
            <>
              <button
                type="button"
                className="dw-btn hd-draw-btn"
                disabled={blocker !== null || draw.kind === 'working'}
                onClick={() => sendDraw({ type: 'ask' })}
              >
                {draw.kind === 'working' ? 'Shuffling…' : 'Draw the names'}
              </button>
              {blocker && <p className="hd-quiet">{describeDrawBlocker(blocker, status.memberCount)}</p>}
            </>
          )}
          {draw.kind === 'impossible' && (
            <div className="message error" role="alert">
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
              <div className="dw-actions">
                {onEditExclusions && <button type="button" className="dw-btn dw-btn--soft" onClick={onEditExclusions}>Edit exclusions</button>}
                <button type="button" className="hd-link" onClick={() => sendDraw({ type: 'dismiss' })}>Dismiss</button>
              </div>
            </div>
          )}
          {draw.kind === 'error' && (
            <p className="message error" role="alert">
              {apiMessage(draw)}{' '}
              <button type="button" className="hd-link" onClick={() => sendDraw({ type: 'dismiss' })}>Dismiss</button>
            </p>
          )}
        </div>
      )}

      {back && <div className="dw-actions hd-pad">{back}</div>}
      <KnitHem />
    </section>
  )
}

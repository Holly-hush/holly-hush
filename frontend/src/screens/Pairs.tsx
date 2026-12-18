import type { GroupState, PairsResponse } from '@holly-hush/shared'
import { useEffect, useState, type CSSProperties } from 'react'
import type { Api } from '../api/client.ts'
import { apiMessage, ApiError } from '../api/errors.ts'
import { dayView, notYetLine, readyLine, waitLine } from '../finalReveal.ts'
import { useGroup } from '../useGroup.ts'

const PAIR_ICONS = ['scarf', 'chocolate', 'book'] as const

/**
 * Everyone's pairs, first names only. The server hands the board over only once everyone has ticked "ready" (or the wait is
 * over) and only to members of this group. The board lives in this component's state: never stored, logged or put in a URL.
 */
export function Pairs({ api, groupId, onState, onBack }: { api: Api; groupId: string; onState?: (state: GroupState | null) => void; onBack: () => void }) {
  const { status, error: statusError } = useGroup(api, groupId)
  const [board, setBoard] = useState<PairsResponse | null>(null)
  const [error, setError] = useState<ApiError | null>(null)
  const open = status?.reveal.pairsOpen === true

  useEffect(() => {
    onState?.(status?.state ?? null)
  }, [status?.state, onState])

  useEffect(() => {
    if (!open) return
    let alive = true
    api.pairs(groupId).then(
      (r) => alive && setBoard(r),
      (e: unknown) => alive && setError(e instanceof ApiError ? e : new ApiError(0, 'UNKNOWN')),
    )
    return () => {
      alive = false
    }
  }, [api, groupId, open])

  if (!status) {
    return statusError ? (
      <p className="message error" role="alert">
        {apiMessage(statusError)}
      </p>
    ) : null
  }

  if (!open) {
    const day = dayView(status)
    return (
      <div className="rv quiet pairs-wait">
        <h1 className="rv-title">Not open yet</h1>
        <p className="rv-lead">
          {day.kind === 'not-yet' ? notYetLine(day.opensOn) : day.kind === 'tick' ? `${readyLine(day.readyCount, day.memberCount)}. ${waitLine(day.autoOpensOn)}` : ''}
        </p>
        <button type="button" className="rv-pill" onClick={onBack}>
          Back to the group
        </button>
      </div>
    )
  }

  return (
    <div className="rv pairs-board">
      <p className="rv-kicker">The big reveal</p>
      <h1 className="rv-title pairs-title">Everyone’s Secret Santa</h1>
      {error && (
        <p className="message error" role="alert">
          {apiMessage(error)}
        </p>
      )}
      {board === null && !error && <p className="rv-lead">Unwrapping the pairs…</p>}
      {board && (
        <ul className={`pairs-list${board.pairs.length > 12 ? ' many' : board.pairs.length > 6 ? ' mid' : ''}`} style={{ '--rows': Math.ceil(board.pairs.length / 2) } as CSSProperties}>
          {board.pairs.map((p, i) => (
            <li key={i} style={{ '--i': i } as CSSProperties}>
              <img src={`/art/wish/${PAIR_ICONS[i % PAIR_ICONS.length]}.png`} alt="" />
              <span className="pairs-giver">{p.giverName}</span>
              <span className="pairs-arrow" aria-label="is Secret Santa for">
                →
              </span>
              <span className="pairs-receiver">{p.receiverName}</span>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="rv-pill small" onClick={onBack}>
        Back to the group
      </button>
    </div>
  )
}

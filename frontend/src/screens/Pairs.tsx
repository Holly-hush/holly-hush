import type { GroupState, PairsResponse } from '@holly-hush/shared'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import type { Api } from '../api/client.ts'
import { apiMessage, ApiError } from '../api/errors.ts'
import { dayView, notYetLine, readyBody, readyLine, waitLine } from '../finalReveal.ts'
import { useGroup } from '../useGroup.ts'
import { CHARACTER_PICTURE } from '../ui/Characters.tsx'

const PETS = ['fox', 'bear', 'bunny', 'penguin', 'deer', 'hedgehog', 'raccoon', 'owl'] as const
/** Up to this many pairs the board shows cards; above it, a searchable list. */
const CARD_MAX = 4

/** Each person keeps the same ornament everywhere on the board: handed out in order of first appearance. Names only, nothing stored. */
function petsFor(pairs: PairsResponse['pairs']): Map<string, (typeof PETS)[number]> {
  const map = new Map<string, (typeof PETS)[number]>()
  for (const p of pairs) {
    for (const name of [p.giverName, p.receiverName]) {
      if (!map.has(name)) map.set(name, PETS[map.size % PETS.length] as (typeof PETS)[number])
    }
  }
  return map
}

/** The character the person picked, or the ornament this board hands out when they have not picked one. */
function Pet({ pet, character, big }: { pet: (typeof PETS)[number]; character?: string | undefined; big?: boolean }) {
  if (character) return <img className={`pairs-pet chosen${big ? ' big' : ''}`} src={CHARACTER_PICTURE(character)} alt="" />
  return <img className={`pairs-pet${big ? ' big' : ''}`} src={`/art/pets/${pet}.png`} alt="" />
}

/** A ribbon bow or a sprig of holly above a card, in turn. Drawn here so it stays sharp at any size. */
function Topper({ holly }: { holly: boolean }) {
  return holly ? (
    <svg className="pairs-topper" viewBox="0 0 90 34" aria-hidden="true" focusable="false">
      <path d="M45 24C36 6 14 8 8 22c14 6 28 4 37 2zM45 24c9-18 31-16 37-2-14 6-28 4-37 2z" fill="#2f6b3a" stroke="#d8b25a" strokeWidth="1" />
      <circle cx="40" cy="25" r="5" fill="#c4222f" />
      <circle cx="50" cy="26" r="5" fill="#a8161f" />
      <circle cx="45" cy="21" r="4.5" fill="#d8323e" />
    </svg>
  ) : (
    <svg className="pairs-topper" viewBox="0 0 120 34" aria-hidden="true" focusable="false">
      <path d="M60 18C44 0 12 2 6 16c14 12 38 4 54 2zM60 18c16-18 48-16 54-2-14 12-38 4-54 2z" fill="#9c1426" stroke="#d8b25a" strokeWidth="1" />
      <path d="M60 18C48 30 30 32 20 32M60 18c12 12 30 14 40 14" fill="none" stroke="#9c1426" strokeWidth="5" strokeLinecap="round" />
      <rect x="54" y="12" width="12" height="12" rx="3" fill="#c4222f" stroke="#d8b25a" strokeWidth="1" />
    </svg>
  )
}

/**
 * Everyone's pairs, first names only. The server hands the board over only once everyone has ticked "ready" (or the wait is
 * over) and only to members of this group. The board lives in this component's state: never stored, logged or put in a URL.
 * A small group gets cards, a bigger one a searchable list, so any size from 3 to 20 fits one view.
 */
export function Pairs({ api, groupId, onState, onBack }: { api: Api; groupId: string; onState?: (state: GroupState | null) => void; onBack: () => void }) {
  const { status, error: statusError, reload } = useGroup(api, groupId)
  const [busy, setBusy] = useState(false)
  const [board, setBoard] = useState<PairsResponse | null>(null)
  const [error, setError] = useState<ApiError | null>(null)
  const [query, setQuery] = useState('')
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

  const pets = useMemo(() => (board ? petsFor(board.pairs) : new Map<string, (typeof PETS)[number]>()), [board])
  const shown = useMemo(() => {
    if (!board) return []
    const q = query.trim().toLowerCase()
    return q === '' ? board.pairs : board.pairs.filter((p) => p.giverName.toLowerCase().includes(q) || p.receiverName.toLowerCase().includes(q))
  }, [board, query])

  if (!status) {
    return statusError ? (
      <p className="message error" role="alert">
        {apiMessage(statusError)}
      </p>
    ) : null
  }

  async function tick(ready: boolean) {
    setBusy(true)
    setError(null)
    try {
      await api.setReady(groupId, readyBody(ready))
      await reload()
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, 'UNKNOWN'))
    } finally {
      setBusy(false)
    }
  }

  if (!open) {
    const day = dayView(status)
    return (
      <div className="rv pairs-board pairs-day">
        <p className="rv-kicker">The big reveal</p>
        <h1 className="rv-title pairs-title">Reveal day</h1>
        <section className="pairs-daycard" aria-label="Reveal day">
          <Topper holly={false} />
          {day.kind === 'not-yet' && (
            <>
              <p className="pairs-daytext">{notYetLine(day.opensOn)}</p>
              <p className="pairs-dayfine">You will see everyone’s pairs here.</p>
            </>
          )}
          {day.kind === 'tick' && (
            <>
              <label className="rv-day-tick">
                <input type="checkbox" checked={day.ready} disabled={busy} onChange={(e) => void tick(e.target.checked)} />
                <span>I am ready to reveal my pair</span>
              </label>
              <div className="pairs-bar-track" role="progressbar" aria-valuemin={0} aria-valuemax={day.memberCount} aria-valuenow={day.readyCount} aria-label={readyLine(day.readyCount, day.memberCount)}>
                <i style={{ width: `${Math.round((day.readyCount / Math.max(1, day.memberCount)) * 100)}%` }} />
              </div>
              <p className="pairs-daycount" aria-live="polite">
                {readyLine(day.readyCount, day.memberCount)}
              </p>
              <p className="pairs-dayfine">{waitLine(day.autoOpensOn)}</p>
            </>
          )}
          {error && (
            <p className="message error" role="alert">
              {apiMessage(error)}
            </p>
          )}
        </section>
        <button type="button" className="rv-pill small pairs-back" onClick={onBack}>
          Back to the group
        </button>
      </div>
    )
  }

  const cards = board !== null && board.pairs.length <= CARD_MAX
  const pet = (name: string) => pets.get(name) ?? 'fox'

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
      {board && cards && (
        <ul className="pairs-cards">
          {board.pairs.map((p, i) => (
            <li key={i} style={{ '--i': i } as CSSProperties}>
              <Topper holly={i % 4 === 1 || i % 4 === 2} />
              <div className="pairs-who">
                <Pet pet={pet(p.giverName)} character={p.giverCharacter} big />
                <span>{p.giverName}</span>
              </div>
              <div className="pairs-mid" aria-label="gifts to">
                <img src="/art/nav/start.png" alt="" />
                <em>gifts to</em>
                <b aria-hidden="true">→</b>
              </div>
              <div className="pairs-who">
                <Pet pet={pet(p.receiverName)} character={p.receiverCharacter} big />
                <span>{p.receiverName}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
      {board && !cards && (
        <div className="pairs-table">
          <div className="pairs-bar">
            <span className="pairs-count">{board.pairs.length} pairs</span>
            <label className="pairs-search">
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <circle cx="10" cy="10" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
                <path d="M15 15l6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <input type="search" placeholder="Search by name" value={query} maxLength={40} onChange={(e) => setQuery(e.target.value)} aria-label="Search by name" />
            </label>
          </div>
          <div className="pairs-panel">
            <div className="pairs-head" aria-hidden="true">
              <span>Giver</span>
              <span>Recipient</span>
            </div>
            <ul className="pairs-rows">
              {shown.map((p, i) => (
                <li key={`${p.giverName}-${i}`}>
                  <span className="pairs-cell">
                    <Pet pet={pet(p.giverName)} character={p.giverCharacter} />
                    {p.giverName}
                  </span>
                  <span className="pairs-gifts">
                    <img src="/art/nav/start.png" alt="" />
                    <em>gifts to</em>
                  </span>
                  <span className="pairs-cell">
                    <Pet pet={pet(p.receiverName)} character={p.receiverCharacter} />
                    {p.receiverName}
                  </span>
                </li>
              ))}
              {shown.length === 0 && <li className="pairs-none">No one by that name.</li>}
            </ul>
          </div>
        </div>
      )}
      <button type="button" className="rv-pill small pairs-back" onClick={onBack}>
        Back to the group
      </button>
    </div>
  )
}

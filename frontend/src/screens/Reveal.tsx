import type { GroupState } from '@holly-hush/shared'
import { useEffect, useRef, useState } from 'react'
import type { Api } from '../api/client.ts'
import { apiMessage, ApiError } from '../api/errors.ts'
import { formatBudget, formatExchangeDate, initialStep, revealBody, revealReducer, type RevealEvent, type RevealStep } from '../reveal.ts'
import { RevealScene } from './RevealScene.tsx'
import './reveal.css'

/**
 * Screen 6: see who you are Secret Santa for. The group page mounts it with the group's latest state.
 * The name and wishlist exist only in this component's state: never stored, logged, copied or put in a URL.
 * Leaving the screen discards them; opening it again asks the server again (the answer is the same each time).
 */
export function Reveal({
  api,
  groupId,
  groupState,
  budgetInr,
  exchangeDate,
  onBack,
}: {
  api: Api
  groupId: string
  groupState: GroupState
  budgetInr?: number
  exchangeDate?: string
  onBack?: () => void
}) {
  const [step, setStep] = useState<RevealStep>(() => initialStep(groupState))
  const alive = useRef(true)
  const resultHeading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  useEffect(() => {
    if (step.kind === 'revealed') resultHeading.current?.focus()
  }, [step.kind])

  async function load(confirmed: boolean) {
    try {
      const response = await api.reveal(groupId, revealBody(confirmed))
      if (alive.current) setStep((s) => revealReducer(s, { type: 'succeeded', response }))
    } catch (err) {
      if (!alive.current) return
      const { status, code } = err instanceof ApiError ? err : { status: 0, code: 'UNKNOWN' }
      setStep((s) => revealReducer(s, { type: 'failed', status, code }))
    }
  }

  /** Person-driven events. The call starts here, once, rather than in an effect that may run twice. */
  function act(event: RevealEvent) {
    const next = revealReducer(step, event)
    setStep(next)
    if (next.kind === 'loading' && step.kind !== 'loading') void load(next.confirmed)
  }

  const back = onBack && (
    <button type="button" className="rv-ghost" onClick={onBack}>
      Back to the group
    </button>
  )

  if (step.kind === 'waiting') {
    return (
      <section className="rv-card">
        <RevealScene quiet />
        <div className="rv-body">
          <h2 className="rv-title">Not drawn yet</h2>
          <p className="rv-lead">The host has not drawn names yet. Come back after the draw to open your gift.</p>
          <div className="rv-actions">{back}</div>
        </div>
      </section>
    )
  }

  if (step.kind === 'revealed') {
    return (
      <section className="rv-card rv-stage is-revealed" aria-labelledby="rv-result-title">
        <div className="rv-bars" aria-hidden="true" />
        <div className="rv-gift is-open" aria-hidden="true">
          <div className="rv-gift-lid"><span className="rv-bow" /></div>
          <div className="rv-gift-base" />
        </div>
        <div className="rv-burst" aria-hidden="true">
          {Array.from({ length: 12 }, (_, i) => (
            <span key={i} />
          ))}
        </div>
        <div className="rv-leader" aria-hidden="true">
          <span>3</span>
          <span>2</span>
          <span>1</span>
        </div>

        <div className="rv-marquee">
          <p className="rv-kicker">Now showing</p>
          <p className="rv-lead">This Christmas, you are the Secret Santa for</p>
          <h2 id="rv-result-title" className="rv-name" ref={resultHeading} tabIndex={-1}>
            <mark>{step.receiverName}</mark>
          </h2>

          <h3 className="rv-sub">Their wishlist</h3>
          {step.wishlist.length > 0 ? (
            <ul className="rv-wishes">
              {step.wishlist.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="rv-empty">No wishlist yet. A thoughtful surprise works just as well.</p>
          )}

          {(budgetInr !== undefined || exchangeDate) && (
            <p className="rv-credits">
              {budgetInr !== undefined && <span>Budget {formatBudget(budgetInr)}</span>}
              {exchangeDate && <span>Exchange on {formatExchangeDate(exchangeDate)}</span>}
            </p>
          )}
        </div>

        <p className="rv-note">Keep it secret. This page forgets the name as soon as you leave it.</p>
        <div className="rv-actions">{back}</div>
      </section>
    )
  }

  const loading = step.kind === 'loading'
  return (
    <section className="rv-card rv-stage" aria-busy={loading}>
      <RevealScene />
      <div className={`rv-gift${loading ? ' is-loading' : ''}`} aria-hidden="true">
        <div className="rv-gift-lid"><span className="rv-bow" /></div>
        <div className="rv-gift-base" />
      </div>

      <div className="rv-body">
        <h2 className="rv-title">Your Secret Santa match</h2>
        <p className="rv-lead">
          {loading ? 'Checking the list twice…' : 'Your gift is wrapped and waiting. Only you will see what is inside.'}
        </p>

        {step.kind === 'error' && (
          <p className="message error rv-error" role="alert">
            {apiMessage(step)}
          </p>
        )}

        <div className="rv-actions">
          {step.kind === 'error' ? (
            step.canRetry && (
              <button type="button" className="rv-primary" onClick={() => act({ type: 'retry' })}>
                Try again
              </button>
            )
          ) : (
            <button type="button" className="rv-primary" disabled={loading || step.kind === 'confirm'} onClick={() => act({ type: 'open' })}>
              {loading ? 'Opening…' : 'Open my gift'}
            </button>
          )}
          {back}
        </div>
      </div>

      {step.kind === 'confirm' && (
        <div className="rv-sheet" role="dialog" aria-modal="true" aria-labelledby="rv-confirm-title" aria-describedby="rv-confirm-text"
          onKeyDown={(e) => {
            if (e.key === 'Escape') act({ type: 'cancel' })
          }}
        >
          <h3 id="rv-confirm-title">Before you peek</h3>
          <p id="rv-confirm-text">
            Once anyone looks at their match, people can no longer be removed from this group. Everyone keeps the match
            they were given.
          </p>
          <div className="rv-actions">
            <button type="button" className="rv-primary" onClick={() => act({ type: 'confirm' })}>
              Open it
            </button>
            <button type="button" className="rv-ghost" autoFocus onClick={() => act({ type: 'cancel' })}>
              Not yet
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

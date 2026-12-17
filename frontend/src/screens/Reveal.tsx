import type { GroupState } from '@holly-hush/shared'
import { useEffect, useRef, useState } from 'react'
import type { Api } from '../api/client.ts'
import { apiMessage, ApiError } from '../api/errors.ts'
import { ideaUrl, shopSearchUrl, suggestIdeas } from '../gifts.ts'
import { formatBudget, formatExchangeDate, initialStep, revealBody, revealReducer, type RevealEvent, type RevealStep } from '../reveal.ts'
import { KnitHem, LightString, SantaHat } from './DrawKit.tsx'
import { RevealScene } from './RevealScene.tsx'
import './draw-kit.css'
import './reveal.css'

function Gift({ state }: { state?: 'loading' | 'open' }) {
  return (
    <div className={`rv-gift${state ? ` is-${state}` : ''}`} aria-hidden="true">
      <div className="rv-gift-lid"><span className="rv-bow" /></div>
      <div className="rv-gift-base" />
      {state !== 'open' && <SantaHat className="rv-gift-hat" />}
    </div>
  )
}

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
    <button type="button" className="dw-btn dw-btn--soft" onClick={onBack}>
      Back to the group
    </button>
  )

  if (step.kind === 'waiting') {
    return (
      <section className="dw-card rv-card">
        <LightString />
        <RevealScene quiet />
        <div className="rv-body">
          <SantaHat />
          <h2 className="dw-title">Not drawn <mark className="dw-mark">yet</mark></h2>
          <p className="dw-lead">The host has not drawn names yet. Come back after the draw to open your gift.</p>
          {back && <div className="dw-actions">{back}</div>}
        </div>
        <KnitHem />
      </section>
    )
  }

  if (step.kind === 'revealed') {
    return (
      <section className="dw-card rv-card rv-stage is-revealed" aria-labelledby="rv-result-title">
        <LightString />
        <div className="rv-bars" aria-hidden="true" />
        <Gift state="open" />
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
          <SantaHat className="dw-hat rv-hat" />
          <p className="dw-kicker">Now showing</p>
          <p className="rv-lead">This Christmas, you are the Secret Santa for</p>
          <h2 id="rv-result-title" className="rv-name" ref={resultHeading} tabIndex={-1}>
            <mark className="dw-mark">{step.receiverName}</mark>
          </h2>

          <h3 className="rv-sub">Their wishlist</h3>
          {step.wishlist.length > 0 ? (
            <>
            <ul className="rv-wishes">
              {step.wishlist.map((item, i) => {
                const link = shopSearchUrl(item)
                return (
                  <li key={i} className="dw-chip rv-wish">
                    <span>{item}</span>
                    {link && (
                      <a
                        className="rv-shop"
                        href={link}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Search for ${item} on Amazon.in (opens in a new tab)`}
                        title="Search on Amazon.in"
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                          <circle cx="10" cy="10" r="6" fill="none" stroke="currentColor" strokeWidth="2.4" />
                          <path d="M15 15 L21 21" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
                        </svg>
                      </a>
                    )}
                  </li>
                )
              })}
            </ul>
            {step.wishlist.some((item) => shopSearchUrl(item) !== null) && (
              <p className="rv-shop-note">The magnifier opens an Amazon.in search for just that gift idea, in a new tab.</p>
            )}
            </>
          ) : (
            <p className="rv-empty">No wishlist yet. A thoughtful surprise works just as well.</p>
          )}

          <h3 className="rv-sub rv-ideas-title">Santa's little ideas</h3>
          <ul className="rv-ideas">
            {suggestIdeas(step.wishlist, budgetInr).map((idea) => (
              <li key={idea.id}>
                <a
                  className="rv-idea"
                  href={ideaUrl(idea)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${idea.title}, about ${formatBudget(idea.priceInr)}. Search on Amazon.in (opens in a new tab)`}
                >
                  <span className="rv-idea-icon" aria-hidden="true">{idea.icon}</span>
                  <span className="rv-idea-title">{idea.title}</span>
                  <span className="rv-idea-price">about {formatBudget(idea.priceInr)}</span>
                </a>
              </li>
            ))}
          </ul>
          <p className="rv-shop-note">Example ideas with made-up prices. Each one opens an Amazon.in search in a new tab.</p>

          {(budgetInr !== undefined || exchangeDate) && (
            <p className="rv-credits">
              {budgetInr !== undefined && <span>Budget {formatBudget(budgetInr)}</span>}
              {exchangeDate && <span>Exchange on {formatExchangeDate(exchangeDate)}</span>}
            </p>
          )}
        </div>

        <p className="rv-note">Keep it secret. This page forgets the name as soon as you leave it.</p>
        {back && <div className="dw-actions rv-after">{back}</div>}
        <KnitHem />
      </section>
    )
  }

  const loading = step.kind === 'loading'
  return (
    <section className="dw-card rv-card rv-stage" aria-busy={loading}>
      <LightString />
      <RevealScene />
      <Gift state={loading ? 'loading' : undefined} />

      <div className="rv-body">
        <p className="dw-kicker">Secret Santa</p>
        <h2 className="dw-title">
          Your <mark className="dw-mark">match</mark> is wrapped
        </h2>
        <p className="dw-lead">
          {loading ? 'Checking the list twice…' : 'Only you will see what is inside. Ready when you are.'}
        </p>

        {step.kind === 'error' && (
          <p className="message error rv-error" role="alert">
            {apiMessage(step)}
          </p>
        )}

        <div className="dw-actions rv-main-actions">
          {step.kind === 'error' ? (
            step.canRetry && (
              <button type="button" className="dw-btn" onClick={() => act({ type: 'retry' })}>
                Try again
              </button>
            )
          ) : (
            <button type="button" className="dw-btn" disabled={loading || step.kind === 'confirm'} onClick={() => act({ type: 'open' })}>
              {loading ? 'Opening…' : 'Open my gift'}
            </button>
          )}
          {back}
        </div>
      </div>
      <KnitHem />

      {step.kind === 'confirm' && (
        <div
          className="dw-sheet"
          role="dialog"
          aria-modal="true"
          aria-labelledby="rv-confirm-title"
          aria-describedby="rv-confirm-text"
          onKeyDown={(e) => {
            if (e.key === 'Escape') act({ type: 'cancel' })
          }}
        >
          <h3 id="rv-confirm-title">Before you peek</h3>
          <p id="rv-confirm-text">
            Once anyone looks at their match, people can no longer be removed from this group. Everyone keeps the match
            they were given.
          </p>
          <div className="dw-actions">
            <button type="button" className="dw-btn" onClick={() => act({ type: 'confirm' })}>
              Open it
            </button>
            <button type="button" className="dw-btn dw-btn--soft" autoFocus onClick={() => act({ type: 'cancel' })}>
              Not yet
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

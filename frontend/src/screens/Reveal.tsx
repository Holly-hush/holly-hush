import type { GroupState } from '@holly-hush/shared'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Api } from '../api/client.ts'
import { apiMessage, ApiError } from '../api/errors.ts'
import { ideaUrl, shopSearchUrl, suggestIdeas } from '../gifts.ts'
import { formatBudget, initialStep, revealBody, revealReducer, type RevealEvent, type RevealStep } from '../reveal.ts'
import { dayView, type DayView } from '../finalReveal.ts'
import { useGroup } from '../useGroup.ts'
import { CHARACTER_PICTURE } from '../ui/Characters.tsx'

/** Which picture sits beside the screen. */
export type RevealScene = 'wrapped' | 'quiet' | 'globe'

const WISH_ICONS = ['scarf', 'chocolate', 'book'] as const

function GiftOutline() {
  return (
    <svg className="rv-gift-icon" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="4" y="12" width="24" height="16" rx="1.5" />
        <rect x="2.5" y="8" width="27" height="5" rx="1.5" />
        <path d="M16 8v20M16 8c-2-5-9-5-8-1.5.6 2 5 1.5 8 1.5zm0 0c2-5 9-5 8-1.5-.6 2-5 1.5-8 1.5z" />
      </g>
    </svg>
  )
}

function Padlock({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 40 46" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="rv-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe9a6" />
          <stop offset="1" stopColor="#c8892c" />
        </linearGradient>
      </defs>
      <path d="M10 20v-6a10 10 0 0 1 20 0v6" fill="none" stroke="url(#rv-gold)" strokeWidth="4" strokeLinecap="round" />
      <rect x="4" y="19" width="32" height="24" rx="5" fill="url(#rv-gold)" stroke="#8a5a1a" strokeWidth="1" />
      <circle cx="20" cy="29" r="3.2" fill="#3b2410" />
      <path d="M18.8 30h2.4l.8 7h-4z" fill="#3b2410" />
    </svg>
  )
}

/**
 * See who you are Secret Santa for. The group's state decides where it starts (see reveal.ts). The name and wishlist exist only in
 * this component's state: never stored, logged, copied or put in a URL. Leaving the screen discards them, and opening it again asks the
 * server again, which gives the same answer each time.
 */
export function Reveal({
  api,
  groupId,
  onScene,
  onState,
  onBack,
  onPairs,
}: {
  api: Api
  groupId: string
  onScene?: (scene: RevealScene) => void
  onState?: (state: GroupState | null) => void
  onBack: () => void
  onPairs?: () => void
}) {
  const { status, error } = useGroup(api, groupId)
  useEffect(() => {
    onState?.(status?.state ?? null)
  }, [status?.state, onState])

  if (!status) {
    return error ? (
      <p className="message error" role="alert">
        {apiMessage(error)}
      </p>
    ) : null
  }
  return <RevealBody api={api} groupId={groupId} groupState={status.state} day={dayView(status)} budgetInr={status.budgetInr} onScene={onScene} onBack={onBack} onPairs={onPairs} />
}

function RevealBody({
  api,
  groupId,
  groupState,
  day,
  budgetInr,
  onScene,
  onBack,
  onPairs,
}: {
  api: Api
  groupId: string
  groupState: GroupState
  day: DayView
  budgetInr?: number
  onScene?: (scene: RevealScene) => void
  onBack: () => void
  onPairs?: () => void
}) {
  const [step, setStep] = useState<RevealStep>(() => initialStep(groupState))
  const alive = useRef(true)
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const scene: RevealScene = step.kind === 'waiting' ? 'quiet' : step.kind === 'revealed' ? 'globe' : 'wrapped'
  useEffect(() => {
    onScene?.(scene)
  }, [scene, onScene])
  useEffect(() => () => onScene?.('wrapped'), [onScene])
  useEffect(() => {
    if (step.kind === 'revealed') heading.current?.focus()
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

  if (step.kind === 'waiting') {
    return (
      <div className="rv quiet">
        <h1 className="rv-title">Not drawn yet</h1>
        <p className="rv-lead">
          The host has not drawn names yet.
          <br />
          Come back after the draw to open your gift.
        </p>
        <button type="button" className="rv-pill" onClick={onBack}>
          Back to the group
        </button>
      </div>
    )
  }

  if (step.kind === 'revealed') {
    return (
      <div className="rv revealed">
        <p className="rv-intro">
          This Christmas, you are the
          <br />
          Secret Santa for
        </p>
        {step.receiverCharacter && <img className="rv-character" src={CHARACTER_PICTURE(step.receiverCharacter)} alt="" />}
        <h1 className="rv-name" ref={heading} tabIndex={-1}>
          {step.receiverName}
        </h1>
        <div className="rv-rule" aria-hidden="true">
          <i />
          <b>✦</b>
          <i />
        </div>
        <h2 className="rv-sub">Their wishlist</h2>
        {step.wishlist.length > 0 ? (
          <ul className="rv-wishes">
            {step.wishlist.map((item, i) => (
              <li key={i}>
                <img src={`/art/wish/${WISH_ICONS[i % WISH_ICONS.length]}.png`} alt="" />
                <span className="rv-dot" aria-hidden="true">
                  •
                </span>
                <span className="rv-wish">{item}</span>
                {shopSearchUrl(item) && (
                  <a
                    className="rv-shop"
                    href={shopSearchUrl(item) ?? undefined}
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
            ))}
          </ul>
        ) : (
          <p className="rv-empty">No wishlist yet. A thoughtful surprise works just as well.</p>
        )}
        <h2 className="rv-sub rv-ideas-title">Santa’s little ideas</h2>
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
        <p className="rv-shop-note"><a href="#/gifts">More gift ideas ›</a></p>
        <p className="rv-note">
          <Padlock className="rv-lock" />
          Keep it secret. This page forgets the name as soon as you leave it.
        </p>
        <div className="rv-row">
          <button type="button" className="rv-btn" onClick={() => setStep({ kind: 'ready', needsConfirm: false })}>
            Hide my match
          </button>
          {onPairs && groupState === 'LOCKED' && (
            <button type="button" className="rv-pill small" onClick={onPairs}>
              {day.kind === 'open' ? 'Everyone’s pairs' : 'Reveal day'}
            </button>
          )}
          <button type="button" className="rv-pill small" onClick={onBack}>
            Back to the group
          </button>
        </div>
      </div>
    )
  }

  const loading = step.kind === 'loading'
  const sheet =
    step.kind === 'confirm'
      ? createPortal(
          <div
            className="rv-scrim"
            role="presentation"
            onMouseDown={(e) => e.target === e.currentTarget && act({ type: 'cancel' })}
            onKeyDown={(e) => e.key === 'Escape' && act({ type: 'cancel' })}
          >
            <div className="rv-sheet" role="dialog" aria-modal="true" aria-labelledby="rv-sheet-title" aria-describedby="rv-sheet-text">
              <Padlock className="rv-sheet-lock" />
              <h2 id="rv-sheet-title">Before you peek</h2>
              <p id="rv-sheet-text">Once anyone looks at their match, people can no longer be removed.</p>
              <div className="rv-sheet-actions">
                <button type="button" className="rv-pill small" autoFocus onClick={() => act({ type: 'cancel' })}>
                  Cancel
                </button>
                <button type="button" className="rv-btn confirm" onClick={() => act({ type: 'confirm' })}>
                  Confirm
                </button>
              </div>
            </div>
          </div>,
          document.querySelector('.scene-shell') ?? document.body,
        )
      : null

  return (
    <div className="rv wrapped" aria-busy={loading}>
      <p className="rv-kicker">Secret Santa</p>
      <h1 className="rv-title">Your match is wrapped</h1>
      <p className="rv-lead">{loading ? 'Checking the list twice…' : 'Only you can see what’s inside.'}</p>
      {step.kind === 'error' && (
        <p className="message error rv-error" role="alert">
          {apiMessage(step)}
        </p>
      )}
      {step.kind === 'error' ? (
        step.canRetry && (
          <button type="button" className="rv-cta" onClick={() => act({ type: 'retry' })}>
            Try again
          </button>
        )
      ) : (
        <button type="button" className="rv-cta" disabled={loading || step.kind === 'confirm'} onClick={() => act({ type: 'open' })}>
          <GiftOutline />
          {loading ? 'Opening…' : 'Open my gift'}
        </button>
      )}
      <button type="button" className="rv-back" onClick={onBack}>
        Back to the group
      </button>
      {sheet}
    </div>
  )
}


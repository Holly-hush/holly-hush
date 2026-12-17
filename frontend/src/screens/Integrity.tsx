import type { IntegrityResponse } from '@holly-hush/shared'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Api } from '../api/client.ts'
import { ApiError, apiMessage } from '../api/errors.ts'
import { allPassed, countLine, integrityRows } from '../integrity.ts'
import { useGroup } from '../useGroup.ts'
import { HollyBranch, HollyFlourish } from '../ui/Ornaments.tsx'

type Answer = { kind: 'loading' } | { kind: 'done'; answer: IntegrityResponse } | { kind: 'error'; error: ApiError }

/**
 * A member checks that the draw is valid without seeing who got whom. The screen holds four yes/no flags and two counts
 * and nothing else: no name, no pair, no id.
 */
export function Integrity({
  api,
  groupId,
  onState,
  onHost,
  onBack,
  onReveal,
}: {
  api: Api
  groupId: string
  onState?: (state: 'OPEN' | 'DRAWN' | 'LOCKED' | null) => void
  onHost?: (isHost: boolean) => void
  onBack: () => void
  onReveal: () => void
}) {
  const { status } = useGroup(api, groupId)
  const [result, setResult] = useState<Answer>({ kind: 'loading' })
  const alive = useRef(true)
  const latest = useRef(0)

  useEffect(() => {
    onState?.(status?.state ?? null)
    if (status) onHost?.(status.me.role === 'HOST')
  }, [status, onState, onHost])

  const check = useCallback(() => {
    // Only the newest request may change the screen; a slow earlier answer is ignored.
    const mine = ++latest.current
    const current = () => alive.current && latest.current === mine
    setResult({ kind: 'loading' })
    api.integrity(groupId).then(
      (answer) => current() && setResult({ kind: 'done', answer }),
      (err) => current() && setResult({ kind: 'error', error: err instanceof ApiError ? err : new ApiError(0, 'UNKNOWN') }),
    )
  }, [api, groupId])

  useEffect(() => {
    alive.current = true
    check()
    return () => {
      alive.current = false
    }
  }, [check])

  const back = (
    <button type="button" className="ig-back" onClick={onBack}>
      <span aria-hidden="true">←</span> <u>{status ? status.name : 'Back to the group'}</u>
    </button>
  )
  const state = result.kind === 'done' ? result.answer.state : status?.state

  return (
    <div className="ig">
      {back}
      <div className="ig-head">
        <h1 className="ig-title">Check the draw</h1>
        {(state === 'DRAWN' || state === 'LOCKED') && <span className={`ig-pill ${state.toLowerCase()}`}>{state === 'DRAWN' ? 'Drawn' : '🔒 Locked'}</span>}
      </div>
      <p className="ig-lead">See that the draw is fair. Nobody’s match is shown.</p>

      {result.kind === 'loading' && (
        <section className="ig-card ig-quiet" role="status" aria-busy="true">
          <p className="ig-sparkle" aria-hidden="true">
            ✦ ✧ ✦
          </p>
          <p className="ig-quiet-text">Checking the list twice…</p>
        </section>
      )}

      {result.kind === 'error' && (
        <section className="ig-card ig-quiet" role="alert">
          {result.error.code === 'WRONG_STATE' ? (
            <>
              <h2 className="ig-h">Not drawn yet</h2>
              <HollyFlourish id="ign" />
              <p className="ig-quiet-text">The host has not drawn names yet. Come back after the draw.</p>
            </>
          ) : (
            <>
              <p className="ig-quiet-text">{apiMessage(result.error)}</p>
              <button type="button" className="ig-pill-btn" onClick={check}>
                Try again
              </button>
            </>
          )}
        </section>
      )}

      {result.kind === 'done' && <Result answer={result.answer} />}

      <div className="ig-row">
        <button type="button" className="ig-btn" onClick={onBack}>
          Back to the group
        </button>
        {result.kind === 'done' && (
          <button type="button" className="ig-pill-btn" onClick={onReveal}>
            {result.answer.state === 'DRAWN' ? 'Reveal my match' : 'See my match'}
          </button>
        )}
      </div>
    </div>
  )
}

function Result({ answer }: { answer: IntegrityResponse }) {
  const passed = allPassed(answer)
  return (
    <section className={`ig-card${passed ? '' : ' failed'}`} aria-labelledby="ig-h">
      <HollyBranch side="right" id="igb" />
      <h2 id="ig-h" className="ig-h">
        {passed ? 'The draw is valid' : 'The draw needs a look'}
      </h2>
      <HollyFlourish id="igf" />
      <p className="ig-ribbon">
        <span>{passed ? 'All checks passed' : 'A check did not pass'}</span>
      </p>
      <ul className="ig-checks" aria-label="Checks">
        {integrityRows(answer.checks).map((row) => (
          <li key={row.label} className={row.ok ? 'ok' : 'bad'}>
            <span className="ig-mark" aria-hidden="true">
              {row.ok ? '✓' : '✕'}
            </span>
            <span>{row.label}</span>
            <span className="sr-only">{row.ok ? 'passed' : 'did not pass'}</span>
          </li>
        ))}
      </ul>
      <p className="ig-counts">
        <span>{countLine(answer.memberCount, 'person', 'people')}</span>
        <span>{countLine(answer.assignmentCount, 'match made', 'matches made')}</span>
      </p>
      <p className="ig-privacy">
        <span aria-hidden="true">🔒</span> This page shows counts and yes/no checks only. It never shows who got whom.
      </p>
      {answer.state === 'LOCKED' && <p className="ig-privacy">Names have been revealed, so nobody can be removed.</p>}
      {!passed && <p className="ig-privacy warn">Tell the host. Nothing here shows who is affected.</p>}
    </section>
  )
}

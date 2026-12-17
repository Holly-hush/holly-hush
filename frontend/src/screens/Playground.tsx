import { LIMITS } from '@holly-hush/shared'
import { useState } from 'react'
import { choices, describeProblem, labelsFor, nameOf, pairKey } from '../exclusions.ts'
import {
  PRESETS,
  addBlock,
  addPerson,
  checkRows,
  closePeek,
  describeNotice,
  drawNames,
  initialPlayground,
  peekAs,
  peekView,
  phaseHelp,
  pickFirst,
  pickSecond,
  removeBlock,
  removePerson,
  type Phase,
  type PlayState,
  type PresetName,
} from '../playground.ts'
import { Banner, KnitHem, LightString, SantaHat } from './DrawKit.tsx'
import './draw-kit.css'
import './playground.css'

const STAGES: { phase: Phase; label: string }[] = [
  { phase: 'OPEN', label: 'Set up' },
  { phase: 'DRAWN', label: 'Drawn' },
  { phase: 'LOCKED', label: 'Locked' },
]

/**
 * The playground: a no-login demo that runs the real draw and repair code in the browser with made-up people.
 * It calls no backend and stores nothing. It is labelled as a demo on screen. The draw is never shown as a whole:
 * the screen shows the integrity checks, and lets you peek at one made-up person's own match at a time.
 */
export function Playground({ onBack, onStart }: { onBack?: () => void; onStart?: () => void }) {
  const [state, setState] = useState<PlayState>(() => initialPlayground())
  const labels = labelsFor(state.people)
  const open = state.phase === 'OPEN'
  const stuck = new Set(state.notice?.kind === 'impossible' ? state.notice.stuck : [])
  const view = peekView(state)
  const currentStage = STAGES.findIndex((s) => s.phase === state.phase)

  // Randomness is used here, in the handlers, never inside a state updater.
  const run = (next: PlayState) => setState(next)
  const reset = (preset: PresetName) => run(initialPlayground(preset))

  return (
    <section className="dw-card pg-card">
      <LightString />
      <Banner />
      <div className="pg-head">
        <SantaHat />
        <div>
          <p className="dw-kicker">Demo · no sign-in</p>
          <h2 className="dw-title">
            Try a <mark className="dw-mark">draw</mark>
          </h2>
        </div>
      </div>
      <p className="dw-lead pg-pad">
        Made-up people. Nothing is saved or sent anywhere. This runs the same draw and repair code as the real app.
      </p>

      <ol className="pg-steps pg-pad" aria-label="Stages of a group">
        {STAGES.map((stage, i) => (
          <li key={stage.phase} className={i < currentStage ? 'is-done' : i === currentStage ? 'is-current' : ''} aria-current={i === currentStage ? 'step' : undefined}>
            <span>{i + 1}</span> {stage.label}
          </li>
        ))}
      </ol>
      <p className="pg-help pg-pad">{phaseHelp(state.phase)}</p>

      {state.notice && state.notice.kind !== 'drawn' && (
        <p
          key={state.shake + state.notice.kind}
          className={`pg-notice pg-pad${state.notice.kind === 'repaired' ? ' is-good' : ''}`}
          role={state.notice.kind === 'repaired' ? 'status' : 'alert'}
        >
          {describeNotice(state.notice, state.people)}
        </p>
      )}

      <h3 className="pg-h pg-pad">People ({state.people.length})</h3>
      <ul className="pg-people pg-pad" aria-label="People in the demo group">
        {state.people.map((p) => (
          <li key={p.memberId} className={`dw-chip pg-person${stuck.has(p.memberId) ? ' is-stuck' : ''}`}>
            {nameOf(labels, p.memberId)}
            <button
              type="button"
              className="pg-x"
              aria-label={`Remove ${nameOf(labels, p.memberId)}`}
              onClick={() => run(removePerson(state, p.memberId))}
            >
              ✕
            </button>
          </li>
        ))}
        {open && (
          <li>
            <button
              type="button"
              className="dw-chip dw-chip--gold pg-add"
              disabled={state.people.length >= LIMITS.members.max}
              onClick={() => run(addPerson(state))}
            >
              + Add a person
            </button>
          </li>
        )}
      </ul>

      {open ? (
        <fieldset className="pg-block pg-pad">
          <legend className="sr-only">Block a pair</legend>
          <h3 className="pg-h">Who should not draw each other?</h3>
          <div className="pg-pickers">
            <label className="pg-field">
              <span>First person</span>
              <select value={state.first} onChange={(e) => run(pickFirst(state, e.target.value))}>
                <option value="">Choose…</option>
                {choices(state.people, state.blocks, state.second).map((c) => (
                  <option key={c.memberId} value={c.memberId} disabled={c.disabled}>
                    {c.label}
                    {c.note ? ` (${c.note})` : ''}
                  </option>
                ))}
              </select>
            </label>
            <label className="pg-field">
              <span>Second person</span>
              <select value={state.second} onChange={(e) => run(pickSecond(state, e.target.value))}>
                <option value="">Choose…</option>
                {choices(state.people, state.blocks, state.first).map((c) => (
                  <option key={c.memberId} value={c.memberId} disabled={c.disabled}>
                    {c.label}
                    {c.note ? ` (${c.note})` : ''}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {state.problem && (
            <p key={state.shake} className="pg-notice" role="alert">
              {describeProblem(state.problem)}
            </p>
          )}
          <button type="button" className="dw-btn dw-btn--soft pg-center" disabled={state.first === '' || state.second === ''} onClick={() => run(addBlock(state))}>
            Block this pair
          </button>
          {state.blocks.length > 0 && (
            <ul className="pg-pairs" aria-label="Blocked pairs">
              {state.blocks.map((b) => {
                const a = nameOf(labels, b.memberAId)
                const c = nameOf(labels, b.memberBId)
                return (
                  <li key={pairKey(b.memberAId, b.memberBId)} className="pg-pair">
                    <span className="dw-chip">{a}</span>
                    <span className="pg-apart" aria-hidden="true">≠</span>
                    <span className="dw-chip">{c}</span>
                    <button
                      type="button"
                      className="pg-x pg-x-pair"
                      aria-label={`Remove the pair ${a} and ${c}`}
                      onClick={() => run(removeBlock(state, b.memberAId, b.memberBId))}
                    >
                      ✕
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </fieldset>
      ) : (
        <p className="pg-help pg-pad">
          {state.blocks.length} blocked pair{state.blocks.length === 1 ? '' : 's'}, set before the draw.
        </p>
      )}

      {open && (
        <div className="dw-actions">
          <button type="button" className="dw-btn" onClick={() => run(drawNames(state))}>
            Draw names
          </button>
        </div>
      )}

      {state.checks && (
        <div className="pg-panel pg-pad" role="region" aria-label="Integrity checks">
          <h3 className="pg-h">Integrity checks</h3>
          <ul className="pg-checks">
            {checkRows(state.checks).map((row) => (
              <li key={row.label} className={row.ok ? 'is-ok' : 'is-bad'}>
                <span className="pg-tick" aria-hidden="true">{row.ok ? '✓' : '✕'}</span>
                {row.label}
                <span className="sr-only">{row.ok ? ': passed' : ': failed'}</span>
              </li>
            ))}
          </ul>
          <p className="pg-count">
            {state.checks.memberCount} people · {state.checks.assignmentCount} matches. Flags and counts only: the checks never show who has whom.
          </p>
        </div>
      )}

      {state.assignment && (
        <div className="pg-peek pg-pad">
          <h3 className="pg-h">Peek as one person</h3>
          <p className="pg-help">
            In the real app you only ever see your own match. Here you can look as one made-up person at a time. Looking locks the group.
          </p>
          <ul className="pg-people">
            {state.people.map((p) => (
              <li key={p.memberId}>
                <button
                  type="button"
                  className={`dw-chip pg-peek-btn${state.peeking === p.memberId ? ' is-on' : ''}`}
                  aria-pressed={state.peeking === p.memberId}
                  onClick={() => run(peekAs(state, p.memberId))}
                >
                  {nameOf(labels, p.memberId)}
                </button>
              </li>
            ))}
          </ul>
          {view && (
            <div className="pg-result" role="status">
              <p className="pg-result-lead">{view.name}'s match is</p>
              <p className="pg-result-name">
                <mark className="dw-mark">{view.receiver}</mark>
              </p>
              <button type="button" className="dw-btn dw-btn--soft" onClick={() => run(closePeek(state))}>
                Close and forget
              </button>
            </div>
          )}
        </div>
      )}

      <div className="pg-presets pg-pad">
        <p className="pg-help">Start again with an example:</p>
        <ul className="pg-people">
          {(Object.keys(PRESETS) as PresetName[]).map((name) => (
            <li key={name}>
              <button type="button" className="dw-chip pg-peek-btn" onClick={() => reset(name)}>
                {PRESETS[name].label}
              </button>
            </li>
          ))}
        </ul>
      </div>

      {(onStart || onBack) && (
        <div className="dw-actions">
          {onStart && (
            <button type="button" className="dw-btn" onClick={onStart}>
              Start a real group
            </button>
          )}
          {onBack && (
            <button type="button" className="dw-btn dw-btn--soft" onClick={onBack}>
              Back
            </button>
          )}
        </div>
      )}
      <KnitHem />
    </section>
  )
}

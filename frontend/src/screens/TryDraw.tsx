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
  pickFirst,
  pickSecond,
  removeBlock,
  removePerson,
  type Phase,
  type PlayState,
  type PresetName,
} from '../playground.ts'
import { Modal } from '../ui/Shell.tsx'

const STAGES: { phase: Phase; label: string }[] = [
  { phase: 'OPEN', label: 'Set up' },
  { phase: 'DRAWN', label: 'Drawn' },
  { phase: 'LOCKED', label: 'Locked' },
]

/** Short wording for the four checks, in the order checkRows gives them. */
const CHECK_TEXT = ['Everyone gives once', 'Everyone receives once', 'Nobody drew themselves', 'No blocked pair matched']

function Sprig({ side }: { side: 'left' | 'right' }) {
  return (
    <svg className={`td-sprig ${side}`} viewBox="0 0 120 70" aria-hidden="true" focusable="false">
      <g fill="#2f6a3a" stroke="#d8aa56" strokeWidth="0.8">
        <path d="M6 36c20-8 42-10 66-4-18 4-40 8-66 4z" />
        <path d="M14 22c18-2 36 2 54 12-20-2-40-4-54-12z" />
        <path d="M14 50c18 2 36-2 54-12-20 2-40 4-54 12z" />
      </g>
      <circle cx="78" cy="30" r="5" fill="#c4162f" />
      <circle cx="86" cy="38" r="5" fill="#c4162f" />
      <circle cx="74" cy="42" r="4" fill="#c4162f" />
    </svg>
  )
}

/**
 * Try a draw: a no-sign-in demo that runs the real draw and repair code in the browser with made-up people. It calls no
 * backend and stores nothing. The draw is never shown as a whole: the screen shows the integrity checks (flags and counts),
 * and lets you peek at one made-up person's own match at a time, which locks the group like the real app.
 */
export function TryDraw({ onBack }: { onBack: () => void }) {
  const [state, setState] = useState<PlayState>(() => initialPlayground())
  const labels = labelsFor(state.people)
  const open = state.phase === 'OPEN'
  const stuck = new Set(state.notice?.kind === 'impossible' ? state.notice.stuck : [])
  const view = peekView(state)
  const current = STAGES.findIndex((s) => s.phase === state.phase)
  // Randomness is used here, in the handlers, never inside a state updater.
  const run = (next: PlayState) => setState(next)
  const reset = (preset: PresetName) => run(initialPlayground(preset))
  const notice = state.notice && state.notice.kind !== 'drawn' ? state.notice : null
  const bad = notice !== null && notice.kind !== 'repaired'

  return (
    <div className="td">
      <h1 className="td-title">{open ? 'Try a draw' : state.phase === 'DRAWN' ? 'Drawn' : 'Locked'}</h1>
      <p className="td-lead">Made-up people. Nothing is saved or sent anywhere.</p>

      <ol className="td-steps" aria-label="Stages of a group">
        {STAGES.map((stage, i) => (
          <li key={stage.phase} className={i < current ? 'done' : i === current ? 'now' : ''} aria-current={i === current ? 'step' : undefined}>
            <span className="td-lab">
              <span className="td-dot" aria-hidden="true" />
              {stage.label}
            </span>
          </li>
        ))}
      </ol>

      {open ? (
        <>
          <section className="td-card td-people">
            <h2>People ({state.people.length})</h2>
            <ul>
              {state.people.map((p) => (
                <li key={p.memberId} className={`td-chip${stuck.has(p.memberId) ? ' stuck' : ''}`}>
                  {nameOf(labels, p.memberId)}
                  <button type="button" aria-label={`Remove ${nameOf(labels, p.memberId)}`} onClick={() => run(removePerson(state, p.memberId))}>
                    ✕
                  </button>
                </li>
              ))}
              <li>
                <button type="button" className="td-add" disabled={state.people.length >= LIMITS.members.max} onClick={() => run(addPerson(state))}>
                  + Add a person
                </button>
              </li>
            </ul>
          </section>

          <section className="td-card td-block">
            <h2>Who should not draw each other?</h2>
            <div className="td-pickers">
              <select aria-label="First person" value={state.first} onChange={(e) => run(pickFirst(state, e.target.value))}>
                <option value="">First person</option>
                {choices(state.people, state.blocks, state.second).map((c) => (
                  <option key={c.memberId} value={c.memberId} disabled={c.disabled}>
                    {c.label}
                    {c.note ? ` (${c.note})` : ''}
                  </option>
                ))}
              </select>
              <select aria-label="Second person" value={state.second} onChange={(e) => run(pickSecond(state, e.target.value))}>
                <option value="">Second person</option>
                {choices(state.people, state.blocks, state.first).map((c) => (
                  <option key={c.memberId} value={c.memberId} disabled={c.disabled}>
                    {c.label}
                    {c.note ? ` (${c.note})` : ''}
                  </option>
                ))}
              </select>
              <button type="button" className="td-addpair" disabled={state.first === '' || state.second === ''} onClick={() => run(addBlock(state))}>
                Add pair
              </button>
            </div>
            {state.problem && (
              <p key={state.shake} className="td-problem" role="alert">
                {describeProblem(state.problem)}
              </p>
            )}
            {state.blocks.length > 0 && (
              <ul className="td-pairs" aria-label="Blocked pairs">
                {state.blocks.map((b) => {
                  const a = nameOf(labels, b.memberAId)
                  const c = nameOf(labels, b.memberBId)
                  return (
                    <li key={pairKey(b.memberAId, b.memberBId)}>
                      <span>{a}</span>
                      <span className="td-arrows" aria-label="and">
                        ↔
                      </span>
                      <span>{c}</span>
                      <button type="button" aria-label={`Remove the pair ${a} and ${c}`} onClick={() => run(removeBlock(state, b.memberAId, b.memberBId))}>
                        Remove <b aria-hidden="true">✕</b>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          {notice && (
            <p key={state.shake + notice.kind} className={`td-alert${bad ? '' : ' good'}`} role="alert">
              <span aria-hidden="true">{bad ? '⚠' : '✓'}</span>
              {describeNotice(notice, state.people)}
            </p>
          )}

          <div className="td-drawrow">
            <Sprig side="left" />
            <button type="button" className="td-draw" onClick={() => run(drawNames(state))}>
              Draw the names
            </button>
            <Sprig side="right" />
          </div>
          <p className="td-presets">
            {(Object.keys(PRESETS) as PresetName[]).map((name, i) => (
              <span key={name}>
                {i > 0 && <i aria-hidden="true">|</i>}
                <button type="button" onClick={() => reset(name)}>
                  {name === 'couples' ? 'Couples' : 'Stuck example'}
                </button>
              </span>
            ))}
            <span>
              <i aria-hidden="true">|</i>
              <button type="button" onClick={onBack}>
                Back to Playground
              </button>
            </span>
          </p>
        </>
      ) : (
        <section className="td-card td-drawn">
          <p className="td-ribbon">
            <Sprig side="left" />
            <span>{state.phase === 'DRAWN' ? 'Names are drawn' : 'Someone has peeked'}</span>
            <Sprig side="right" />
          </p>
          {state.checks && (
            <ul className="td-checks" aria-label="Integrity checks">
              {checkRows(state.checks).map((row, i) => (
                <li key={row.label} className={row.ok ? 'ok' : 'bad'}>
                  <span aria-hidden="true">{row.ok ? '✓' : '✕'}</span>
                  {CHECK_TEXT[i] ?? row.label}
                  <span className="sr-only">{row.ok ? ': passed' : ': failed'}</span>
                </li>
              ))}
            </ul>
          )}
          {state.notice?.kind === 'repaired' && (
            <div className="td-repaired" role="status">
              <span className="td-badge">Before the first peek</span>
              <p>
                {state.notice.name} left. {state.notice.changed} {state.notice.changed === 1 ? 'person' : 'people'} got a new match, {state.notice.preserved} kept theirs.
              </p>
            </div>
          )}
          {bad && notice && (
            <p className="td-alert" role="alert">
              <span aria-hidden="true">⚠</span>
              {describeNotice(notice, state.people)}
            </p>
          )}
          <ul className="td-rows" aria-label="People in the demo group">
            {state.people.map((p) => (
              <li key={p.memberId}>
                <span>{nameOf(labels, p.memberId)}</span>
                <button type="button" className="td-remove" disabled={state.phase === 'LOCKED'} aria-label={`Remove ${nameOf(labels, p.memberId)}`} onClick={() => run(removePerson(state, p.memberId))}>
                  Remove
                </button>
                <button type="button" className="td-peek" onClick={() => run(peekAs(state, p.memberId))}>
                  Peek
                </button>
              </li>
            ))}
          </ul>
          {state.phase === 'LOCKED' && <p className="td-locked">People can no longer be removed.</p>}
          <p className="td-presets">
            <button type="button" onClick={() => reset('couples')}>
              Start again
            </button>
            <span>
              <i aria-hidden="true">|</i>
              <button type="button" onClick={onBack}>
                Back to Playground
              </button>
            </span>
          </p>
        </section>
      )}

      {view && (
        <Modal title={`${view.name}’s match is ${view.receiver}`} onClose={() => run(closePeek(state))}>
          <img className="td-peek-globe" src="/art/toy-globe.webp" alt="" />
          <p>The first peek locks the group.</p>
          <div className="actions">
            <button type="button" autoFocus onClick={() => run(closePeek(state))}>
              Close
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

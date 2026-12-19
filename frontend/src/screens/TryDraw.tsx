import { LIMITS } from '@holly-hush/shared'
import { useEffect, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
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
import { canStress, describeStop, stressHelp, stressIt, summarize, type StressResult } from '../stress.ts'
import { HollyBranch, HollyFlourish } from '../ui/Ornaments.tsx'
import { useTheme } from '../ui/ThemeMenu.tsx'

const STAGES: { phase: Phase; label: string }[] = [
  { phase: 'OPEN', label: 'Set up' },
  { phase: 'DRAWN', label: 'Drawn' },
  { phase: 'LOCKED', label: 'Locked' },
]

/** A made-up group already at the chosen stage, so the Playground can open straight onto it. */
function startState(phase: Phase): PlayState {
  let s = initialPlayground()
  if (phase === 'OPEN') return s
  s = drawNames(s)
  const first = s.people[0]
  if (phase === 'LOCKED' && s.assignment && first) s = closePeek(peekAs(s, first.memberId))
  return s
}

/** Short wording for the four checks, in the order checkRows gives them. */
const CHECK_TEXT = ['Everyone gives once', 'Everyone receives once', 'Nobody drew themselves', 'No blocked pair matched']

/**
 * Try a draw: a no-sign-in demo that runs the real draw and repair code in the browser with made-up people. It calls no
 * backend and stores nothing. The draw is never shown as a whole: the screen shows the integrity checks (flags and counts),
 * and lets you peek at one made-up person's own match at a time, which locks the group like the real app.
 */
export function TryDraw({ onBack, startAt = 'OPEN' }: { onBack: () => void; startAt?: Phase }) {
  const [state, setState] = useState<PlayState>(() => startState(startAt))
  // The last stress run: names and counts only, never who got whom. Any other action clears it.
  const [report, setReport] = useState<Pick<StressResult, 'steps' | 'stopped'> | null>(null)
  const labels = labelsFor(state.people)
  const open = state.phase === 'OPEN'
  const stuck = new Set(state.notice?.kind === 'impossible' ? state.notice.stuck : [])
  const view = peekView(state)
  const current = STAGES.findIndex((s) => s.phase === state.phase)
  // Randomness is used here, in the handlers, never inside a state updater.
  const run = (next: PlayState) => {
    setReport(null)
    setState(next)
  }
  const stress = () => {
    const out = stressIt(state)
    setState(out.state)
    setReport({ steps: out.steps, stopped: out.stopped })
  }
  const stressOff = stressHelp(state)
  const totals = report ? summarize(report.steps) : null
  const reset = (preset: PresetName) => run(initialPlayground(preset))
  // The stage pills are links to the stages. Forward keeps this group (the draw and the first peek are the same actions as the
  // buttons below, so a blocked pair that cannot be drawn still shows its notice). Back loads a fresh made-up group at that stage.
  const goTo = (phase: Phase) => {
    if (phase === state.phase) return
    const order = STAGES.map((s) => s.phase)
    if (order.indexOf(phase) < order.indexOf(state.phase)) return run(startState(phase))
    let next = state.phase === 'OPEN' ? drawNames(state) : state
    if (phase === 'LOCKED' && next.phase === 'DRAWN' && next.assignment) {
      const first = next.people[0]
      if (first) next = closePeek(peekAs(next, first.memberId))
    }
    run(next)
  }
  const notice = state.notice && state.notice.kind !== 'drawn' ? state.notice : null
  const bad = notice !== null && notice.kind !== 'repaired'

  const links = (
    <p className="td-presets">
      {open ? (
        (Object.keys(PRESETS) as PresetName[]).map((name) => (
          <span key={name}>
            <button type="button" onClick={() => reset(name)}>
              {name === 'couples' ? 'Couples' : 'Stuck example'}
            </button>
          </span>
        ))
      ) : (
        <span>
          <button type="button" onClick={() => reset('couples')}>
            Start again
          </button>
        </span>
      )}
      <span>
        <button type="button" className="td-back" onClick={onBack}>
          Back to Playground
        </button>
      </span>
    </p>
  )

  return (
    <div className="td" data-draw-state={state.phase.toLowerCase()}>
      <h1 className="td-title">Try a draw</h1>
      <p className="td-lead">Made-up people. Nothing is saved or sent anywhere.</p>

      <ol className="td-steps" aria-label="Stages of a group">
        {STAGES.map((stage, i) => (
          <li key={stage.phase} className={i < current ? 'done' : i === current ? 'now' : ''} aria-current={i === current ? 'step' : undefined}>
            <button type="button" className="td-stepbtn" onClick={() => goTo(stage.phase)}>
              <span className="td-lab">
                <span className="td-dot" aria-hidden="true" />
                {stage.label}
              </span>
            </button>
          </li>
        ))}
      </ol>

      {open ? (
        <>
          <section className="td-card td-people">
            <HollyBranch side="right" id="tp" />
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
            <div key={state.shake + notice.kind} className="td-alert" role="alert">
              <span className="td-alert-icon" aria-hidden="true">
                ⚠
              </span>
              <div>
                <p>{describeNotice(notice, state.people)}</p>
              </div>
            </div>
          )}

          <div className="td-drawrow">
            <HollyBranch side="left" id="dl" />
            <button type="button" className="td-draw" onClick={() => run(drawNames(state))}>
              Draw the names
            </button>
            <HollyBranch side="right" id="dr" />
          </div>
        </>
      ) : (
        <section className="td-card td-drawn"><svg className="td-lights" viewBox="0 0 700 60" aria-hidden="true"><path d="M10 48 Q350 -14 690 48" fill="none" stroke="#caa35a" strokeWidth="1.5" />{[0.06,0.14,0.22,0.3,0.38,0.46,0.54,0.62,0.7,0.78,0.86,0.94].map((k) => (<circle key={k} cx={10 + 680 * k} cy={48 - 62 * (1 - Math.pow(2 * k - 1, 2)) * 0.5 + 2} r="3.6" fill="#ffd98a" />))}</svg><span className="td-snow" aria-hidden="true">❄</span>
          <h2 className="td-state">{state.phase === 'DRAWN' ? 'Drawn' : 'Locked'}</h2>
          <HollyFlourish id="tdf" />
          <p className="td-ribbon">
            <HollyBranch side="left" id="rl" />
            <span>{state.phase === 'DRAWN' ? 'Names are drawn' : 'Someone has peeked'}</span>
            <HollyBranch side="right" id="rr" />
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

          {state.phase === 'DRAWN' && (
            <div className="td-stress">
              <button type="button" className="td-stressbtn" disabled={!canStress(state)} onClick={stress}>
                Stress it
              </button>
              <p className="td-stresshelp">{stressOff ?? 'Drops people out one at a time and checks the draw after each one.'}</p>
            </div>
          )}
          {report && totals && (
            <section className="td-stressreport" role="status" aria-label="Stress test result">
              <h3>Stress test</h3>
              <p className="td-stresssum">
                {totals.removed === 0
                  ? 'Nobody could be removed.'
                  : `${totals.removed} ${totals.removed === 1 ? 'person' : 'people'} dropped out, ${totals.changed} ${totals.changed === 1 ? 'match' : 'matches'} changed. ${totals.allPassed ? 'All four checks passed every time.' : 'A check failed.'}`}
              </p>
              {report.steps.length > 0 && (
                <ol className="td-stresssteps" aria-label="Each drop-out">
                  {report.steps.map((step, i) => (
                    <li key={`${step.remaining}-${step.name}`} className={step.checksPass ? 'ok' : 'bad'} style={{ '--i': i } as CSSProperties}>
                      <span aria-hidden="true">{step.checksPass ? '✓' : '✕'}</span>
                      <span className="td-stepname">{step.name} left</span>
                      <span className="td-stepcount">
                        {step.changed} changed, {step.preserved} kept
                      </span>
                      <span className="sr-only">{step.checksPass ? ': checks passed' : ': a check failed'}</span>
                    </li>
                  ))}
                </ol>
              )}
              <p className="td-stressstop">{describeStop(report.stopped)}</p>
            </section>
          )}

          {state.notice?.kind === 'repaired' && !report && (
            <div className="td-status repaired" role="status">
              <h3>Repaired</h3>
              <HollyFlourish id="rp" />
              <img src="/art/td-gift.webp" alt="" />
              <span className="td-badge">Before the first peek</span>
              <p>
                {state.notice.name} left. {state.notice.changed} {state.notice.changed === 1 ? 'person' : 'people'} got a new match, {state.notice.preserved} kept theirs.
              </p>
            </div>
          )}
          {bad && notice && (
            <div className="td-alert" role="alert">
              <span className="td-alert-icon" aria-hidden="true">
                ⚠
              </span>
              <div>
                <p>{describeNotice(notice, state.people)}</p>
              </div>
            </div>
          )}
          {state.phase === 'LOCKED' ? (
            <div className="td-status locked">
              <span className="td-seal" aria-hidden="true">
                🔒
              </span>
              <p>People can no longer be removed.</p>
            </div>
          ) : (
            state.notice?.kind !== 'repaired' && <p className="td-hint">Pick a name to peek at their match. The first peek locks the group.</p>
          )}
        </section>
      )}

      {links}
      {view && <PeekSheet name={view.name} receiver={view.receiver} onClose={() => run(closePeek(state))} />}
    </div>
  )
}

/** One person's own match, shown like opening a gift. It exists only while it is on screen. */
function PeekSheet({ name, receiver, onClose }: { name: string; receiver: string; onClose: () => void }) {
  // Drawn inside the scene, so it shares the page's size units, and above the page, so the page's animation cannot trap it.
  const host = document.querySelector('.scene-shell')
  const theme = useTheme()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  if (!host) return null
  return createPortal(
    <div className="td-scrim" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="td-peekcard" role="dialog" aria-modal="true" aria-label={`${name}’s match`}>
        <h2>Peek</h2>
        <HollyFlourish id="pk" />
        <div className="td-gem">
          <img src={theme === 'light' ? '/art/light/peek-globe.webp' : '/art/td-globe.webp'} alt="" />
          <span className="td-spark s1" aria-hidden="true">
            ✦
          </span>
          <span className="td-spark s2" aria-hidden="true">
            ✦
          </span>
          <span className="td-spark s3" aria-hidden="true">
            ✦
          </span>
        </div>
        <p className="td-whose">{name}’s match is</p>
        <p className="td-who">{receiver}</p>
        <p className="td-note">The first peek locks the group.</p>
        <button type="button" className="td-close" autoFocus onClick={onClose}>
          Close
        </button>
      </div>
    </div>,
    host,
  )
}

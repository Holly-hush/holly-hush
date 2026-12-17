import type { Block, GroupState } from '@holly-hush/shared'
import { useEffect, useReducer, useRef } from 'react'
import type { Api } from '../api/client.ts'
import { apiMessage, ApiError } from '../api/errors.ts'
import { canSave, editorReducer, initialEditor, isDirty, type EditorEvent } from '../exclusionEditor.ts'
import { choices, describeProblem, fill, labelsFor, MAX_PAIRS, meter, nameOf, pairKey, type Person } from '../exclusions.ts'
import { Banner, KnitHem, LightString, SantaHat } from './DrawKit.tsx'
import './draw-kit.css'
import './exclusions.css'

const RING = 2 * Math.PI * 22

function Ring({ used }: { used: number }) {
  return (
    <svg className={`ex-ring is-${meter(used)}`} viewBox="0 0 56 56" aria-hidden="true" focusable="false">
      <circle className="ex-ring-track" cx="28" cy="28" r="22" fill="none" strokeWidth="6" />
      <circle
        className="ex-ring-bar"
        cx="28"
        cy="28"
        r="22"
        fill="none"
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={`${fill(used) * RING} ${RING}`}
        transform="rotate(-90 28 28)"
      />
      <text x="28" y="33" textAnchor="middle" className="ex-ring-text">
        {used}
      </text>
    </svg>
  )
}

/** Two linked rings with a slash: "these two are kept apart". */
function Apart() {
  return (
    <svg className="ex-apart" viewBox="0 0 32 20" aria-hidden="true" focusable="false">
      <circle cx="10" cy="10" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <circle cx="22" cy="10" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <path d="M5 17 L27 3" stroke="#ffd95e" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  )
}

/**
 * Screen 5: the host decides which pairs must never be matched. Host only, and only while the group is OPEN: after
 * the draw the list is frozen. The group page passes in the latest status (people, blocks, version) and refreshes
 * it when `onChanged` is called. Saving replaces the whole list. Only the host ever sees this list.
 */
export function Exclusions({
  api,
  groupId,
  people,
  blocks,
  version,
  groupState,
  isHost,
  onChanged,
  onBack,
}: {
  api: Api
  groupId: string
  people: readonly Person[]
  blocks: readonly Block[]
  version: number
  groupState: GroupState
  isHost: boolean
  onChanged?: () => void
  onBack?: () => void
}) {
  const [state, send] = useReducer(editorReducer, undefined, () => initialEditor(blocks, version))
  const alive = useRef(true)
  const labels = labelsFor(people)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  // Bring in a reloaded group (a new version or list) while keeping the host's unsaved edits.
  const signature = blocks.map((b) => pairKey(b.memberAId, b.memberBId)).join('|')
  useEffect(() => {
    send({ type: 'synced', blocks: [...blocks], version })
    // `signature` stands for the list: depending on `blocks` itself would run this on every render
  }, [signature, version]) // eslint-disable-line react-hooks/exhaustive-deps

  const back = onBack && (
    <button type="button" className="dw-btn dw-btn--soft" onClick={onBack}>
      Back to the group
    </button>
  )

  if (!isHost || groupState !== 'OPEN') {
    return (
      <section className="dw-card ex-card">
        <LightString />
        <Banner />
        <div className="ex-head">
          <SantaHat />
          <div>
            <p className="dw-kicker">Host tools</p>
            <h2 className="dw-title">
              Keeping people <mark className="dw-mark">apart</mark>
            </h2>
          </div>
        </div>
        <p className="dw-lead ex-pad">
          {!isHost
            ? 'Only the host can set which pairs must not be matched.'
            : 'The names have been drawn, so this list is now fixed.'}
        </p>
        {back && <div className="dw-actions">{back}</div>}
        <KnitHem />
      </section>
    )
  }

  async function save() {
    const { draft, version: expectedVersion } = state
    try {
      const response = await api.setExclusions(groupId, { expectedVersion, blocks: draft })
      if (!alive.current) return
      send({ type: 'saved', blocks: response.blocks, version: response.version })
      onChanged?.()
    } catch (err) {
      if (!alive.current) return
      const { status, code } = err instanceof ApiError ? err : { status: 0, code: 'UNKNOWN' }
      send({ type: 'failed', status, code })
      // A stale version means the group changed: ask the page to reload it, then the host can save again.
      if (code === 'VERSION_CONFLICT') onChanged?.()
    }
  }

  function act(event: EditorEvent) {
    send(event)
    if (event.type === 'save' && canSave(state, people)) void save()
  }

  const used = state.draft.length
  const full = used >= MAX_PAIRS
  const dirty = isDirty(state)
  const saving = state.phase === 'saving'
  const firstChoices = choices(people, state.draft, state.second)
  const secondChoices = choices(people, state.draft, state.first)
  const ready = state.first !== '' && state.second !== ''

  return (
    <section className="dw-card ex-card" aria-busy={saving}>
      <LightString />
      <Banner />
      <div className="ex-head">
        <SantaHat />
        <div>
          <p className="dw-kicker">Host tools</p>
          <h2 className="dw-title">
            Who should <mark className="dw-mark">not</mark> draw each other?
          </h2>
        </div>
      </div>
      <p className="dw-lead ex-pad">
        A blocked pair is never matched, in either direction. Good for partners or housemates. Only you can see this list.
      </p>

      <div className="ex-meter ex-pad">
        <Ring used={used} />
        <p className={`ex-meter-text is-${meter(used)}`}>
          <strong>
            {used} of {MAX_PAIRS}
          </strong>{' '}
          pairs{full ? ' (the limit)' : ''}
        </p>
      </div>

      <fieldset className="ex-add ex-pad" disabled={saving}>
        <legend className="sr-only">Add a pair</legend>
        <div className="ex-pickers">
          <label className="ex-field">
            <span>First person</span>
            <select value={state.first} onChange={(e) => act({ type: 'pickFirst', memberId: e.target.value })}>
              <option value="">Choose…</option>
              {firstChoices.map((c) => (
                <option key={c.memberId} value={c.memberId} disabled={c.disabled}>
                  {c.label}
                  {c.note ? ` (${c.note})` : ''}
                </option>
              ))}
            </select>
          </label>
          <Apart />
          <label className="ex-field">
            <span>Second person</span>
            <select value={state.second} onChange={(e) => act({ type: 'pickSecond', memberId: e.target.value })}>
              <option value="">Choose…</option>
              {secondChoices.map((c) => (
                <option key={c.memberId} value={c.memberId} disabled={c.disabled}>
                  {c.label}
                  {c.note ? ` (${c.note})` : ''}
                </option>
              ))}
            </select>
          </label>
        </div>

        {state.problem && (
          <p key={state.shake} className="ex-problem" role="alert">
            {describeProblem(state.problem)}
          </p>
        )}
        {!state.problem && full && (
          <p className="ex-problem is-soft" role="status">
            The list is full. Remove a pair to add another.
          </p>
        )}

        <button type="button" className="dw-btn dw-btn--soft ex-add-btn" disabled={!ready || full} onClick={() => act({ type: 'add', people })}>
          Block this pair
        </button>
      </fieldset>

      {state.draft.length === 0 ? (
        <p className="ex-empty ex-pad">No blocked pairs. Everyone can be matched with everyone.</p>
      ) : (
        <ul className="ex-list ex-pad" aria-label="Blocked pairs">
          {state.draft.map((block) => {
            const a = nameOf(labels, block.memberAId)
            const b = nameOf(labels, block.memberBId)
            return (
              <li key={pairKey(block.memberAId, block.memberBId)} className="ex-row">
                <span className="dw-chip">{a}</span>
                <Apart />
                <span className="dw-chip">{b}</span>
                <button
                  type="button"
                  className="ex-remove"
                  aria-label={`Remove the pair ${a} and ${b}`}
                  disabled={saving}
                  onClick={() => act({ type: 'remove', memberAId: block.memberAId, memberBId: block.memberBId })}
                >
                  ✕
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {state.phase === 'error' && state.failure && (
        <p className="message error ex-pad" role="alert">
          {apiMessage(state.failure)}
        </p>
      )}
      {state.phase === 'saved' && !dirty && (
        <p className="ex-saved ex-pad" role="status">
          ✓ Saved. The draw will keep these pairs apart.
        </p>
      )}

      <div className="dw-actions">
        <button type="button" className="dw-btn" disabled={!canSave(state, people)} onClick={() => act({ type: 'save', people })}>
          {saving ? 'Saving…' : 'Save pairs'}
        </button>
        {dirty && !saving && (
          <button type="button" className="dw-btn dw-btn--soft" onClick={() => act({ type: 'discard' })}>
            Undo changes
          </button>
        )}
        {back}
      </div>
      <KnitHem />
    </section>
  )
}

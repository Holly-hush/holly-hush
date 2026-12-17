import { useEffect, useReducer, useRef } from 'react'
import type { Api } from '../api/client.ts'
import { apiMessage, ApiError } from '../api/errors.ts'
import { canSave, editorReducer, initialEditor, isDirty, type EditorEvent } from '../exclusionEditor.ts'
import { choices, describeProblem, labelsFor, MAX_PAIRS, nameOf, pairKey, type Person } from '../exclusions.ts'
import { useGroup } from '../useGroup.ts'

/**
 * The host decides which pairs must never be matched. Host only, and only while the group is OPEN. Saving replaces the whole
 * list and sends the version we last saw; a stale version reloads the group and keeps the host's edits on screen.
 * Only the host ever sees this list, and it holds no one's match.
 */
export function Exclusions({
  api,
  groupId,
  onState,
  onHost,
  onBack,
}: {
  api: Api
  groupId: string
  onState?: (state: 'OPEN' | 'DRAWN' | 'LOCKED' | null) => void
  onHost?: (isHost: boolean) => void
  onBack: () => void
}) {
  const { status, error, reload } = useGroup(api, groupId)
  useEffect(() => {
    onState?.(status?.state ?? null)
    if (status) onHost?.(status.me.role === 'HOST')
  }, [status, onState, onHost])
  const back = (
    <button type="button" className="ex-crumb" onClick={onBack}>
      <span aria-hidden="true">←</span> <u>Back to group</u>
    </button>
  )
  if (!status) {
    return (
      <div className="ex">
        {back}
        <p className="ex-lead" role={error ? 'alert' : 'status'}>
          {error ? apiMessage(error) : 'Loading…'}
        </p>
      </div>
    )
  }
  const isHost = status.me.role === 'HOST'
  if (!isHost || status.state !== 'OPEN') {
    return (
      <div className="ex">
        {back}
        <p className="ex-kicker">Host tools</p>
        <h1 className="ex-title">Edit exclusions</h1>
        <p className="ex-lead">{!isHost ? 'Only the host can set which pairs must not be matched.' : 'The names have been drawn, so this list is now fixed.'}</p>
      </div>
    )
  }
  return (
    <Editor
      api={api}
      groupId={groupId}
      people={status.members}
      blocks={status.blocks ?? []}
      version={status.version}
      onChanged={() => void reload()}
      back={back}
    />
  )
}

function Editor({
  api,
  groupId,
  people,
  blocks,
  version,
  onChanged,
  back,
}: {
  api: Api
  groupId: string
  people: readonly Person[]
  blocks: Parameters<typeof initialEditor>[0]
  version: number
  onChanged: () => void
  back: React.ReactNode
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

  // Bring in a reloaded group while keeping the host's unsaved edits.
  const signature = blocks.map((b) => pairKey(b.memberAId, b.memberBId)).join('|')
  useEffect(() => {
    send({ type: 'synced', blocks: [...blocks], version })
    // `signature` stands for the list: depending on `blocks` itself would run this on every render
  }, [signature, version]) // eslint-disable-line react-hooks/exhaustive-deps

  async function save() {
    try {
      const response = await api.setExclusions(groupId, { expectedVersion: state.version, blocks: state.draft })
      if (!alive.current) return
      send({ type: 'saved', blocks: response.blocks, version: response.version })
      onChanged()
    } catch (err) {
      if (!alive.current) return
      const { status, code } = err instanceof ApiError ? err : { status: 0, code: 'UNKNOWN' }
      send({ type: 'failed', status, code })
      if (code === 'VERSION_CONFLICT') onChanged()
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
  const ready = state.first !== '' && state.second !== ''
  const firstChoices = choices(people, state.draft, state.second)
  const secondChoices = choices(people, state.draft, state.first)

  const options = (list: ReturnType<typeof choices>) =>
    list.map((c) => (
      <option key={c.memberId} value={c.memberId} disabled={c.disabled}>
        {c.label}
        {c.note ? ` (${c.note})` : ''}
      </option>
    ))

  return (
    <div className="ex" aria-busy={saving}>
      {back}
      <p className="ex-kicker">Host tools</p>
      <div className="ex-head">
        <h1 className="ex-title">Edit exclusions</h1>
        <div className="ex-meter" role="img" aria-label={`${used} of ${MAX_PAIRS} pairs used`}>
          <span>
            {used} of {MAX_PAIRS} pairs
          </span>
          <i>
            <b style={{ width: `${Math.max(used > 0 ? 4 : 0, Math.min(100, (used / MAX_PAIRS) * 100))}%` }} />
          </i>
        </div>
      </div>
      <p className="ex-lead">Neither person in a blocked pair can draw the other.</p>

      <section className="ex-panel">
        <fieldset className="ex-add" disabled={saving}>
          <legend>Add a pair</legend>
          <div className="ex-pickers">
            <select aria-label="First person" value={state.first} onChange={(e) => act({ type: 'pickFirst', memberId: e.target.value })}>
              <option value="">First person</option>
              {options(firstChoices)}
            </select>
            <select aria-label="Second person" value={state.second} onChange={(e) => act({ type: 'pickSecond', memberId: e.target.value })}>
              <option value="">Second person</option>
              {options(secondChoices)}
            </select>
            <button type="button" className="ex-addbtn" disabled={!ready || full} onClick={() => act({ type: 'add', people })}>
              Add pair
            </button>
          </div>
          {state.problem && (
            <p key={state.shake} className="ex-problem" role="alert">
              {describeProblem(state.problem)}
            </p>
          )}
          {!state.problem && full && (
            <p className="ex-problem soft" role="status">
              The list is full. Remove a pair to add another.
            </p>
          )}
        </fieldset>

        <h2 className="ex-sub">Blocked pairs</h2>
        {state.draft.length === 0 ? (
          <p className="ex-empty">No blocked pairs. Everyone can be matched with everyone.</p>
        ) : (
          <ul className="ex-list" aria-label="Blocked pairs">
            {state.draft.map((block) => {
              const a = nameOf(labels, block.memberAId)
              const b = nameOf(labels, block.memberBId)
              return (
                <li key={pairKey(block.memberAId, block.memberBId)}>
                  <span className="ex-name">{a}</span>
                  <span className="ex-arrows" aria-label="and">
                    ↔
                  </span>
                  <span className="ex-name">{b}</span>
                  <button type="button" className="ex-remove" aria-label={`Remove the pair ${a} and ${b}`} disabled={saving} onClick={() => act({ type: 'remove', memberAId: block.memberAId, memberBId: block.memberBId })}>
                    Remove
                  </button>
                </li>
              )
            })}
          </ul>
        )}

        {state.phase === 'error' && state.failure && (
          <p className="ex-problem" role="alert">
            {apiMessage(state.failure)}
          </p>
        )}
        {state.phase === 'saved' && !dirty && (
          <p className="ex-saved" role="status">
            ✓ Saved. The draw will keep these pairs apart.
          </p>
        )}

        <div className="ex-actions">
          <button type="button" className="ex-save" disabled={!canSave(state, people)} onClick={() => act({ type: 'save', people })}>
            {saving ? 'Saving…' : 'Save'}
          </button>
          <button type="button" className="ex-discard" disabled={!dirty || saving} onClick={() => act({ type: 'discard' })}>
            Discard
          </button>
        </div>
      </section>
    </div>
  )
}

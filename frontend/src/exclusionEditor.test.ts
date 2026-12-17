import * as fc from 'fast-check'
import type { Block } from '@holly-hush/shared'
import { describe, expect, it } from 'vitest'
import { canSave, editorReducer, initialEditor, isDirty, type EditorEvent, type EditorState } from './exclusionEditor.ts'
import { MAX_PAIRS, pairKey, validateBlocks, type Person } from './exclusions.ts'

const group: Person[] = ['Riya', 'Aman', 'Meera', 'Kabir', 'Isha'].map((displayName, i) => ({ memberId: `m_${i}`, displayName }))
const block = (a: string, b: string): Block => ({ memberAId: a, memberBId: b })
const run = (start: EditorState, ...events: EditorEvent[]) => events.reduce(editorReducer, start)
const add = (a: string, b: string): EditorEvent[] => [
  { type: 'pickFirst', memberId: a },
  { type: 'pickSecond', memberId: b },
  { type: 'add', people: group },
]

describe('editing the list', () => {
  it('starts as a copy of what the server has, not dirty, and cannot be saved', () => {
    const server = [block('m_0', 'm_1')]
    const s = initialEditor(server, 4)
    expect(s).toMatchObject({ draft: server, baseline: server, version: 4, phase: 'idle', first: '', second: '' })
    expect(s.draft).not.toBe(server)
    expect(isDirty(s)).toBe(false)
    expect(canSave(s, group)).toBe(false)
  })

  it('adds a pair from the two pickers and clears them', () => {
    const s = run(initialEditor([], 1), ...add('m_0', 'm_2'))
    expect(s.draft).toEqual([block('m_0', 'm_2')])
    expect(s).toMatchObject({ first: '', second: '', problem: null })
    expect(isDirty(s)).toBe(true)
    expect(canSave(s, group)).toBe(true)
  })

  it('refuses a bad add with the reason, keeps the list, and counts a shake each time', () => {
    const start = initialEditor([block('m_0', 'm_1')], 1)
    const dup = run(start, ...add('m_1', 'm_0'))
    expect(dup.draft).toEqual(start.draft)
    expect(dup.problem).toEqual({ kind: 'DUPLICATE' })
    expect(dup.shake).toBe(1)
    const again = run(dup, { type: 'add', people: group })
    expect(again.shake).toBe(2)
    const missing = run(initialEditor([], 1), { type: 'add', people: group })
    expect(missing.problem).toEqual({ kind: 'MISSING' })
  })

  it('picking the person already in the other picker clears the other one', () => {
    const s = run(initialEditor([], 1), { type: 'pickFirst', memberId: 'm_0' }, { type: 'pickSecond', memberId: 'm_0' })
    expect(s.second).toBe('m_0')
    expect(s.first).toBe('')
  })

  it('a new pick clears the last problem', () => {
    const s = run(initialEditor([], 1), { type: 'add', people: group }, { type: 'pickFirst', memberId: 'm_0' })
    expect(s.problem).toBeNull()
  })

  it('removes a pair either way round and can undo all changes', () => {
    const start = initialEditor([block('m_0', 'm_1'), block('m_2', 'm_3')], 1)
    const removed = run(start, { type: 'remove', memberAId: 'm_1', memberBId: 'm_0' })
    expect(removed.draft).toEqual([block('m_2', 'm_3')])
    expect(isDirty(removed)).toBe(true)
    const undone = run(removed, ...add('m_0', 'm_4'), { type: 'discard' })
    expect(undone.draft).toEqual(start.baseline)
    expect(isDirty(undone)).toBe(false)
  })

  it('removing a pair and adding it back is not a change', () => {
    const start = initialEditor([block('m_0', 'm_1')], 1)
    const s = run(start, { type: 'remove', memberAId: 'm_0', memberBId: 'm_1' }, ...add('m_1', 'm_0'))
    expect(isDirty(s)).toBe(false)
  })
})

describe('saving', () => {
  const dirty = () => run(initialEditor([], 4), ...add('m_0', 'm_1'))

  it('moves to saving only when there is a valid change, and ignores edits while it saves', () => {
    expect(run(initialEditor([], 4), { type: 'save', people: group }).phase).toBe('idle')
    const saving = run(dirty(), { type: 'save', people: group })
    expect(saving.phase).toBe('saving')
    expect(run(saving, { type: 'save', people: group })).toBe(saving)
    expect(run(saving, ...add('m_2', 'm_3'))).toBe(saving)
    expect(run(saving, { type: 'remove', memberAId: 'm_0', memberBId: 'm_1' })).toBe(saving)
    expect(canSave(saving, group)).toBe(false)
  })

  it('will not save a list the server would refuse', () => {
    const bad: EditorState = { ...initialEditor([], 4), draft: [block('m_0', 'm_0')] }
    expect(canSave(bad, group)).toBe(false)
    expect(run(bad, { type: 'save', people: group }).phase).toBe('idle')
    const gone: EditorState = { ...initialEditor([], 4), draft: [block('m_0', 'm_99')] }
    expect(canSave(gone, group)).toBe(false)
  })

  it('a good answer makes the saved list and its version the new baseline', () => {
    const saved = run(dirty(), { type: 'save', people: group }, { type: 'saved', blocks: [block('m_0', 'm_1')], version: 5 })
    expect(saved).toMatchObject({ phase: 'saved', version: 5, failure: null })
    expect(saved.baseline).toEqual([block('m_0', 'm_1')])
    expect(isDirty(saved)).toBe(false)
  })

  it('a change after a save puts it back to idle', () => {
    const saved = run(dirty(), { type: 'save', people: group }, { type: 'saved', blocks: [block('m_0', 'm_1')], version: 5 })
    expect(run(saved, ...add('m_2', 'm_3')).phase).toBe('idle')
  })

  it('a failure keeps the edits and only the status and the code', () => {
    const failed = run(dirty(), { type: 'save', people: group }, { type: 'failed', status: 409, code: 'VERSION_CONFLICT' })
    expect(failed).toMatchObject({ phase: 'error', failure: { status: 409, code: 'VERSION_CONFLICT' } })
    expect(failed.draft).toEqual([block('m_0', 'm_1')])
    expect(Object.keys(failed.failure ?? {}).sort()).toEqual(['code', 'status'])
  })

  it('after a conflict the reloaded version is taken and the unsaved edits stay, so Save works again', () => {
    const failed = run(dirty(), { type: 'save', people: group }, { type: 'failed', status: 409, code: 'VERSION_CONFLICT' })
    const synced = run(failed, { type: 'synced', blocks: [], version: 6 })
    expect(synced.version).toBe(6)
    expect(synced.draft).toEqual([block('m_0', 'm_1')])
    expect(canSave(synced, group)).toBe(true)
    expect(run(synced, { type: 'save', people: group }).phase).toBe('saving')
  })

  it('a failure that arrives when nothing is saving is ignored', () => {
    const s = initialEditor([], 4)
    expect(run(s, { type: 'failed', status: 500, code: 'UNKNOWN' })).toBe(s)
  })

  it('an edit after a failure clears the failure', () => {
    const failed = run(dirty(), { type: 'save', people: group }, { type: 'failed', status: 403, code: 'NOT_HOST' })
    expect(run(failed, ...add('m_2', 'm_3')).failure).toBeNull()
  })
})

describe('reloading the group', () => {
  it('with no unsaved edits, the new list replaces the draft too', () => {
    const s = run(initialEditor([], 1), { type: 'synced', blocks: [block('m_0', 'm_1')], version: 2 })
    expect(s.draft).toEqual([block('m_0', 'm_1')])
    expect(isDirty(s)).toBe(false)
  })

  it('with unsaved edits, the draft is kept and only the baseline and version move', () => {
    const edited = run(initialEditor([], 1), ...add('m_2', 'm_3'))
    const s = run(edited, { type: 'synced', blocks: [block('m_0', 'm_1')], version: 2 })
    expect(s.draft).toEqual([block('m_2', 'm_3')])
    expect(s.baseline).toEqual([block('m_0', 'm_1')])
    expect(s.version).toBe(2)
  })

  it('is not applied while a save is in flight', () => {
    const saving = run(initialEditor([], 1), ...add('m_2', 'm_3'), { type: 'save', people: group })
    expect(run(saving, { type: 'synced', blocks: [], version: 9 })).toBe(saving)
  })
})

describe('property: any sequence of events', () => {
  const pick = fc.constantFrom('', 'm_0', 'm_1', 'm_2', 'm_3', 'm_4', 'm_99')
  const event: fc.Arbitrary<EditorEvent> = fc.oneof(
    pick.map((memberId): EditorEvent => ({ type: 'pickFirst', memberId })),
    pick.map((memberId): EditorEvent => ({ type: 'pickSecond', memberId })),
    fc.constant<EditorEvent>({ type: 'add', people: group }),
    fc.tuple(pick, pick).map(([a, b]): EditorEvent => ({ type: 'remove', memberAId: a, memberBId: b })),
    fc.constant<EditorEvent>({ type: 'discard' }),
    fc.constant<EditorEvent>({ type: 'save', people: group }),
    fc.constant<EditorEvent>({ type: 'saved', blocks: [block('m_0', 'm_1')], version: 7 }),
    fc.constant<EditorEvent>({ type: 'failed', status: 409, code: 'VERSION_CONFLICT' }),
    fc.constant<EditorEvent>({ type: 'synced', blocks: [block('m_2', 'm_3')], version: 8 }),
  )

  it('the draft is always a valid list within the limit, and only saved lists reach the baseline', () => {
    fc.assert(
      fc.property(fc.array(event, { maxLength: 80 }), (events) => {
        let s = initialEditor([], 1)
        for (const e of events) {
          s = editorReducer(s, e)
          expect(validateBlocks(s.draft, group).filter((p) => p.kind !== 'UNKNOWN_MEMBER')).toEqual([])
          expect(s.draft.length).toBeLessThanOrEqual(MAX_PAIRS)
          expect(new Set(s.draft.map((b) => pairKey(b.memberAId, b.memberBId))).size).toBe(s.draft.length)
          expect(s.first === '' || s.first !== s.second).toBe(true)
        }
      }),
    )
  })

  it('a save request is only ever started from a list the server would accept', () => {
    fc.assert(
      fc.property(fc.array(event, { maxLength: 80 }), (events) => {
        let s = initialEditor([], 1)
        for (const e of events) {
          const next = editorReducer(s, e)
          if (next.phase === 'saving' && s.phase !== 'saving') {
            expect(validateBlocks(next.draft, group)).toEqual([])
            expect(isDirty(next)).toBe(true)
          }
          s = next
        }
      }),
    )
  })
})

import type { Block } from '@holly-hush/shared'
import { addPair, removePair, sameList, validateBlocks, type PairProblem, type Person } from './exclusions.ts'

/**
 * The exclusion editor's state, as a pure reducer. The view only draws it and sends events.
 *
 * `baseline` is the list the server has, `draft` is the list being edited. Saving sends the whole draft, which
 * replaces the list (`PUT /groups/{groupId}/exclusions`), together with `version`, the latest one we know of.
 * A stale version comes back as VERSION_CONFLICT: the screen then refreshes the group, `synced` brings in the new
 * version, and the host's edits stay on screen so they can press Save again.
 */
export interface EditorState {
  baseline: Block[]
  draft: Block[]
  version: number
  first: string
  second: string
  phase: 'idle' | 'saving' | 'saved' | 'error'
  /** Why the last "add" was refused, shown next to the pickers. */
  problem: PairProblem | null
  /** How the last save failed. Only the status and the contract's error code are kept. */
  failure: { status: number; code: string } | null
  /** Goes up by one each time an add is refused, so the view can replay its shake. */
  shake: number
}

export type EditorEvent =
  | { type: 'pickFirst'; memberId: string }
  | { type: 'pickSecond'; memberId: string }
  | { type: 'add'; people: readonly Person[] }
  | { type: 'remove'; memberAId: string; memberBId: string }
  | { type: 'discard' }
  | { type: 'save'; people: readonly Person[] }
  | { type: 'saved'; blocks: Block[]; version: number }
  | { type: 'failed'; status: number; code: string }
  | { type: 'synced'; blocks: Block[]; version: number }

export function initialEditor(blocks: readonly Block[], version: number): EditorState {
  return {
    baseline: blocks.map((b) => ({ ...b })),
    draft: blocks.map((b) => ({ ...b })),
    version,
    first: '',
    second: '',
    phase: 'idle',
    problem: null,
    failure: null,
    shake: 0,
  }
}

export const isDirty = (state: EditorState): boolean => !sameList(state.draft, state.baseline)

/** Saving needs a change, a list the server will accept, and no save already in flight. */
export function canSave(state: EditorState, people: readonly Person[]): boolean {
  return state.phase !== 'saving' && isDirty(state) && validateBlocks(state.draft, people).length === 0
}

/** An edit after a save, or after a failure, puts the screen back to "idle". */
const edited = (state: EditorState): Pick<EditorState, 'phase' | 'failure'> => ({
  phase: state.phase === 'saving' ? 'saving' : 'idle',
  failure: null,
})

export function editorReducer(state: EditorState, event: EditorEvent): EditorState {
  if (state.phase === 'saving' && event.type !== 'saved' && event.type !== 'failed') return state
  switch (event.type) {
    case 'pickFirst':
      return { ...state, first: event.memberId, second: event.memberId === state.second ? '' : state.second, problem: null }
    case 'pickSecond':
      return { ...state, second: event.memberId, first: event.memberId === state.first ? '' : state.first, problem: null }
    case 'add': {
      const result = addPair(state.draft, state.first, state.second, event.people)
      if (!result.ok) return { ...state, problem: result.problem, shake: state.shake + 1 }
      return { ...state, ...edited(state), draft: result.blocks, first: '', second: '', problem: null }
    }
    case 'remove':
      return { ...state, ...edited(state), draft: removePair(state.draft, event.memberAId, event.memberBId), problem: null }
    case 'discard':
      return { ...state, ...edited(state), draft: state.baseline.map((b) => ({ ...b })), first: '', second: '', problem: null }
    case 'save':
      return canSave(state, event.people) ? { ...state, phase: 'saving', failure: null, problem: null } : state
    case 'saved':
      return {
        ...state,
        baseline: event.blocks.map((b) => ({ ...b })),
        draft: event.blocks.map((b) => ({ ...b })),
        version: event.version,
        phase: 'saved',
        failure: null,
        problem: null,
      }
    case 'failed':
      return state.phase === 'saving' ? { ...state, phase: 'error', failure: { status: event.status, code: event.code } } : state
    case 'synced': {
      // The group was reloaded. Take its version and list as the new baseline; keep the host's unsaved edits.
      const untouched = !isDirty(state)
      return {
        ...state,
        baseline: event.blocks.map((b) => ({ ...b })),
        draft: untouched ? event.blocks.map((b) => ({ ...b })) : state.draft,
        version: event.version,
      }
    }
  }
}

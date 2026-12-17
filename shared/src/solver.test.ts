import { describe, expect, it } from 'vitest'
import { NotImplementedError, checkInvariants, draw, repair } from './index.ts'

// The solver bodies are written in M2 and M6. Until then they must fail loudly,
// so nothing can ship a fake draw by accident.
describe('solver signatures (stubs until M2 and M6)', () => {
  const members = ['a', 'b', 'c']

  it('draw throws NotImplementedError', () => {
    expect(() => draw({ members, blocked: [] })).toThrow(NotImplementedError)
  })

  it('repair throws NotImplementedError', () => {
    expect(() =>
      repair({ assignment: new Map(), members, blocked: [], leaver: 'a' }),
    ).toThrow(NotImplementedError)
  })

  it('checkInvariants throws NotImplementedError', () => {
    expect(() => checkInvariants({ members, blocked: [], assignment: new Map() })).toThrow(
      NotImplementedError,
    )
  })
})

import { describe, expect, it } from 'vitest'
import { NotImplementedError, repair } from './index.ts'

// `draw` and `checkInvariants` have their own test files. `repair` is written in
// M6. Until then it must fail loudly, so nothing can ship a fake repair.
describe('repair (stub until M6)', () => {
  it('throws NotImplementedError', () => {
    expect(() =>
      repair({ assignment: new Map(), members: ['a', 'b', 'c'], blocked: [], leaver: 'a' }),
    ).toThrow(NotImplementedError)
  })
})

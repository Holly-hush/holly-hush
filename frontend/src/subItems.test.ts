import { describe, expect, it } from 'vitest'
import { subItems } from './ui/Shell.tsx'

const names = (state: 'OPEN' | 'DRAWN' | 'LOCKED' | null, host: boolean) => subItems(state, host).map((s) => s.name)

describe('the group pages in the side panel', () => {
  it('shows nothing when no group is open', () => {
    expect(names(null, true)).toEqual([])
    expect(names(null, false)).toEqual([])
  })

  it('before the draw: the host gets the dashboard and the pairs; a member gets nothing', () => {
    expect(names('OPEN', true)).toEqual(['dashboard', 'exclusions'])
    expect(names('OPEN', false)).toEqual([])
  })

  it('after the draw: everyone can reveal and check, and the host keeps the dashboard', () => {
    expect(names('DRAWN', true)).toEqual(['dashboard', 'reveal', 'integrity'])
    expect(names('DRAWN', false)).toEqual(['reveal', 'integrity'])
  })

  it('once someone has looked, the group board joins the list for everyone', () => {
    expect(names('LOCKED', true)).toEqual(['dashboard', 'reveal', 'integrity', 'pairs'])
    expect(names('LOCKED', false)).toEqual(['reveal', 'integrity', 'pairs'])
  })

  it('never offers the pairs to avoid once the names are drawn', () => {
    for (const state of ['DRAWN', 'LOCKED'] as const) expect(names(state, true)).not.toContain('exclusions')
  })
})

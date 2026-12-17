import { describe, expect, it } from 'vitest'
import { checkInvariants, createSeededRandomInt, draw, repair, type Assignment } from './index.ts'

const asMap = (pairs: [string, string][]): Assignment => new Map(pairs)

describe('repair: examples', () => {
  it('a plain removal changes only the giver who had the leaver, and the leaver\'s recipient is taken over', () => {
    // a->b->c->d->e->a. b leaves: a lost b, c lost its giver. a can simply take c.
    const assignment = asMap([['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'e'], ['e', 'a']])
    const result = repair({ assignment, members: ['a', 'b', 'c', 'd', 'e'], blocked: [], leaver: 'b' })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.changed).toBe(1)
    expect(result.preserved).toBe(3)
    expect(result.affectedMemberIds).toEqual(['a'])
    expect(result.assignment.get('a')).toBe('c')
    expect(result.assignment.has('b')).toBe(false)
  })

  it('goes one step further when the shortcut is blocked, and still changes as few people as possible', () => {
    // Same chain, but a may not draw c. a must take someone else and that person's giver moves on.
    const assignment = asMap([['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'e'], ['e', 'a']])
    const result = repair({
      assignment,
      members: ['a', 'b', 'c', 'd', 'e'],
      blocked: [['a', 'c']],
      leaver: 'b',
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.changed).toBe(2)
    expect(result.assignment.get('a')).not.toBe('c')
  })

  it('handles the two-person cycle where the orphan and the freed recipient are the same person', () => {
    // a<->b and c<->d. b leaves: a has no recipient AND no giver, and cannot draw itself.
    const assignment = asMap([['a', 'b'], ['b', 'a'], ['c', 'd'], ['d', 'c']])
    const result = repair({ assignment, members: ['a', 'b', 'c', 'd'], blocked: [], leaver: 'b' })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.changed).toBe(2)
    expect(result.preserved).toBe(1)
    const report = checkInvariants({ members: ['a', 'c', 'd'], blocked: [], assignment: result.assignment })
    expect(report.ok).toBe(true)
  })

  it('says CANNOT_REPAIR when the survivors have no valid draw, and changes nothing', () => {
    // a may only draw b, and only b may draw a. When b leaves, a has nobody left.
    const members = ['a', 'b', 'c', 'd']
    const assignment = asMap([['a', 'b'], ['b', 'a'], ['c', 'd'], ['d', 'c']])
    const blocked: [string, string][] = [['a', 'c'], ['a', 'd']]
    const before = [...assignment]
    const result = repair({ assignment, members, blocked, leaver: 'b' })
    expect(result).toEqual({ ok: false, reason: 'CANNOT_REPAIR' })
    expect([...assignment]).toEqual(before)
  })

  it('says TOO_FEW_MEMBERS when fewer than 3 would remain', () => {
    const assignment = asMap([['a', 'b'], ['b', 'c'], ['c', 'a']])
    expect(repair({ assignment, members: ['a', 'b', 'c'], blocked: [], leaver: 'b' })).toEqual({
      ok: false,
      reason: 'TOO_FEW_MEMBERS',
    })
  })

  it('rejects bad input instead of throwing', () => {
    const members = ['a', 'b', 'c', 'd']
    const good = asMap([['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'a']])
    const bad = (r: ReturnType<typeof repair>) => r.ok === false && r.reason === 'INVALID_INPUT'
    expect(bad(repair({ assignment: good, members, blocked: [], leaver: 'zzz' }))).toBe(true)
    expect(bad(repair({ assignment: good, members: ['a', 'b'], blocked: [], leaver: 'a' }))).toBe(true)
    expect(bad(repair({ assignment: good, members: ['a', 'a', 'b', 'c'], blocked: [], leaver: 'a' }))).toBe(true)
    expect(bad(repair({ assignment: good, members, blocked: [['a', 'nobody']], leaver: 'a' }))).toBe(true)
    // The current draw must itself be valid: a self-pair, a repeat recipient, a blocked pair, a missing giver.
    expect(bad(repair({ assignment: asMap([['a', 'a'], ['b', 'c'], ['c', 'd'], ['d', 'b']]), members, blocked: [], leaver: 'b' }))).toBe(true)
    expect(bad(repair({ assignment: asMap([['a', 'b'], ['b', 'b'], ['c', 'd'], ['d', 'a']]), members, blocked: [], leaver: 'b' }))).toBe(true)
    expect(bad(repair({ assignment: good, members, blocked: [['a', 'b']], leaver: 'c' }))).toBe(true)
    expect(bad(repair({ assignment: asMap([['a', 'b'], ['b', 'c'], ['c', 'd']]), members, blocked: [], leaver: 'a' }))).toBe(true)
    expect(bad(repair({ assignment: [] as unknown as Assignment, members, blocked: [], leaver: 'a' }))).toBe(true)
  })

  it('does not change its inputs', () => {
    const members = ['a', 'b', 'c', 'd', 'e']
    const assignment = asMap([['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'e'], ['e', 'a']])
    const blocked: [string, string][] = [['a', 'c']]
    const snapshot = JSON.stringify({ members, a: [...assignment], blocked })
    repair({ assignment, members, blocked, leaver: 'b' })
    expect(JSON.stringify({ members, a: [...assignment], blocked })).toBe(snapshot)
  })

  it('the result never contains the leaver, and is a valid draw of the survivors', () => {
    const members = Array.from({ length: 12 }, (_, i) => `m${i}`)
    const first = draw({ members, blocked: [['m0', 'm1']], randomInt: createSeededRandomInt(9) })
    if (!first.ok) throw new Error('setup failed')
    for (const leaver of members) {
      const result = repair({ assignment: first.assignment, members, blocked: [['m0', 'm1']], leaver, randomInt: createSeededRandomInt(2) })
      expect(result.ok).toBe(true)
      if (!result.ok) continue
      expect(result.assignment.has(leaver)).toBe(false)
      expect([...result.assignment.values()]).not.toContain(leaver)
      const report = checkInvariants({
        members: members.filter((m) => m !== leaver),
        blocked: [['m0', 'm1']],
        assignment: result.assignment,
      })
      expect(report.ok).toBe(true)
    }
  })

  it('the same seed gives the same repair', () => {
    const members = Array.from({ length: 10 }, (_, i) => `m${i}`)
    const first = draw({ members, blocked: [], randomInt: createSeededRandomInt(4) })
    if (!first.ok) throw new Error('setup failed')
    const run = () => repair({ assignment: first.assignment, members, blocked: [], leaver: 'm3', randomInt: createSeededRandomInt(8) })
    const a = run()
    const b = run()
    expect(a.ok && b.ok && [...a.assignment]).toEqual(a.ok && b.ok && [...b.assignment])
  })

  it('the affected list is exactly the people whose recipient changed', () => {
    const members = Array.from({ length: 9 }, (_, i) => `m${i}`)
    const first = draw({ members, blocked: [['m0', 'm4'], ['m2', 'm5']], randomInt: createSeededRandomInt(6) })
    if (!first.ok) throw new Error('setup failed')
    const result = repair({ assignment: first.assignment, members, blocked: [['m0', 'm4'], ['m2', 'm5']], leaver: 'm4', randomInt: createSeededRandomInt(1) })
    if (!result.ok) throw new Error('repair failed')
    const differing = members.filter((m) => m !== 'm4' && result.assignment.get(m) !== first.assignment.get(m))
    expect([...result.affectedMemberIds].sort()).toEqual(differing.sort())
    expect(result.changed).toBe(differing.length)
    expect(result.changed + result.preserved).toBe(8)
  })
})

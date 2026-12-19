import { describe, expect, it } from 'vitest'
import { CHARACTER_IDS, isCharacterId } from './characters.ts'

describe('the character ids', () => {
  it('are 25 short, unique, lower-case words', () => {
    expect(CHARACTER_IDS).toHaveLength(25)
    expect(new Set(CHARACTER_IDS).size).toBe(25)
    for (const id of CHARACTER_IDS) expect(id).toMatch(/^[a-z]+(-[a-z]+)*$/)
    for (const id of CHARACTER_IDS) expect(id.length).toBeLessThanOrEqual(20)
  })
  it('accepts only the fixed ids', () => {
    expect(isCharacterId('bell')).toBe(true)
    for (const bad of ['', 'Bell', 'dragon', ' bell', 'bell ', null, undefined, 5, {}, ['bell']]) expect(isCharacterId(bad)).toBe(false)
  })
})

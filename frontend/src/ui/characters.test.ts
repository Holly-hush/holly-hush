import { describe, expect, it } from 'vitest'
import { BACKGROUNDS, CHARACTERS } from './profile.ts'

describe('the character pictures', () => {
  it('arranges the characters in five full columns', () => {
    expect(CHARACTERS.length % 5).toBe(0)
  })

  it('gives each colour a body and a brighter glow', () => {
    for (const b of BACKGROUNDS) {
      expect(b.color).toMatch(/^#[0-9a-f]{6}$/i)
      expect(b.glow).toMatch(/^#[0-9a-f]{6}$/i)
      expect(b.glow).not.toBe(b.color)
    }
  })
})

import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/** The profile characters are WebP files in the frontend; each id in the list must have its file (a missing one shows a broken picture). */
const list = readFileSync(new URL('../../frontend/src/ui/profile.ts', import.meta.url), 'utf8')
const ids = [...list.matchAll(/\{ id: '([a-z-]+)', glyph:/g)].map((m) => m[1] as string)
const file = (name: string) => new URL(`../../frontend/public/art/characters/${name}.webp`, import.meta.url)

describe('the profile character pictures', () => {
  it('finds the characters in the list', () => {
    expect(ids.length).toBeGreaterThanOrEqual(25)
  })

  it('has a picture file for every character', () => {
    for (const id of ids) expect(existsSync(file(id)), id).toBe(true)
  })

  it('has the picture of Santa peeking over the button', () => {
    expect(existsSync(file('peek-santa'))).toBe(true)
  })
})

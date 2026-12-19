import { describe, expect, it } from 'vitest'
import { jwtText } from '../auth/jwt.ts'
import { BACKGROUNDS, CHARACTERS, characterOf, defaultProfile, initialOf, hasPickedCharacter, loadProfile, markCharacterPicked, profileKey, roleHeadline, roleInfo, saveProfile } from './profile.ts'

/** A stand-in for the browser's storage, so these run without a browser. */
function memory() {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  }
}

const token = (payload: object) => `x.${btoa(JSON.stringify(payload)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.y`

describe('profile characters', () => {
  it('offers at least 24 characters and 8 colours, each with a unique id', () => {
    expect(CHARACTERS.length).toBeGreaterThanOrEqual(24)
    expect(new Set(CHARACTERS.map((c) => c.id)).size).toBe(CHARACTERS.length)
    expect(BACKGROUNDS.length).toBeGreaterThanOrEqual(8)
    expect(new Set(BACKGROUNDS.map((b) => b.id)).size).toBe(BACKGROUNDS.length)
  })

  it('gives every character a picture and a name a screen reader can say', () => {
    for (const c of CHARACTERS) {
      expect(c.glyph.length).toBeGreaterThan(0)
      expect(c.label.length).toBeGreaterThan(0)
    }
  })
})

describe('the saved choice', () => {
  it('starts with a default that is the same every time and ignores case and spaces', () => {
    const a = defaultProfile('Asha@Example.com')
    expect(a).toEqual(defaultProfile('  asha@example.com '))
    expect(CHARACTERS.some((c) => c.id === a.character)).toBe(true)
    expect(BACKGROUNDS.some((b) => b.id === a.background)).toBe(true)
  })

  it('saves and loads a choice', () => {
    const store = memory()
    expect(saveProfile('a@example.com', { character: 'bell', background: 'pine' }, store)).toBe(true)
    expect(loadProfile('a@example.com', store)).toEqual({ character: 'bell', background: 'pine' })
  })

  it('keeps each person\'s choice apart on the same device', () => {
    const store = memory()
    saveProfile('a@example.com', { character: 'bell', background: 'pine' }, store)
    saveProfile('b@example.com', { character: 'wreath', background: 'berry' }, store)
    expect(loadProfile('a@example.com', store).character).toBe('bell')
    expect(loadProfile('b@example.com', store).character).toBe('wreath')
  })

  it('holds no readable email in the browser: the key is a hash', () => {
    const store = memory()
    saveProfile('asha@example.com', { character: 'bell', background: 'pine' }, store)
    const keys = [...store.data.keys()]
    expect(keys).toHaveLength(1)
    expect(keys[0]).toBe(profileKey('asha@example.com'))
    expect(JSON.stringify([...store.data.entries()])).not.toContain('asha')
    expect(profileKey('ASHA@example.com ')).toBe(profileKey('asha@example.com'))
  })

  it('stores only the two ids, nothing else', () => {
    const store = memory()
    saveProfile('a@example.com', { character: 'bell', background: 'pine', extra: 'x' } as never, store)
    expect(JSON.parse([...store.data.values()][0] as string)).toEqual({ character: 'bell', background: 'pine' })
  })

  it('falls back to the default for anything missing, unknown or damaged, and never throws', () => {
    const fallback = defaultProfile('a@example.com')
    const store = memory()
    expect(loadProfile('a@example.com', store)).toEqual(fallback)
    store.setItem(profileKey('a@example.com'), '{not json')
    expect(loadProfile('a@example.com', store)).toEqual(fallback)
    store.setItem(profileKey('a@example.com'), '"text"')
    expect(loadProfile('a@example.com', store)).toEqual(fallback)
    store.setItem(profileKey('a@example.com'), JSON.stringify({ character: 'dragon', background: 'neon' }))
    expect(loadProfile('a@example.com', store)).toEqual(fallback)
    store.setItem(profileKey('a@example.com'), JSON.stringify({ character: 'bell', background: 'neon' }))
    expect(loadProfile('a@example.com', store)).toEqual({ character: 'bell', background: fallback.background })
    expect(loadProfile('a@example.com', { getItem: () => { throw new Error('blocked') } })).toEqual(fallback)
  })

  it('says so when the browser will not store it', () => {
    expect(saveProfile('a@example.com', { character: 'bell', background: 'pine' }, { setItem: () => { throw new Error('full') } })).toBe(false)
  })

  it('finds the character for a saved id, and has a safe answer for an unknown one', () => {
    expect(characterOf({ character: 'bell', background: 'night' })?.label).toBe('Jingle bell')
    expect(characterOf({ character: 'nope', background: 'night' })).toBeNull()
  })
})

describe('reading the email from a token for display', () => {
  it('reads a text claim', () => {
    expect(jwtText(token({ email: 'a@example.com' }), 'email')).toBe('a@example.com')
  })
  it('returns null for a missing, empty or non-text claim and for a broken token', () => {
    expect(jwtText(token({}), 'email')).toBeNull()
    expect(jwtText(token({ email: '' }), 'email')).toBeNull()
    expect(jwtText(token({ email: 5 }), 'email')).toBeNull()
    expect(jwtText('not-a-token', 'email')).toBeNull()
    expect(jwtText('a.@@@.c', 'email')).toBeNull()
  })
})

describe('the initial in the circle', () => {
  it('uses the first letter of the name part of the email, in capitals', () => {
    expect(initialOf('asha@example.com')).toBe('A')
    expect(initialOf('  zoya.k@example.com')).toBe('Z')
    expect(initialOf('.._ravi@example.com')).toBe('R')
    expect(initialOf('émile@example.com')).toBe('É')
  })
  it('has a safe answer when there is nothing to use', () => {
    expect(initialOf(null)).toBe('?')
    expect(initialOf('')).toBe('?')
    expect(initialOf('@example.com')).toBe('?')
  })
  it('gives a new person a character, so a picture always shows', () => {
    expect(characterOf(defaultProfile('a@example.com'))).not.toBeNull()
  })
  it('can go back to the initial after choosing a character', () => {
    const store = memory()
    saveProfile('a@example.com', { character: 'bell', background: 'pine' }, store)
    saveProfile('a@example.com', { character: null, background: 'pine' }, store)
    expect(loadProfile('a@example.com', store).character).toBeNull()
  })
})

describe('host or guest', () => {
  const groups = [
    { groupId: 'g1', role: 'HOST' as const },
    { groupId: 'g2', role: 'MEMBER' as const },
    { groupId: 'g3', role: 'MEMBER' as const },
  ]
  it('counts the groups hosted and the groups invited to, and the role in the open group', () => {
    expect(roleInfo(groups, 'g2')).toEqual({ hosting: 1, guest: 2, here: 'MEMBER' })
    expect(roleInfo(groups, 'g1').here).toBe('HOST')
    expect(roleInfo(groups, 'other').here).toBeNull()
    expect(roleInfo(groups, null).here).toBeNull()
  })
  it('names the role in one phrase', () => {
    expect(roleHeadline({ hosting: 1, guest: 0, here: null })).toBe('Host')
    expect(roleHeadline({ hosting: 0, guest: 2, here: null })).toBe('Guest')
    expect(roleHeadline({ hosting: 1, guest: 1, here: null })).toBe('Host and guest')
    expect(roleHeadline({ hosting: 0, guest: 0, here: null })).toBe('Not in a group yet')
  })
})

describe('telling a picked character from a default', () => {
  const memory = () => {
    const data = new Map<string, string>()
    return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) }
  }
  it('is not picked for someone who never chose', () => {
    expect(hasPickedCharacter('a@example.com', memory())).toBe(false)
  })
  it('is picked once the person chose, even if it is the same as the default', () => {
    const store = memory()
    markCharacterPicked('a@example.com', store)
    expect(hasPickedCharacter(' A@example.com ', store)).toBe(true)
  })
  it('counts an older saved choice that differs from the default, and not one that matches it', () => {
    const store = memory()
    const fallback = defaultProfile('a@example.com')
    const other = CHARACTERS.find((c) => c.id !== fallback.character)!.id
    saveProfile('a@example.com', { character: fallback.character, background: 'pine' }, store)
    expect(hasPickedCharacter('a@example.com', store)).toBe(false)
    saveProfile('a@example.com', { character: other, background: 'pine' }, store)
    expect(hasPickedCharacter('a@example.com', store)).toBe(true)
    saveProfile('a@example.com', { character: null, background: 'pine' }, store)
    expect(hasPickedCharacter('a@example.com', store)).toBe(true)
  })
})

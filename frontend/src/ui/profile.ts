/**
 * A person's profile picture: the first letter of their name on a glowing disc, or, if they choose, a character from
 * Santa's workshop. It is kept in this browser only. Nothing is sent to the server and no other group member sees it. The key is a hash of the
 * email, so the browser holds no readable address, and the choice survives signing out and in on this device.
 */

export interface Character {
  id: string
  glyph: string
  label: string
}

/** The characters on offer. The ids are stored, so never rename one; add new ones at the end. */
export const CHARACTERS: readonly Character[] = [
  { id: 'santa', glyph: '🎅', label: 'Santa' },
  { id: 'mrs-claus', glyph: '🤶', label: 'Mrs Claus' },
  { id: 'elf', glyph: '🧝', label: 'Elf' },
  { id: 'snowman', glyph: '⛄', label: 'Snowman' },
  { id: 'reindeer', glyph: '🦌', label: 'Reindeer' },
  { id: 'sleigh', glyph: '🛷', label: 'Sleigh' },
  { id: 'gift', glyph: '🎁', label: 'Wrapped gift' },
  { id: 'tree', glyph: '🎄', label: 'Christmas tree' },
  { id: 'star', glyph: '🌟', label: 'Glowing star' },
  { id: 'bell', glyph: '🔔', label: 'Jingle bell' },
  { id: 'snowflake', glyph: '❄️', label: 'Snowflake' },
  { id: 'candle', glyph: '🕯️', label: 'Candle' },
  { id: 'hush', glyph: '🤫', label: 'Shh, it is a secret' },
  { id: 'moon', glyph: '🌙', label: 'Winter moon' },
  { id: 'sparkles', glyph: '✨', label: 'Sparkles' },
  { id: 'ribbon', glyph: '🎀', label: 'Ribbon' },
  { id: 'stocking', glyph: '🧦', label: 'Stocking' },
  { id: 'mittens', glyph: '🧤', label: 'Mittens' },
  { id: 'cookie', glyph: '🍪', label: 'Gingerbread cookie' },
  { id: 'candy', glyph: '🍭', label: 'Candy' },
  { id: 'cocoa', glyph: '☕', label: 'Hot cocoa' },
  { id: 'polar-bear', glyph: '🐻‍❄️', label: 'Polar bear' },
  { id: 'penguin', glyph: '🐧', label: 'Penguin' },
  { id: 'letter', glyph: '💌', label: 'Secret letter' },
]

export interface Background {
  id: string
  label: string
  /** A CSS colour for the middle of the disc. */
  color: string
}

export const BACKGROUNDS: readonly Background[] = [
  { id: 'night', label: 'Midnight blue', color: '#1b2a5c' },
  { id: 'berry', label: 'Berry red', color: '#8c1d3a' },
  { id: 'pine', label: 'Pine green', color: '#1f5a3d' },
  { id: 'gold', label: 'Warm gold', color: '#a87a1c' },
  { id: 'plum', label: 'Plum', color: '#5b2a7a' },
  { id: 'frost', label: 'Frost', color: '#2f6f8f' },
  { id: 'rose', label: 'Rose', color: '#b0476b' },
  { id: 'ember', label: 'Ember', color: '#b4531c' },
]

export interface Profile {
  /** The id of a chosen character, or null to show the first letter of the person's name. */
  character: string | null
  background: string
}

const PREFIX = 'hh.profile.'

function hash(text: string): number {
  let h = 2166136261
  for (const ch of text) {
    h ^= ch.codePointAt(0) ?? 0
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** The browser key for one email: a hash, so no address is readable in storage. Case and spaces do not matter. */
export function profileKey(email: string): string {
  return PREFIX + hash(email.trim().toLowerCase()).toString(36)
}

const known = (list: readonly { id: string }[], id: unknown): id is string => typeof id === 'string' && list.some((item) => item.id === id)

/** What a new person gets before choosing: no character (their initial shows) on a glow colour picked from the email, the same every time. */
export function defaultProfile(email: string): Profile {
  return { character: null, background: BACKGROUNDS[hash(email.trim().toLowerCase()) % BACKGROUNDS.length]?.id ?? 'night' }
}

/** The first letter or digit of the name part of an email, in capitals. This is the "initial" shown in the circle. */
export function initialOf(email: string | null): string {
  const local = (email ?? '').trim().split('@')[0] ?? ''
  const first = [...local].find((ch) => /[\p{L}\p{N}]/u.test(ch))
  return first ? first.toLocaleUpperCase() : '?'
}

/** The saved choice for this email. Anything missing, unknown or damaged falls back to the default, never an error. */
export function loadProfile(email: string, storage: Pick<Storage, 'getItem'> = localStorage): Profile {
  const fallback = defaultProfile(email)
  try {
    const raw = storage.getItem(profileKey(email))
    if (raw === null) return fallback
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return fallback
    const { character, background } = parsed as Record<string, unknown>
    return {
      character: known(CHARACTERS, character) ? character : null,
      background: known(BACKGROUNDS, background) ? background : fallback.background,
    }
  } catch {
    return fallback
  }
}

/** Save the choice. Returns false if the browser would not store it (private mode, full), so the screen can say so. */
export function saveProfile(email: string, profile: Profile, storage: Pick<Storage, 'setItem'> = localStorage): boolean {
  try {
    storage.setItem(profileKey(email), JSON.stringify({ character: profile.character, background: profile.background }))
    return true
  } catch {
    return false
  }
}

/** The chosen character, or null when the person is showing their initial. */
export const characterOf = (profile: Profile): Character | null => CHARACTERS.find((c) => c.id === profile.character) ?? null
export const backgroundOf = (profile: Profile): Background => BACKGROUNDS.find((b) => b.id === profile.background) ?? (BACKGROUNDS[0] as Background)

export interface RoleInfo {
  /** How many groups the person hosts, and how many they were invited to. */
  hosting: number
  guest: number
  /** Their role in the group they have open now, if there is one and it is in the list. */
  here: 'HOST' | 'MEMBER' | null
}

/** Counts from `GET /groups` for the profile menu. Only roles and counts: no names, no pairs. */
export function roleInfo(groups: readonly { groupId: string; role: 'HOST' | 'MEMBER' }[], openGroupId: string | null): RoleInfo {
  return {
    hosting: groups.filter((g) => g.role === 'HOST').length,
    guest: groups.filter((g) => g.role === 'MEMBER').length,
    here: groups.find((g) => g.groupId === openGroupId)?.role ?? null,
  }
}

/** The one word under the name: Host, Guest, both, or nothing yet. A guest is an invited member (role MEMBER in the contract). */
export function roleHeadline(info: RoleInfo): string {
  if (info.hosting > 0 && info.guest > 0) return 'Host and guest'
  if (info.hosting > 0) return 'Host'
  if (info.guest > 0) return 'Guest'
  return 'Not in a group yet'
}

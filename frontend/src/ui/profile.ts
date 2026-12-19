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

/** The characters on offer, in the order of the design: five to a row. The ids are stored, so never rename one; add new ones in fives at the end. */
export const CHARACTERS: readonly Character[] = [
  { id: 'santa', glyph: '🎅', label: 'Santa' },
  { id: 'mrs-claus', glyph: '🤶', label: 'Mrs Claus' },
  { id: 'reindeer', glyph: '🦌', label: 'Reindeer' },
  { id: 'snowman', glyph: '⛄', label: 'Snowman' },
  { id: 'gingerbread', glyph: '🍪', label: 'Gingerbread man' },
  { id: 'tree', glyph: '🎄', label: 'Christmas tree' },
  { id: 'gift', glyph: '🎁', label: 'Wrapped gift' },
  { id: 'candy-cane', glyph: '🍬', label: 'Candy cane' },
  { id: 'penguin', glyph: '🐧', label: 'Penguin' },
  { id: 'elf', glyph: '🧝', label: 'Elf' },
  { id: 'polar-bear', glyph: '🐻‍❄️', label: 'Polar bear' },
  { id: 'star', glyph: '🌟', label: 'Glowing star' },
  { id: 'wreath', glyph: '🎀', label: 'Holly wreath' },
  { id: 'gingerbread-house', glyph: '🏠', label: 'Gingerbread house' },
  { id: 'stocking', glyph: '🧦', label: 'Stocking' },
  { id: 'holly', glyph: '🌿', label: 'Holly berries' },
  { id: 'penguin-chick', glyph: '🐧', label: 'Little penguin' },
  { id: 'snow-globe', glyph: '🔮', label: 'Snow globe' },
  { id: 'bell', glyph: '🔔', label: 'Jingle bell' },
  { id: 'sleigh', glyph: '🛷', label: 'Sleigh' },
  { id: 'rudolph', glyph: '🦌', label: 'Rudolph' },
  { id: 'present', glyph: '🎁', label: 'Surprise parcel' },
  { id: 'lantern', glyph: '🏮', label: 'Lantern' },
  { id: 'snowflake', glyph: '❄️', label: 'Snowflake' },
  { id: 'heart', glyph: '❤️', label: 'Snowflake heart' },
]

export interface Background {
  id: string
  label: string
  /** A CSS colour for the body of the disc. */
  color: string
  /** A brighter colour of the same family, for the glow near the top left. */
  glow: string
}

/** Jewel tones with a bright glow, like baubles. The ids are stored, so keep them; the look can change. */
export const BACKGROUNDS: readonly Background[] = [
  { id: 'night', label: 'Aurora night', color: '#1d3f9a', glow: '#4a9bff' },
  { id: 'berry', label: 'Berry glow', color: '#a3154a', glow: '#ff5c7c' },
  { id: 'pine', label: 'Emerald pine', color: '#0f7a55', glow: '#47e08f' },
  { id: 'gold', label: 'Champagne gold', color: '#b8841c', glow: '#ffc83d' },
  { id: 'plum', label: 'Amethyst', color: '#6a2fb0', glow: '#a874ff' },
  { id: 'frost', label: 'Glacier', color: '#127f9c', glow: '#3fd9e8' },
  { id: 'rose', label: 'Rose quartz', color: '#c2507c', glow: '#ff8ad0' },
  { id: 'ember', label: 'Ember', color: '#c5561a', glow: '#ff9a3c' },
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

/** What a new person gets before choosing: a character and a glow colour picked from the email, the same every time. */
export function defaultProfile(email: string): Profile {
  const h = hash(email.trim().toLowerCase())
  return { character: CHARACTERS[h % CHARACTERS.length]?.id ?? null, background: BACKGROUNDS[(h >>> 3) % BACKGROUNDS.length]?.id ?? 'night' }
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
      character: character === null ? null : known(CHARACTERS, character) ? character : fallback.character,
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

const PICKED_PREFIX = 'hh.picked.'

/** Remember that the person themselves chose their character (or their initial), as opposed to the one handed out by default. */
export function markCharacterPicked(email: string, storage: Pick<Storage, 'setItem'> = localStorage): void {
  try {
    storage.setItem(PICKED_PREFIX + hash(email.trim().toLowerCase()).toString(36), '1')
  } catch {
    // Storage blocked or full: the choice still shows on this device, it is just treated as a default when sharing.
  }
}

/**
 * True when the person chose their character here. Choices saved before this note existed count as chosen when they
 * differ from the default, so nobody's earlier pick is treated as a default.
 */
export function hasPickedCharacter(email: string, storage: Pick<Storage, 'getItem'> = localStorage): boolean {
  try {
    if (storage.getItem(PICKED_PREFIX + hash(email.trim().toLowerCase()).toString(36)) === '1') return true
    if (storage.getItem(profileKey(email)) === null) return false
    return loadProfile(email, storage).character !== defaultProfile(email).character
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

/**
 * The winter characters a person can pick as their picture. Defined once here: the frontend picker, the backend validation
 * and the tests all read this list. An id is a short fixed word, never free text. See docs/contract.md, `PUT /groups/{groupId}/me/character`.
 */
export const CHARACTER_IDS = [
  'santa',
  'mrs-claus',
  'reindeer',
  'snowman',
  'gingerbread',
  'tree',
  'gift',
  'candy-cane',
  'penguin',
  'elf',
  'polar-bear',
  'star',
  'wreath',
  'gingerbread-house',
  'stocking',
  'holly',
  'penguin-chick',
  'snow-globe',
  'bell',
  'sleigh',
  'rudolph',
  'present',
  'lantern',
  'snowflake',
  'heart',
] as const

export type CharacterId = (typeof CHARACTER_IDS)[number]

/** True only for one of the fixed ids. Anything else (including a number, null or free text) is not a character. */
export function isCharacterId(value: unknown): value is CharacterId {
  return typeof value === 'string' && (CHARACTER_IDS as readonly string[]).includes(value)
}

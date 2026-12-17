/**
 * Every member gets a friendly animal, picked from their display name. The choice is made on this device only:
 * nothing is stored or sent, and the same name always gets the same animal. Within one group, two people never
 * share an animal (the second one takes the next free one) until there are more people than animals.
 */
export const ANIMALS = ['🦊', '🐻', '🐰', '🦌', '🦉', '🦝', '🐧', '🐼', '🐸', '🦔', '🐨', '🦁'] as const

function hash(text: string): number {
  let h = 2166136261
  for (const ch of text) {
    h ^= ch.codePointAt(0) ?? 0
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** The animal for one name, ignoring everybody else. */
export function animalFor(name: string): string {
  return ANIMALS[hash(name.trim().toLowerCase()) % ANIMALS.length] ?? '🦊'
}

/** Animals for a whole group, in the order given, with no repeats while there are free animals. */
export function animalsFor(names: string[]): string[] {
  const used = new Set<number>()
  return names.map((name) => {
    let index = hash(name.trim().toLowerCase()) % ANIMALS.length
    if (used.size < ANIMALS.length) {
      while (used.has(index)) index = (index + 1) % ANIMALS.length
      used.add(index)
    }
    return ANIMALS[index] ?? '🦊'
  })
}

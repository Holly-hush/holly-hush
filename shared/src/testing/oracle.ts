import type { BlockedPair } from '../solver.ts'

/**
 * Brute-force oracle for tests. It tries every possible draw, so it is only
 * meant for small groups (up to about 7 members). It shares no code with the
 * solver, so agreement between the two is real evidence.
 * Not exported from the package index and never used in production code.
 */

function isBlocked(blocked: readonly BlockedPair[], a: string, b: string): boolean {
  return blocked.some(([x, y]) => (x === a && y === b) || (x === b && y === a))
}

/** Every valid draw, each as the list of recipients in member order. */
export function listValidDraws(
  members: readonly string[],
  blocked: readonly BlockedPair[],
): string[][] {
  const count = members.length
  const used = new Array<boolean>(count).fill(false)
  const current: string[] = []
  const found: string[][] = []

  const place = (giver: number): void => {
    if (giver === count) {
      found.push([...current])
      return
    }
    for (let recipient = 0; recipient < count; recipient++) {
      if (used[recipient] || recipient === giver) continue
      const giverId = members[giver] as string
      const recipientId = members[recipient] as string
      if (isBlocked(blocked, giverId, recipientId)) continue
      used[recipient] = true
      current.push(recipientId)
      place(giver + 1)
      current.pop()
      used[recipient] = false
    }
  }

  place(0)
  return found
}

/** Does at least one valid draw exist? Stops at the first one found. */
export function drawExists(members: readonly string[], blocked: readonly BlockedPair[]): boolean {
  const count = members.length
  const used = new Array<boolean>(count).fill(false)

  const place = (giver: number): boolean => {
    if (giver === count) return true
    for (let recipient = 0; recipient < count; recipient++) {
      if (used[recipient] || recipient === giver) continue
      if (isBlocked(blocked, members[giver] as string, members[recipient] as string)) continue
      used[recipient] = true
      if (place(giver + 1)) return true
      used[recipient] = false
    }
    return false
  }

  return place(0)
}

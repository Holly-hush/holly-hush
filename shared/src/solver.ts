/**
 * Solver interface (docs/contract.md, section 5a). Pure functions, no AWS SDK.
 * Signatures only: the bodies are written in the solver milestone (M2, M6).
 */

export type MemberId = string

/** A symmetric block: neither member may draw the other. */
export type BlockedPair = readonly [MemberId, MemberId]

/** Giver id to recipient id. Internal only; never returned by a route. */
export type Assignment = ReadonlyMap<MemberId, MemberId>

/** Returns an integer in [0, maxExclusive). Injectable: cryptographic in production, seeded in tests. */
export type RandomInt = (maxExclusive: number) => number

export interface DrawInput {
  members: readonly MemberId[]
  blocked: readonly BlockedPair[]
  randomInt?: RandomInt
}

export type DrawResult =
  | { ok: true; assignment: Assignment }
  | {
      ok: false
      reason: 'INVALID_INPUT' | 'NO_VALID_DRAW'
      /** Members who have no valid receiver. Empty for INVALID_INPUT. */
      blockedMemberIds: readonly MemberId[]
    }

export interface RepairInput {
  assignment: Assignment
  members: readonly MemberId[]
  blocked: readonly BlockedPair[]
  leaver: MemberId
  randomInt?: RandomInt
}

export type RepairResult =
  | {
      ok: true
      assignment: Assignment
      changed: number
      preserved: number
      /** Internal only: used to set each person's private notice. Never returned to the host. */
      affectedMemberIds: readonly MemberId[]
    }
  | { ok: false; reason: 'INVALID_INPUT' | 'TOO_FEW_MEMBERS' | 'CANNOT_REPAIR' }

export interface InvariantInput {
  members: readonly MemberId[]
  blocked: readonly BlockedPair[]
  assignment: Assignment
}

/** Flags and counts only. Never contains a pair. */
export interface InvariantReport {
  ok: boolean
  everyoneGivesOnce: boolean
  everyoneReceivesOnce: boolean
  noSelfPair: boolean
  noBlockedPair: boolean
  memberCount: number
  assignmentCount: number
}

export class NotImplementedError extends Error {
  constructor(name: string) {
    super(`${name} is not implemented yet`)
    this.name = 'NotImplementedError'
  }
}

export function draw(_input: DrawInput): DrawResult {
  throw new NotImplementedError('draw')
}

export function repair(_input: RepairInput): RepairResult {
  throw new NotImplementedError('repair')
}

export function checkInvariants(_input: InvariantInput): InvariantReport {
  throw new NotImplementedError('checkInvariants')
}

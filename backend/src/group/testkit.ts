import { createSeededRandomInt } from '@holly-hush/shared'
import { InMemoryGroupRepository } from './memoryRepository.ts'
import type { Deps } from './service.ts'
import type { GroupCore, StoredMember } from './types.ts'

/** Test helpers only. Claims are mocked: `sub` is what the authorizer would provide. */
export const claimsFor = (sub: string) => ({ sub })

export function member(n: number, patch: Partial<StoredMember> = {}): StoredMember {
  return {
    memberId: `m${n}`,
    sub: `sub-${n}`,
    displayName: `Person ${n}`,
    wishlist: [`gift ${n}`],
    revealed: false,
    matchUpdated: false,
    ...patch,
  }
}

export function openGroup(count: number, patch: Partial<GroupCore> = {}): GroupCore {
  return {
    groupId: 'g1',
    name: 'Winter Santa 2026',
    budgetInr: 500,
    exchangeDate: '2026-12-25',
    state: 'OPEN',
    version: 4,
    hostMemberId: 'm0',
    members: Array.from({ length: count }, (_, i) => member(i)),
    blocks: [],
    ...patch,
  }
}

export async function setup(count = 5, patch: Partial<GroupCore> = {}) {
  const repo = new InMemoryGroupRepository()
  await repo.create(openGroup(count, patch))
  const deps: Deps = { repo, randomInt: createSeededRandomInt(1) }
  return { repo, deps }
}

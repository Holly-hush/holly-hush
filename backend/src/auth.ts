import { ServiceError } from './errors.ts'
import type { GroupCore, StoredMember } from './group/types.ts'

/**
 * Identity comes only from the verified token's `sub`, which the API gateway's
 * authorizer puts in the request context. It is never read from the body or URL,
 * and it is never returned.
 */
export function subFromClaims(claims: Readonly<Record<string, unknown>> | null | undefined): string {
  const sub = claims?.['sub']
  if (typeof sub !== 'string' || sub.length === 0) throw new ServiceError('UNAUTHENTICATED')
  return sub
}

export function requireMember(group: GroupCore, sub: string): StoredMember {
  const member = group.members.find((m) => m.sub === sub)
  if (!member) throw new ServiceError('NOT_A_MEMBER')
  return member
}

export function requireHost(group: GroupCore, sub: string): StoredMember {
  const member = requireMember(group, sub)
  if (member.memberId !== group.hostMemberId) throw new ServiceError('NOT_HOST')
  return member
}

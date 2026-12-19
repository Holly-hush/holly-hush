import { LIMITS, type GroupListItem } from '@holly-hush/shared'
import { useEffect, useState } from 'react'
import type { Api } from '../api/client.ts'
import { apiMessage, ApiError } from '../api/errors.ts'
import { navigate } from '../router.ts'
import { formatRupees, formatShortDate } from '../share.ts'
import { CalendarIcon, CoinsIcon } from '../ui/Ornaments.tsx'
import { useTheme } from '../ui/ThemeMenu.tsx'
import { useGroup } from '../useGroup.ts'

const BADGE = { OPEN: 'Open', DRAWN: 'Drawn', LOCKED: 'Locked' } as const

function MemberCount({ count }: { count: number }) {
  return (
    <span>
      <img className="mg-people-icon" src="/art/light/mg-people.png" alt="" hidden />
      {count} {count === 1 ? 'member' : 'members'}
    </span>
  )
}

function OpenGroup({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="mg-open" onClick={onClick}>
      Open group
      <span className="mg-chevron" aria-hidden="true" hidden />
    </button>
  )
}

function GroupCard({ api, groupId }: { api: Api; groupId: string }) {
  const theme = useTheme()
  const { status, error, reload } = useGroup(api, groupId)
  if (!status) {
    return (
      <section className={error ? 'card mg-fail' : 'card'}>
        {error ? (
          <>
            <p className="message error" role="alert">{apiMessage(error)}</p>
            <div className="actions">
              <button type="button" onClick={() => void reload()}>Try again</button>
            </div>
          </>
        ) : (
          <p className="muted">Loading your group…</p>
        )}
      </section>
    )
  }
  return (
    <section className="mg-card">
      <img className="mg-bauble" src={theme === 'light' ? '/art/light/mg-blue.png' : '/art/mg-bauble.webp'} alt="" />
      <div className="mg-body">
        <h2 className="mg-name">
          <span className="mg-name-text">{status.name}</span>
          <span className={`mg-badge ${status.state.toLowerCase()}`}>{BADGE[status.state]}</span>
          {status.me.role === 'HOST' && <span className="mg-badge host">Host</span>}
        </h2>
        <p className="mg-meta">
          <MemberCount count={status.memberCount} />
          <span className="mg-sep" aria-hidden="true" />
          <span>
            <CoinsIcon /> {formatRupees(status.budgetInr)}
          </span>
          <span className="mg-sep" aria-hidden="true" />
          <span>
            <CalendarIcon /> {formatShortDate(status.exchangeDate)}
          </span>
        </p>
        <OpenGroup onClick={() => navigate('/group')} />
      </div>
    </section>
  )
}

/** Five ornaments, so the groups in a list do not all look alike. Taken in order from the top of the list. */
const ORNAMENTS = ['/art/mg-bauble.webp', '/art/mg-red.webp', '/art/mg-green.webp', '/art/mg-purple.webp', '/art/mg-teal.webp'] as const
const LIGHT_ORNAMENTS = ['/art/light/mg-red.png', '/art/light/mg-blue.png', '/art/light/mg-green.png'] as const

function ListCard({ group, onOpen, index }: { group: GroupListItem; onOpen: (id: string) => void; index: number }) {
  const theme = useTheme()
  const ornament = (theme === 'light' ? LIGHT_ORNAMENTS[index] : undefined) ?? ORNAMENTS[index % ORNAMENTS.length]
  return (
    <section className={group.active ? 'mg-card compact' : 'mg-card compact finished'}>
      <img className="mg-bauble" src={ornament} alt="" />
      <div className="mg-body">
        <h2 className="mg-name">
          <span className="mg-name-text">{group.name}</span>
          <span className={`mg-badge ${group.state.toLowerCase()}`}>{BADGE[group.state]}</span>
          <span className={group.role === 'HOST' ? 'mg-badge host' : 'mg-badge member'}>{group.role === 'HOST' ? 'Host' : 'Invited'}</span>
          {!group.active && <span className="mg-badge member">Finished</span>}
        </h2>
        <p className="mg-meta">
          <MemberCount count={group.memberCount} />
          <span className="mg-sep" aria-hidden="true" />
          <span>
            <CalendarIcon /> {formatShortDate(group.exchangeDate)}
          </span>
          {group.role === 'MEMBER' && group.hostName !== '' && (
            <>
              <span className="mg-sep" aria-hidden="true" />
              <span>Host: {group.hostName}</span>
            </>
          )}
        </p>
        <OpenGroup onClick={() => onOpen(group.groupId)} />
      </div>
    </section>
  )
}

/**
 * Every group you host or were invited to, newest exchange date first. The group this device last opened is added if the list
 * does not have it yet (a group made before the list existed shows up there once it has been opened).
 */
export function MyGroups({ api, groupId, onOpen }: { api: Api; groupId: string | null; onOpen: (id: string) => void }) {
  const [groups, setGroups] = useState<GroupListItem[] | null>(null)
  const [error, setError] = useState<ApiError | null>(null)

  useEffect(() => {
    let alive = true
    api.listGroups().then(
      (r) => alive && setGroups(r.groups),
      (e: unknown) => alive && setError(e instanceof ApiError ? e : new ApiError(0, 'UNKNOWN')),
    )
    return () => {
      alive = false
    }
  }, [api])

  const remembered = groupId !== null && groups !== null && !groups.some((g) => g.groupId === groupId)
  const none = groups !== null && groups.length === 0 && !groupId

  return (
    <>
      <h1 className="mg-title">My groups</h1>
      {groups === null && !error && <p className="muted">Loading your groups…</p>}
      {error && (
        <>
          {/* The list could not load: still offer the group this device remembers. */}
          <p className="message error" role="alert">
            {apiMessage(error)}
          </p>
          {groupId && <GroupCard api={api} groupId={groupId} />}
        </>
      )}
      {groups !== null && groups.length > 0 && (
        <p className="mg-note">
          {groups.filter((g) => g.active).length} of {LIMITS.activeGroupsMax} active groups
        </p>
      )}
      {groups?.map((g, i) => (
        <ListCard key={g.groupId} group={g} onOpen={onOpen} index={i} />
      ))}
      {remembered && groupId && <GroupCard api={api} groupId={groupId} />}
      {none ? (
        <section className="card empty">
          <span className="big-emoji" aria-hidden="true">⛄</span>
          <h2 style={{ marginBottom: 0 }}>No groups yet</h2>
          <p className="muted">Start one for your friends, or join with the invite someone sent you.</p>
          <div className="actions">
            <button type="button" onClick={() => navigate('/create')}>🎁 Start a group</button>
            <button type="button" className="secondary" onClick={() => navigate('/join')}>💌 I have an invite</button>
          </div>
        </section>
      ) : (
        (groups !== null || error) && (
          <div className="mg-actions">
            <button type="button" className="mg-start" onClick={() => navigate('/create')}>
              Start a group
            </button>
            <button type="button" className="mg-invite" onClick={() => navigate('/join')}>
              I have an invite
            </button>
          </div>
        )
      )}
    </>
  )
}

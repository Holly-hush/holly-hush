import { LIMITS, type GroupListItem } from '@holly-hush/shared'
import { useEffect, useState } from 'react'
import type { Api } from '../api/client.ts'
import { apiMessage, ApiError } from '../api/errors.ts'
import { navigate } from '../router.ts'
import { formatRupees, formatShortDate } from '../share.ts'
import { CalendarIcon, CoinsIcon } from '../ui/Ornaments.tsx'
import { useGroup } from '../useGroup.ts'

const BADGE = { OPEN: 'Open', DRAWN: 'Drawn', LOCKED: 'Locked' } as const

function GroupCard({ api, groupId }: { api: Api; groupId: string }) {
  const { status, error, reload } = useGroup(api, groupId)
  if (!status) {
    return (
      <section className="card">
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
      <img className="mg-bauble" src="/art/mg-bauble.webp" alt="" />
      <div className="mg-body">
        <h2 className="mg-name">
          {status.name}
          <span className={`mg-badge ${status.state.toLowerCase()}`}>{BADGE[status.state]}</span>
          {status.me.role === 'HOST' && <span className="mg-badge host">Host</span>}
        </h2>
        <p className="mg-meta">
          <span>
            {status.memberCount} {status.memberCount === 1 ? 'member' : 'members'}
          </span>
          <span className="mg-sep" aria-hidden="true" />
          <span>
            <CoinsIcon /> {formatRupees(status.budgetInr)}
          </span>
          <span className="mg-sep" aria-hidden="true" />
          <span>
            <CalendarIcon /> {formatShortDate(status.exchangeDate)}
          </span>
        </p>
        <button type="button" className="mg-open" onClick={() => navigate('/group')}>
          Open group
        </button>
      </div>
    </section>
  )
}

/** Five ornaments, so the groups in a list do not all look alike. Taken in order from the top of the list. */
const ORNAMENTS = ['/art/mg-bauble.webp', '/art/baubles/red.png', '/art/baubles/green.png', '/art/baubles/gold.png', '/art/baubles/cream.png'] as const

function ListCard({ group, onOpen, index }: { group: GroupListItem; onOpen: (id: string) => void; index: number }) {
  const ornament = ORNAMENTS[index % ORNAMENTS.length] as string
  return (
    <section className={group.active ? 'mg-card compact' : 'mg-card compact finished'}>
      <img className={ornament.endsWith('.png') ? 'mg-bauble plain' : 'mg-bauble'} src={ornament} alt="" />
      <div className="mg-body">
        <h2 className="mg-name">
          {group.name}
          <span className={`mg-badge ${group.state.toLowerCase()}`}>{BADGE[group.state]}</span>
          <span className={group.role === 'HOST' ? 'mg-badge host' : 'mg-badge member'}>{group.role === 'HOST' ? 'Host' : 'Invited'}</span>
          {!group.active && <span className="mg-badge member">Finished</span>}
        </h2>
        <p className="mg-meta">
          <span>
            {group.memberCount} {group.memberCount === 1 ? 'member' : 'members'}
          </span>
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
        <button type="button" className="mg-open" onClick={() => onOpen(group.groupId)}>
          Open group
        </button>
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

import type { GroupStatus } from '@holly-hush/shared'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Api } from './api/client.ts'
import { ApiError } from './api/errors.ts'
import { session } from './auth/session.ts'
import { characterToSend, PROFILE_CHANGED } from './characterSync.ts'
import { hasPickedCharacter, loadProfile } from './ui/profile.ts'

const POLL_MS = 15_000

export interface GroupView {
  status: GroupStatus | null
  error: ApiError | null
  reload: () => Promise<void>
}

/**
 * The latest status of one group. It reloads when the tab comes back into view and every 15 seconds while the
 * tab is visible (there is no live push). Screens call `reload` after any change they make.
 */
export function useGroup(api: Api, groupId: string): GroupView {
  const [status, setStatus] = useState<GroupStatus | null>(null)
  const [error, setError] = useState<ApiError | null>(null)
  const alive = useRef(true)
  // The last character value sent for this group, so a failed or repeated send is not retried on every poll.
  const sent = useRef<{ groupId: string; value: string | null } | null>(null)

  const reload = useCallback(
    () =>
      api.getGroup(groupId).then(
        (next) => {
          if (!alive.current) return
          setStatus(next)
          setError(null)
          // Share this person's character with the group: the choice lives on this device, and the server keeps a copy
          // so the others see it on the members list and the pairs board. Best effort: a failure changes nothing on screen.
          const email = session.email()
          const toSend = email ? characterToSend(next, loadProfile(email).character, hasPickedCharacter(email)) : undefined
          if (toSend !== undefined && !(sent.current?.groupId === groupId && sent.current.value === toSend)) {
            sent.current = { groupId, value: toSend }
            api.setCharacter(groupId, { character: toSend }).then(
              () => alive.current && void reload(),
              () => undefined,
            )
          }
        },
        (err: unknown) => {
          if (!alive.current) return
          setError(err instanceof ApiError ? err : new ApiError(0, 'UNKNOWN'))
        },
      ),
    [api, groupId],
  )

  useEffect(() => {
    alive.current = true
    void reload()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void reload()
    }, POLL_MS)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void reload()
    }
    document.addEventListener('visibilitychange', onVisible)
    const onProfile = () => {
      sent.current = null
      void reload()
    }
    window.addEventListener(PROFILE_CHANGED, onProfile)
    return () => {
      alive.current = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener(PROFILE_CHANGED, onProfile)
    }
  }, [reload])

  return { status, error, reload }
}

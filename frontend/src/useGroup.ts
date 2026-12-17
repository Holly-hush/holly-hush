import type { GroupStatus } from '@holly-hush/shared'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Api } from './api/client.ts'
import { ApiError } from './api/errors.ts'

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

  const reload = useCallback(
    () =>
      api.getGroup(groupId).then(
        (next) => {
          if (!alive.current) return
          setStatus(next)
          setError(null)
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
    return () => {
      alive.current = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [reload])

  return { status, error, reload }
}

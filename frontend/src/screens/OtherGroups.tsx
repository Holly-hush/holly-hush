import { useEffect, useState } from 'react'
import type { Api } from '../api/client.ts'
import { forgetGroupId } from '../storage.ts'

interface Known {
  id: string
  name: string
}

/**
 * The other groups this device remembers, by name, so starting or joining a second group never loses the first.
 * A group that is gone for this person (not a member any more, or deleted) is dropped quietly.
 */
export function OtherGroups({ api, ids, onSwitch }: { api: Api; ids: string[]; onSwitch: (groupId: string) => void }) {
  const [known, setKnown] = useState<Known[]>([])
  const key = ids.join(',')

  useEffect(() => {
    let alive = true
    void Promise.all(
      ids.map((id) =>
        api.getGroup(id).then(
          (status): Known => ({ id, name: status.name }),
          (err: unknown) => {
            const code = err instanceof Error && 'code' in err ? String((err as { code: unknown }).code) : ''
            if (code === 'NOT_A_MEMBER' || code === 'NOT_FOUND') forgetGroupId(id)
            return null
          },
        ),
      ),
    ).then((found) => {
      if (alive) setKnown(found.filter((g): g is Known => g !== null))
    })
    return () => {
      alive = false
    }
    // `key` stands for the list of ids, so a new array with the same ids does not reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, key])

  if (known.length === 0) return null
  return (
    <section className="dw-card shell">
      <h2>Your other groups</h2>
      <ul className="members">
        {known.map((g) => (
          <li key={g.id}>
            <span className="who">{g.name}</span>
            <button type="button" className="secondary" onClick={() => onSwitch(g.id)}>
              Open
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

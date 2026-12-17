import { LIMITS } from '@holly-hush/shared'
import { useEffect, useState, type FormEvent } from 'react'
import { apiMessage, ApiError } from '../api/errors.ts'
import type { Api } from '../api/client.ts'
import { formatInviteInput, isCompleteInvite } from '../invite.ts'
import { clearInviteFromAddress } from '../router.ts'
import { rememberGroupId } from '../storage.ts'

/** Join a group with an invite code. A link with the code in it fills the box in. */
export function Join({ api, initialCode, onJoined }: { api: Api; initialCode: string; onJoined: (groupId: string) => void }) {
  const [code, setCode] = useState(initialCode)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // Coming from an invite link, the code is already filled in, so only the name is asked for.
  const [typeCode, setTypeCode] = useState(!isCompleteInvite(initialCode))

  useEffect(() => {
    if (initialCode) clearInviteFromAddress()
  }, [initialCode])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    const displayName = name.trim()
    if (!isCompleteInvite(code)) return setError('Enter the whole invite code: 12 letters and numbers.')
    if ([...displayName].length < LIMITS.displayNameLength.min) return setError('Enter the name the others will see.')
    setBusy(true)
    try {
      const joined = await api.join({ inviteCode: code, displayName })
      rememberGroupId(joined.groupId)
      onJoined(joined.groupId)
    } catch (err) {
      setError(apiMessage(err instanceof ApiError ? err : { status: 0, code: 'UNKNOWN' }))
      if (err instanceof ApiError && err.code === 'INVITE_INVALID') setTypeCode(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <p className="kicker">All aboard</p>
      <h1 className="script-title">{typeCode ? 'Join a group' : 'You are invited'}</h1>
      {!typeCode && <p className="lead">Pick the name the others will see, then join. You came here with an invite link.</p>}
      <section className="card" style={{ maxWidth: 520 }}>
        <form onSubmit={submit} noValidate>
          {typeCode && (
            <label>
              Invite code
              <input
                value={code}
                onChange={(e) => setCode(formatInviteInput(e.target.value))}
                placeholder="XXXX-XXXX-XXXX"
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                required
              />
              <small>Ask the host for the invite link or code (12 letters and numbers).</small>
            </label>
          )}
          <label>
            Your name
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={LIMITS.displayNameLength.max} autoComplete="given-name" required />
            <small>This is the name the other people in the group will see. It is not the group's name.</small>
          </label>
          {error && (
            <p className="message error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" disabled={busy}>
            {busy ? 'Joining…' : '🚂 Join group'}
          </button>
        </form>
      </section>
    </>
  )
}

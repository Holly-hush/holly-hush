import { LIMITS } from '@holly-hush/shared'
import { useEffect, useState, type FormEvent } from 'react'
import { apiMessage, ApiError } from '../api/errors.ts'
import type { Api } from '../api/client.ts'
import { formatInviteInput, isCompleteInvite } from '../invite.ts'
import { clearInviteFromAddress } from '../router.ts'
import { rememberGroupId } from '../storage.ts'
import { Paper } from '../ui/Paper.tsx'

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
    <div className="ticket-wrap">
      <Paper variant="ticket">
        <h1 className="paper-title">{typeCode ? 'Join a group' : 'You are invited'}</h1>
        <div className="paper-rule" aria-hidden="true">
          <i>❄</i>
        </div>
        {!typeCode && <p className="paper-note">Pick the name the others will see, then join. You came here with an invite link.</p>}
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
            </label>
          )}
          <label>
            Your name
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={LIMITS.displayNameLength.max} autoComplete="given-name" required />
          </label>
          {error && (
            <p className="message error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="paper-btn" disabled={busy}>
            <span aria-hidden="true" className="leaf">❧</span>
            {busy ? 'Joining…' : 'Join group'}
            <span aria-hidden="true" className="leaf flip">❧</span>
          </button>
        </form>
        <p className="paper-brand">North Pole Express</p>
      </Paper>
    </div>
  )
}
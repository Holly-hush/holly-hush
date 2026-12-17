import { LIMITS } from '@holly-hush/shared'
import { useEffect, useState, type FormEvent } from 'react'
import { apiMessage, ApiError } from '../api/errors.ts'
import type { Api } from '../api/client.ts'
import { formatInviteInput, isCompleteInvite } from '../invite.ts'
import { clearInviteFromAddress, navigate } from '../router.ts'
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
    <div className="sg">
      <h1 className="sg-title">{typeCode ? 'Join a group' : 'You are invited'}</h1>
      <form className="sg-form" onSubmit={submit} noValidate>
        <label className="sg-field sg-wide sg-first">
          <span>Invite code</span>
          <input
            value={code}
            onChange={(e) => setCode(formatInviteInput(e.target.value))}
            readOnly={!typeCode}
            placeholder="XXXX-XXXX-XXXX"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            required
          />
        </label>
        <label className="sg-field sg-wide sg-gap">
          <span>Your name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={LIMITS.displayNameLength.max} autoComplete="given-name" autoFocus={!typeCode} required />
        </label>
        <p className="sg-help">Others will see this name.</p>
        {(error || busy) && (
          <p className={error ? 'message error sg-error' : 'message sg-error'} role={error ? 'alert' : 'status'}>
            {error ?? 'Joining…'}
          </p>
        )}
        <div className="sg-rule" aria-hidden="true" />
        <div className="sg-actions">
          <button type="submit" className="sg-cta" disabled={busy}>
            {busy ? 'Joining…' : 'Join group'}
          </button>
          <button type="button" className="sg-join" onClick={() => navigate('/create')}>
            Start a group instead
          </button>
        </div>
      </form>
    </div>
  )
}
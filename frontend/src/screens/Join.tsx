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

  // The ticket, its title, labels and button face are part of the picture, exactly as designed. The fields and
  // the button are real controls laid over their drawn places, and they carry their own names for screen readers.
  return (
    <div className="joinpage">
      <img className="scene-extend" src="/art/join-scene.webp" alt="" style={{ left: 'calc(100vh * 1600 / 829)' }} />
      <div className="join-fit">
        <img className="join-art" src="/art/join-scene.webp" alt="" />
        <div className="glow lantern-a" aria-hidden="true" />
        <div className="glow lantern-b" aria-hidden="true" />
        <div className="glow lantern-c" aria-hidden="true" />
        <h1 className="sr-only">{typeCode ? 'Join a group' : 'You are invited'}</h1>
        <form onSubmit={submit} noValidate>
          <input
            className="join-field code"
            aria-label="Invite code"
            value={code}
            onChange={(e) => setCode(formatInviteInput(e.target.value))}
            readOnly={!typeCode}
            placeholder="XXXX-XXXX-XXXX"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            required
          />
          <input
            className="join-field name"
            aria-label="Your name, as the others will see it"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={LIMITS.displayNameLength.max}
            autoComplete="given-name"
            autoFocus={!typeCode}
            required
          />
          <button type="submit" className="join-go" disabled={busy} aria-label={busy ? 'Joining' : 'Join group'} />
          {(error || busy) && (
            <p className={error ? 'join-msg error' : 'join-msg'} role={error ? 'alert' : 'status'}>
              {error ?? 'Joining…'}
            </p>
          )}
        </form>
      </div>
    </div>
  )
}
import { useState } from 'react'
import { HollyFlourish } from '../ui/Ornaments.tsx'
import { ApiError, apiMessage } from '../api/errors.ts'
import type { Api } from '../api/client.ts'
import { InviteShare, type GroupDetails } from './InviteShare.tsx'

/** Host only, while the group is OPEN: make an invite link to send. A new link replaces the old one. */
export function InvitePanel({ api, groupId, details }: { api: Api; groupId: string; details: GroupDetails }) {
  const [code, setCode] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function make() {
    setBusy(true)
    setError(null)
    try {
      setCode((await api.createInvite(groupId)).inviteCode)
    } catch (err) {
      setError(apiMessage(err instanceof ApiError ? err : { status: 0, code: 'UNKNOWN' }))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="gp-card gp-invite">
      <h2>Invite friends</h2>
      <HollyFlourish id="inv" />
      {code === null ? (
        <p className="muted">Make a link and send it on WhatsApp or by mail. Making a new link stops the old one from working.</p>
      ) : (
        <InviteShare code={code} details={details} />
      )}
      {error && (
        <p className="message error" role="alert">
          {error}
        </p>
      )}
      <button type="button" className={code === null ? undefined : 'secondary'} onClick={make} disabled={busy}>
        {busy ? 'Making the link…' : code === null ? 'Make an invite link' : 'Make a new link'}
      </button>
    </section>
  )
}

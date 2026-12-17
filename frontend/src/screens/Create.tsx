import { LIMITS, type CreateGroupResponse } from '@holly-hush/shared'
import { useState, type FormEvent } from 'react'
import { ApiError, apiMessage } from '../api/errors.ts'
import type { Api } from '../api/client.ts'
import { checkCreate, localToday, type CreateForm } from '../forms.ts'
import { navigate } from '../router.ts'
import { InviteShare } from './InviteShare.tsx'
import { rememberGroupId } from '../storage.ts'
import { KnitHem, LightString, SantaHat } from './DrawKit.tsx'
import './draw-kit.css'

const KINDS = [
  { label: 'Family', name: 'Family Christmas' },
  { label: 'Work', name: 'Office Secret Santa' },
  { label: 'Friends', name: 'Friends Secret Santa' },
  { label: 'Other', name: '' },
]

interface Made {
  group: CreateGroupResponse
  details: { name: string; budgetInr: number; exchangeDate: string }
}

/** Start a group. The invite code comes back once, so it is shown here with ways to send it, and then it is gone. */
export function Create({ api, onDone }: { api: Api; onDone: (groupId: string) => void }) {
  const [form, setForm] = useState<CreateForm>({ name: '', budget: '500', date: '', displayName: '' })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [made, setMade] = useState<Made | null>(null)
  const set = (patch: Partial<CreateForm>) => setForm((f) => ({ ...f, ...patch }))

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    const checked = checkCreate(form, localToday())
    if (!checked.ok) return setError(checked.error)
    setBusy(true)
    try {
      const group = await api.createGroup(checked.value)
      rememberGroupId(group.groupId)
      setMade({ group, details: { name: checked.value.name, budgetInr: checked.value.budgetInr, exchangeDate: checked.value.exchangeDate } })
    } catch (err) {
      setError(apiMessage(err instanceof ApiError ? err : { status: 0, code: 'UNKNOWN' }))
    } finally {
      setBusy(false)
    }
  }

  if (made) return <Invite made={made} onDone={() => onDone(made.group.groupId)} />

  return (
    <section className="dw-card shell">
      <LightString />
      <SantaHat className="dw-hat hat-corner" />
      <h2>Start a group</h2>
      <form onSubmit={submit} noValidate>
        <div>
          <span className="field-label">What kind of group?</span>
          <div className="chips" role="group" aria-label="What kind of group?">
            {KINDS.map((kind) => (
              <button
                key={kind.label}
                type="button"
                className={form.name === kind.name && kind.name !== '' ? 'chip on' : 'chip'}
                onClick={() => set({ name: kind.name })}
              >
                {kind.label}
              </button>
            ))}
          </div>
        </div>
        <label>
          Group name
          <input value={form.name} onChange={(e) => set({ name: e.target.value })} maxLength={LIMITS.groupNameLength.max} placeholder="Family Christmas" required />
        </label>
        <div className="row">
          <label>
            Budget (₹)
            <input value={form.budget} onChange={(e) => set({ budget: e.target.value })} inputMode="numeric" required />
          </label>
          <label>
            Gift day
            <input type="date" value={form.date} min={localToday()} onChange={(e) => set({ date: e.target.value })} required />
          </label>
        </div>
        <label>
          Your name
          <input value={form.displayName} onChange={(e) => set({ displayName: e.target.value })} maxLength={LIMITS.displayNameLength.max} autoComplete="given-name" required />
          <small>The other people in the group will see this. You are the host and a player too.</small>
        </label>
        {error && (
          <p className="message error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy}>
          {busy ? 'Creating…' : 'Create group'}
        </button>
      </form>
      <p className="switch">
        <button type="button" className="link" onClick={() => navigate('')}>
          Back
        </button>
      </p>
      <KnitHem />
    </section>
  )
}

function Invite({ made, onDone }: { made: Made; onDone: () => void }) {
  return (
    <section className="dw-card shell">
      <LightString />
      <SantaHat className="dw-hat hat-corner" />
      <h2>Your group is ready</h2>
      <InviteShare code={made.group.inviteCode} details={made.details}>
        <p className="message">The link is shown only once here. You can make a new one any time from the group page.</p>
        <button type="button" onClick={onDone}>
          Go to my group
        </button>
      </InviteShare>
      <KnitHem />
    </section>
  )
}

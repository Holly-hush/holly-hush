import { LIMITS, type CreateGroupResponse } from '@holly-hush/shared'
import { useEffect, useState, type FormEvent } from 'react'
import { ApiError, apiMessage } from '../api/errors.ts'
import type { Api } from '../api/client.ts'
import { checkCreate, localToday, type CreateForm } from '../forms.ts'
import { navigate } from '../router.ts'
import { InviteShare } from './InviteShare.tsx'
import { rememberGroupId } from '../storage.ts'

const KINDS = [
  { key: 'family', label: 'Family', name: 'Family Christmas' },
  { key: 'work', label: 'Work', name: 'Office Secret Santa' },
  { key: 'friends', label: 'Friends', name: 'Friends Secret Santa' },
  { key: 'other', label: 'Other', name: '' },
]

interface Made {
  group: CreateGroupResponse
  details: { name: string; budgetInr: number; exchangeDate: string }
}

/** Start a group. The invite code comes back once, so it is shown here with ways to send it, and then it is gone. */
export function Create({ api, onDone, onMade }: { api: Api; onDone: (groupId: string) => void; onMade?: (made: boolean) => void }) {
  const [form, setForm] = useState<CreateForm>({ name: '', budget: '', date: '', displayName: '' })
  const [kind, setKind] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [made, setMade] = useState<Made | null>(null)
  const set = (patch: Partial<CreateForm>) => setForm((f) => ({ ...f, ...patch }))
  // Leaving the page puts the picture back to the market scene for next time.
  useEffect(() => () => onMade?.(false), [onMade])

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
      onMade?.(true)
    } catch (err) {
      setError(apiMessage(err instanceof ApiError ? err : { status: 0, code: 'UNKNOWN' }))
    } finally {
      setBusy(false)
    }
  }

  if (made) {
    return (
      <div className="sg ready">
        <h1 className="sg-title">Your group is ready</h1>
        <InviteShare variant="scene" code={made.group.inviteCode} details={made.details}>
          <button type="button" className="sg-cta ready" onClick={() => onDone(made.group.groupId)}>
            Go to my group
          </button>
        </InviteShare>
      </div>
    )
  }

  return (
    <div className="sg">
      <h1 className="sg-title">Start a group</h1>
      <form className="sg-form" onSubmit={submit} noValidate>
        <div className="sg-grid">
          <label className="sg-field">
            <span>What kind of group?</span>
            <select
              value={kind}
              onChange={(e) => {
                const picked = KINDS.find((k) => k.key === e.target.value)
                setKind(e.target.value)
                if (picked) set({ name: picked.name })
              }}
            >
              <option value="" disabled>
                Choose a group type
              </option>
              {KINDS.map((k) => (
                <option key={k.key} value={k.key}>
                  {k.label}
                </option>
              ))}
            </select>
          </label>
          <label className="sg-field">
            <span>Group name</span>
            <input value={form.name} onChange={(e) => set({ name: e.target.value })} maxLength={LIMITS.groupNameLength.max} placeholder="Family Christmas" required />
          </label>
          <label className="sg-field">
            <span>Budget</span>
            <span className="sg-money">
              <i aria-hidden="true">₹</i>
              <input value={form.budget} onChange={(e) => set({ budget: e.target.value })} inputMode="numeric" aria-label="Budget in rupees" required />
            </span>
          </label>
          <label className="sg-field">
            <span>Exchange date</span>
            <input type="date" value={form.date} min={localToday()} onChange={(e) => set({ date: e.target.value })} required />
          </label>
        </div>
        <label className="sg-field sg-wide">
          <span>Your display name</span>
          <input value={form.displayName} onChange={(e) => set({ displayName: e.target.value })} maxLength={LIMITS.displayNameLength.max} autoComplete="given-name" required />
        </label>
        <p className="sg-help">Others will see this. You’re the host and a player too.</p>
        {error && (
          <p className="message error sg-error" role="alert">
            {error}
          </p>
        )}
        <div className="sg-rule" aria-hidden="true" />
        <div className="sg-actions">
          <button type="submit" className="sg-cta" disabled={busy}>
            {busy ? 'Creating…' : 'Create group'}
          </button>
          <button type="button" className="sg-join" onClick={() => navigate('/join')}>
            Join instead
          </button>
        </div>
      </form>
    </div>
  )
}

import { LIMITS } from '@holly-hush/shared'
import { useEffect, useState, type FormEvent } from 'react'
import { ApiError, apiMessage } from '../api/errors.ts'
import type { Api } from '../api/client.ts'
import { checkWishlist } from '../forms.ts'

/** My own wishlist, up to five wishes. Only I can read it until the draw; after the draw it is frozen. */
export function Wishlist({ api, groupId, editable, onSaved }: { api: Api; groupId: string; editable: boolean; onSaved: () => void }) {
  const [rows, setRows] = useState<string[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let alive = true
    api
      .getWishlist(groupId)
      .then((res) => alive && setRows(res.items.length > 0 ? res.items : ['']))
      .catch((err: unknown) => {
        if (!alive) return
        setRows([''])
        setError(apiMessage(err instanceof ApiError ? err : { status: 0, code: 'UNKNOWN' }))
      })
    return () => {
      alive = false
    }
  }, [api, groupId])

  if (rows === null) return <section className="dw-card shell"><h2>My wishlist</h2><p className="muted">Loading…</p></section>

  const update = (index: number, value: string) => {
    setSaved(false)
    setRows(rows.map((row, i) => (i === index ? value : row)))
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    setError(null)
    const checked = checkWishlist(rows ?? [])
    if (!checked.ok) return setError(checked.error)
    setBusy(true)
    try {
      const res = await api.setWishlist(groupId, { items: checked.value })
      setRows(res.items.length > 0 ? res.items : [''])
      setSaved(true)
      onSaved()
    } catch (err) {
      setError(apiMessage(err instanceof ApiError ? err : { status: 0, code: 'UNKNOWN' }))
    } finally {
      setBusy(false)
    }
  }

  if (!editable) {
    const items = rows.filter((row) => row.trim() !== '')
    return (
      <section className="dw-card shell">
        <h2>My wishlist</h2>
        <p className="muted">The draw is done, so wishlists are frozen.</p>
        {items.length === 0 ? <p>You did not add any wishes.</p> : <ul className="wishes">{items.map((item, i) => <li key={i}>{item}</li>)}</ul>}
      </section>
    )
  }

  return (
    <section className="dw-card shell">
      <h2>My wishlist</h2>
      <p className="muted">Up to {LIMITS.wishlistItems.max} ideas for the person who draws you. Only you and, after the draw, your Santa see it.</p>
      <form onSubmit={save} noValidate>
        {rows.map((row, i) => (
          <label key={i} className="wish">
            <span className="sr-only">Wish {i + 1}</span>
            <input value={row} onChange={(e) => update(i, e.target.value)} maxLength={LIMITS.wishlistItemLength.max} placeholder={i === 0 ? 'A coffee mug, a book…' : ''} />
          </label>
        ))}
        {rows.length < LIMITS.wishlistItems.max && (
          <button type="button" className="secondary" onClick={() => setRows([...rows, ''])}>
            Add another wish
          </button>
        )}
        {error && (
          <p className="message error" role="alert">
            {error}
          </p>
        )}
        {saved && <p className="message" role="status">Saved.</p>}
        <button type="submit" disabled={busy}>
          {busy ? 'Saving…' : 'Save wishlist'}
        </button>
      </form>
    </section>
  )
}

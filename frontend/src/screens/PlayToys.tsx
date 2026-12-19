import { useRef, useState } from 'react'
import { LIMITS } from '@holly-hush/shared'
import { HollyFlourish } from '../ui/Ornaments.tsx'
import { useTheme } from '../ui/ThemeMenu.tsx'
import { addWish, clampNote, IDEAS, NOTE_MAX, removeWish, spinTo, toggleWish, wishNotice, type Wish } from '../playToys.ts'

function ToyHead({ title, id }: { title: string; id: string }) {
  return (
    <>
      <h1 className="pg-toy-title">{title}</h1>
      <HollyFlourish id={id} />
    </>
  )
}

/** A wishlist you can try. It lives only on this page. */
export function WishlistToy() {
  const [list, setList] = useState<Wish[]>([])
  const [text, setText] = useState('')
  const [notice, setNotice] = useState('')
  const add = () => {
    const r = addWish(list, text)
    if (r.ok) {
      setList(r.list)
      setText('')
      setNotice('')
    } else setNotice(wishNotice(r.reason))
  }
  return (
    <section className="pg-panel pg-paper-panel pg-toy-panel">
      <ToyHead title="Build a wishlist" id="tw" />
      <p className="pg-hint">Up to {LIMITS.wishlistItems.max} ideas. Tick them off as you like.</p>
      <form
        className="pg-addrow"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <input value={text} maxLength={LIMITS.wishlistItemLength.max} onChange={(e) => setText(e.target.value)} placeholder="A gift idea" aria-label="A gift idea" />
        <button type="submit" className="pg-red">
          Add
        </button>
      </form>
      <p className="pg-notice" role="status">
        {notice}
      </p>
      <ul className="pg-wishes">
        {list.map((w, i) => (
          <li key={`${w.text}-${i}`} className={w.done ? 'done' : ''}>
            <button type="button" className="pg-tick" role="checkbox" aria-checked={w.done} aria-label={`Tick ${w.text}`} onClick={() => setList(toggleWish(list, i))}>
              {w.done ? '✓' : ''}
            </button>
            <span>{w.text}</span>
            <button type="button" className="pg-x" aria-label={`Remove ${w.text}`} onClick={() => setList(removeWish(list, i))}>
              ×
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** A wheel of gift ideas. */
export function RouletteToy() {
  const light = useTheme() === 'light'
  const [turn, setTurn] = useState(0)
  const [pick, setPick] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const spin = () => {
    if (busy) return
    const r = spinTo(Math.random, turn)
    setBusy(true)
    setPick(null)
    setTurn(r.turn)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(
      () => {
        setPick(r.index)
        setBusy(false)
      },
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 3200,
    )
  }
  const idea = pick === null ? null : IDEAS[pick]
  return (
    <section className="pg-panel pg-roulette-panel pg-toy-panel">
      <ToyHead title="Gift idea roulette" id="tr" />
      <div className="pg-wheelbox">
        <span className="pg-pointer" aria-hidden="true">
          ▼
        </span>
        <div className="pg-wheel" style={{ transform: `rotate(${turn}deg)` }} aria-hidden="true">
          {IDEAS.map((x, i) => (
            <span key={x.key} className={`pg-seg seg-${i}${pick === i ? ' win' : ''}`}>
              <img src={light ? x.light : x.img} alt="" />
            </span>
          ))}
          <span className="pg-axle" />
        </div>
      </div>
      <div className={`pg-result${idea ? ' show' : ''}`} role="status">
        {idea ? (
          <>
            <img src={light ? idea.light : idea.img} alt="" />
            <div>
              <strong>{idea.label}</strong>
              <span>{idea.tip}</span>
            </div>
          </>
        ) : (
          <em>{busy ? 'Spinning…' : 'Spin for a gift idea.'}</em>
        )}
      </div>
      <button type="button" className="pg-red" onClick={spin} disabled={busy}>
        {pick === null ? 'Spin' : 'Spin again'}
      </button>
    </section>
  )
}

/** A card to write a note on. Sealing it shows a closed envelope, and the note can be copied. */
export function NoteToy() {
  const [text, setText] = useState('')
  const [sealed, setSealed] = useState(false)
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(text || 'Merry Christmas!')
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }
  return (
    <section className={`pg-panel pg-paper-panel pg-toy-panel pg-note-panel${sealed ? ' pg-sealed-panel' : ''}`}>
      <ToyHead title={sealed ? 'Your note is sealed' : 'Write a gift note'} id="tn" />
      {sealed ? (
        <div className="pg-sealed-view">
          <img src="/art/light/note-sealed.webp" alt="A sealed envelope with a red wax snowflake seal" />
        </div>
      ) : (
        <div className="pg-notecard">
          <textarea value={text} maxLength={NOTE_MAX} onChange={(e) => setText(clampNote(e.target.value))} placeholder="Dear friend, merry Christmas…" aria-label="Your note" rows={4} />
          <img className="pg-wax" src="/art/light/seal.png" alt="" />
          <span className="pg-count">
            {text.length}/{NOTE_MAX}
          </span>
        </div>
      )}
      <div className="pg-actions">
        {sealed && (
          <button type="button" className="pg-red" onClick={copy} aria-live="polite">
            {copied ? 'Copied' : 'Copy note'}
          </button>
        )}
        <button type="button" className={sealed ? 'pg-red pg-ghost' : 'pg-red'} onClick={() => setSealed((v) => !v)}>
          {sealed ? 'Edit note' : 'Seal it'}
        </button>
        {text && !sealed && (
          <button type="button" className="pg-red pg-ghost" onClick={() => setText('')}>
            Clear
          </button>
        )}
      </div>
    </section>
  )
}

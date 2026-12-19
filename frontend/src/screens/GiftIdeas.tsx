import { useState, type FormEvent } from 'react'
import { GIFT_IDEAS, ideaUrl, shopSearchUrl } from '../gifts.ts'
import { LIMITS } from '@holly-hush/shared'
import './gifts.css'

const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`

/**
 * Gift ideas: a small search box and the example catalog. Typing narrows the example cards. Pressing Search opens an
 * Amazon.in search for the words typed, in a new tab. Nothing about a group, a person or a draw is on this page, so
 * nothing of the sort can reach the address.
 */
export function GiftIdeas({ onBack }: { onBack: () => void }) {
  const [text, setText] = useState('')
  const needle = text.trim().toLowerCase()
  const shown = needle === '' ? GIFT_IDEAS : GIFT_IDEAS.filter((i) => `${i.title} ${i.keywords.join(' ')}`.toLowerCase().includes(needle))
  const url = shopSearchUrl(text)
  const search = (e: FormEvent) => {
    e.preventDefault()
    if (url) window.open(url, '_blank', 'noopener,noreferrer')
  }
  return (
    <div className="gi">
      <button type="button" className="gi-back" onClick={onBack}>
        <span aria-hidden="true">←</span> <u>Back</u>
      </button>
      <h1 className="gi-title">Gift ideas</h1>
      <p className="gi-lead">A few cosy places to start. Pick one or search for your own.</p>
      <form className="gi-search" onSubmit={search} role="search">
        <input
          type="search"
          value={text}
          maxLength={LIMITS.wishlistItemLength.max}
          onChange={(e) => setText(e.target.value)}
          placeholder="Search for a gift"
          aria-label="Search for a gift"
        />
        <button type="submit" className="gi-go" disabled={!url}>
          Search Amazon.in
        </button>
      </form>
      {shown.length > 0 ? (
        <ul className="gi-grid">
          {shown.map((idea) => (
            <li key={idea.id}>
              <a
                className="gi-card"
                href={ideaUrl(idea)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${idea.title}, about ${rupees(idea.priceInr)}. Search on Amazon.in (opens in a new tab)`}
              >
                <span className="gi-icon" aria-hidden="true">{idea.icon}</span>
                <span className="gi-name">{idea.title}</span>
                <span className="gi-price">about {rupees(idea.priceInr)}</span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="gi-empty">Nothing in the examples matches. Press Search to look on Amazon.in.</p>
      )}
      <p className="gi-note">Example ideas with made-up prices. Each one opens an Amazon.in search in a new tab.</p>
    </div>
  )
}

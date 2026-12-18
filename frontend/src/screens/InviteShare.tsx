import { LIMITS } from '@holly-hush/shared'
import { useState } from 'react'
import { inviteLink } from '../router.ts'
import { inviteMessage, isLocalOrigin, mailLink, whatsappLink } from '../share.ts'

export interface GroupDetails {
  name: string
  budgetInr: number
  exchangeDate: string
}

/** An invite link with ways to send it. Used after creating a group and when the host makes a new invite. */
export function InviteShare({
  code,
  details,
  children,
  variant = 'card',
}: {
  code: string
  details: GroupDetails
  children?: React.ReactNode
  /** 'scene' is the full-page look of the "Your group is ready" screen; 'card' is the compact one used in the group page. */
  variant?: 'card' | 'scene'
}) {
  const [copied, setCopied] = useState(false)
  const link = inviteLink(window.location.origin, code)
  const message = inviteMessage({ groupName: details.name, budgetInr: details.budgetInr, exchangeDate: details.exchangeDate, link })

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  if (variant === 'scene') {
    return (
      <div className="sg-ready">
        <span className="sg-label">Invite link</span>
        <div className="sg-linkrow">
          <p className="sg-link" aria-label="Invite link">
            <span>{link}</span>
          </p>
          <button type="button" className="sg-copy" onClick={copy}>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <g fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">
                <rect x="8.5" y="3.5" width="12" height="14" rx="2" />
                <path d="M15.5 20.5h-10a2 2 0 0 1-2-2v-11" strokeLinecap="round" />
              </g>
            </svg>
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
        <p className="sg-note">This link is shown only once. You can make a new one any time.</p>
        {children}
        <p className="sg-share">
          <a href={whatsappLink(message)} target="_blank" rel="noopener noreferrer">
            Share on WhatsApp
          </a>
          <span aria-hidden="true">·</span>
          <a href={mailLink(`Secret Santa: ${details.name}`, message)}>Open in my mail app</a>
        </p>
        {isLocalOrigin(window.location.origin) && (
          <p className="sg-note small">This link opens on this computer only, because the app is not hosted yet. To try it, open it in a private window.</p>
        )}
      </div>
    )
  }

  return (
    <>
      <p>Send this link to the people you want in. When they open it and sign in, they can join with one tap. It works for {LIMITS.inviteValidHours} hours.</p>
      <p className="link-box" aria-label="Invite link">
        {link}
      </p>
      <div className="actions">
        <a className="button whatsapp" href={whatsappLink(message)} target="_blank" rel="noopener noreferrer">
          Share on WhatsApp
        </a>
        <a className="button secondary" href={mailLink(`Secret Santa: ${details.name}`, message)}>
          Open in my mail app
        </a>
        <button type="button" className="secondary" onClick={copy}>
          {copied ? 'Link copied' : 'Copy link'}
        </button>
      </div>
      {isLocalOrigin(window.location.origin) && (
        <p className="note">This link opens on this computer only, because the app is not hosted yet. To try it, open it in a private window.</p>
      )}
      {children}
    </>
  )
}

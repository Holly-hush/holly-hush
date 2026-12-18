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
  const [copied, setCopied] = useState<'link' | 'message' | null>(null)
  const link = inviteLink(window.location.origin, code)
  const facts = { groupName: details.name, budgetInr: details.budgetInr, exchangeDate: details.exchangeDate, link }
  const message = inviteMessage(facts)
  const mailMessage = inviteMessage(facts, { bold: false })

  async function copy(what: 'link' | 'message') {
    try {
      await navigator.clipboard.writeText(what === 'link' ? link : message)
      setCopied(what)
    } catch {
      setCopied(null)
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
          <button type="button" className="sg-copy" onClick={() => copy('link')}>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <g fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">
                <rect x="8.5" y="3.5" width="12" height="14" rx="2" />
                <path d="M15.5 20.5h-10a2 2 0 0 1-2-2v-11" strokeLinecap="round" />
              </g>
            </svg>
            {copied === 'link' ? 'Copied' : 'Copy'}
          </button>
        </div>
        <p className="sg-note">This link is shown only once. You can make a new one any time.</p>
        {children}
        <p className="sg-share">
          <a href={whatsappLink(message)} target="_blank" rel="noopener noreferrer">
            Share on WhatsApp
          </a>
          <span aria-hidden="true">·</span>
          <a href={mailLink(`🎅 Secret Santa: ${details.name}`, mailMessage)}>Open in my mail app</a>
          <span aria-hidden="true">·</span>
          <button type="button" className="sg-textbtn" onClick={() => copy('message')}>
            {copied === 'message' ? 'Message copied' : 'Copy the invitation'}
          </button>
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
        <a className="button secondary" href={mailLink(`🎅 Secret Santa: ${details.name}`, mailMessage)}>
          Open in my mail app
        </a>
        <button type="button" className="secondary" onClick={() => copy('message')}>
          {copied === 'message' ? 'Message copied' : 'Copy the invitation'}
        </button>
        <button type="button" className="secondary" onClick={() => copy('link')}>
          {copied === 'link' ? 'Link copied' : 'Copy link only'}
        </button>
      </div>
      {isLocalOrigin(window.location.origin) && (
        <p className="note">This link opens on this computer only, because the app is not hosted yet. To try it, open it in a private window.</p>
      )}
      {children}
    </>
  )
}

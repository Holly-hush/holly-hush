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
export function InviteShare({ code, details, children }: { code: string; details: GroupDetails; children?: React.ReactNode }) {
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

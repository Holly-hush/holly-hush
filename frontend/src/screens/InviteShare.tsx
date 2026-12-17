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

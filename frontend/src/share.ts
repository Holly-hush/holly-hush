/**
 * Helpers for sharing an invite. Nothing here sends anything: each one builds a link that opens the person's own
 * WhatsApp or mail app with the message filled in, and they choose who gets it. The message holds the invite link and
 * the group's public details (name, budget, date), never any member's name, wishlist or match.
 */

import { LIMITS } from '@holly-hush/shared'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export function formatRupees(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`
}

/** "25 Dec" from "2026-12-25", for tight spots like the group page heading. Anything else is returned unchanged. */
export function formatShortDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  const month = match ? MONTHS[Number(match[2]) - 1] : undefined
  return match && month ? `${Number(match[3])} ${month.slice(0, 3)}` : iso
}

/** "25 December 2026" from "2026-12-25". Anything else is returned unchanged. */
export function formatDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!match) return iso
  const month = MONTHS[Number(match[2]) - 1]
  return month ? `${Number(match[3])} ${month} ${match[1]}` : iso
}

export interface InviteDetails {
  groupName: string
  budgetInr: number
  exchangeDate: string
  link: string
}

/**
 * The invitation, written like a friendly note: a greeting, one line on what it is, then labelled lines. WhatsApp
 * turns *text* into bold. Only the group's public details go in (name, budget, date), never a member's name,
 * wishlist or match. Mail apps do not turn *text* into bold, so a mail copy passes `bold: false` and gets the plain name.
 */
export function inviteMessage(d: InviteDetails, { bold = true }: { bold?: boolean } = {}): string {
  const group = bold ? `*${d.groupName}*` : d.groupName
  return [
    'Hello! 🎅🎄',
    'You are invited to join our Secret Santa on Holly Hush. Kindly join once you see this. 🎁',
    '',
    `Group: ${group}`,
    `Budget: ${formatRupees(d.budgetInr)}`,
    `Gifts on: ${formatDate(d.exchangeDate)}`,
    'Link:',
    d.link,
    '',
    'Everyone sees only their own match. No one in the app can see who has whom, not even the host. 🤫',
    '',
    `The link works for ${LIMITS.inviteValidHours} hours. Ho ho hush! ❄️`,
  ].join('\n')
}

export function whatsappLink(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`
}

export function mailLink(subject: string, message: string): string {
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`
}

/** A link to this computer only works on this computer, so the screen says so. */
export function isLocalOrigin(origin: string): boolean {
  try {
    const host = new URL(origin).hostname
    return host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host.endsWith('.localhost')
  } catch {
    return false
  }
}

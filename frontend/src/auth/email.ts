/**
 * Is this a well-formed email address, with a real-looking domain and extension (name@domain.ext)?
 * This only checks the shape, so "asha@test" or "asha@mail.c" are refused. It cannot tell whether the mailbox exists:
 * that is proved by the emailed code, which a made-up address can never receive.
 */
const LOCAL = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/
const LABEL = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/
const EXTENSION = /^[A-Za-z]{2,24}$/

/**
 * Mail providers accepted when someone creates an account, so placeholder addresses like name@example.com or name@test.com
 * are refused. Work and school addresses are refused too: this is a deliberate, short list. Signing in to an existing account
 * only checks the shape, so older accounts keep working.
 */
export const SIGN_UP_PROVIDERS = [
  'gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'live.com', 'msn.com', 'yahoo.com', 'yahoo.in', 'yahoo.co.in',
  'ymail.com', 'icloud.com', 'me.com', 'proton.me', 'protonmail.com', 'rediffmail.com', 'aol.com', 'zoho.com',
] as const

export function emailProblem(raw: string, options: { signUp?: boolean } = {}): string | null {
  const address = raw.trim()
  if (address === '') return 'Enter your email.'
  const parts = address.split('@')
  const [local, domain] = parts
  if (parts.length !== 2 || !local || !domain || local.length > 64 || address.length > 254 || !LOCAL.test(local)) {
    return 'Enter a valid email.'
  }
  const labels = domain.split('.')
  const extension = labels[labels.length - 1] ?? ''
  if (labels.length < 2 || !labels.every((l) => LABEL.test(l)) || !EXTENSION.test(extension)) {
    return 'Enter a valid email.'
  }
  if (options.signUp && !(SIGN_UP_PROVIDERS as readonly string[]).includes(domain.toLowerCase())) {
    return 'Enter a valid email.'
  }
  return null
}

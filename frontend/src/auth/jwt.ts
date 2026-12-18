/** The payload of a JWT as an object, or null if it cannot be read. Nothing here is trusted: the server verifies every token. */
function payloadOf(token: string): Record<string, unknown> | null {
  const part = token.split('.')[1]
  if (!part) return null
  try {
    const padded = part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=')
    const payload: unknown = JSON.parse(atob(padded))
    return typeof payload === 'object' && payload !== null ? (payload as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/**
 * Expiry time (seconds since the epoch) from a JWT's payload, or null if it cannot be read.
 * This only schedules a refresh. The server verifies every token; nothing here is trusted.
 */
export function jwtExpiry(token: string): number | null {
  const exp = payloadOf(token)?.['exp']
  return typeof exp === 'number' && Number.isFinite(exp) ? exp : null
}

/**
 * One text claim from a JWT's payload, for showing to the person it belongs to (their own email on the profile menu).
 * It is for display only: it is never sent anywhere and never used to decide who someone is.
 */
export function jwtText(token: string, claim: string): string | null {
  const value = payloadOf(token)?.[claim]
  return typeof value === 'string' && value !== '' ? value : null
}

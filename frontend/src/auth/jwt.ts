/**
 * Expiry time (seconds since the epoch) from a JWT's payload, or null if it cannot be read.
 * This only schedules a refresh. The server verifies every token; nothing here is trusted.
 */
export function jwtExpiry(token: string): number | null {
  const part = token.split('.')[1]
  if (!part) return null
  try {
    const padded = part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=')
    const payload: unknown = JSON.parse(atob(padded))
    if (typeof payload !== 'object' || payload === null) return null
    const exp = (payload as Record<string, unknown>)['exp']
    return typeof exp === 'number' && Number.isFinite(exp) ? exp : null
  } catch {
    return null
  }
}

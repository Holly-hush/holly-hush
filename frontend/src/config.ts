/** Where the app finds the deployed backend. Values come from VITE_* variables; see frontend/.env.example. */
export interface AppConfig {
  /** Base URL of the HTTP API, without a trailing slash. */
  apiUrl: string
  /** Region of the Cognito user pool. */
  region: string
  /** App client id of the user pool (a public client: there is no secret). */
  clientId: string
}

export class ConfigError extends Error {
  readonly missing: string[]
  constructor(missing: string[]) {
    super(`Missing settings: ${missing.join(', ')}`)
    this.name = 'ConfigError'
    this.missing = missing
  }
}

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')

/** Pure so it can be tested; `config()` passes the real environment. */
export function loadConfig(env: Record<string, unknown>): AppConfig {
  const apiUrl = text(env['VITE_API_URL']).replace(/\/+$/, '')
  const clientId = text(env['VITE_COGNITO_CLIENT_ID'])
  const region = text(env['VITE_AWS_REGION']) || 'ap-south-1'
  const missing: string[] = []
  if (!apiUrl) missing.push('VITE_API_URL')
  if (!clientId) missing.push('VITE_COGNITO_CLIENT_ID')
  if (missing.length > 0) throw new ConfigError(missing)
  return { apiUrl, region, clientId }
}

let cached: AppConfig | undefined

export function config(): AppConfig {
  cached ??= loadConfig(import.meta.env as Record<string, unknown>)
  return cached
}

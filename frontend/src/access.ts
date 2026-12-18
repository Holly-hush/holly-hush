import type { Route } from './router.ts'

/**
 * Which screen the app shows. Pure, so the rules for who may see what are written down once and tested.
 *
 * Most pages need a signed-in person. The playground does not: it runs the real draw in the browser with made-up
 * people, calls no backend and stores nothing, so anyone, including someone who has not signed in or whose copy of
 * the app has no backend settings, can try it.
 */
export type Screen =
  /** Development only: `?demo` shows the signed-in pages with made-up data. */
  | 'demo'
  /** The playground, outside the signed-in app. */
  | 'public-playground'
  /** The backend settings are missing. */
  | 'misconfigured'
  /** A saved session is being renewed. */
  | 'restoring'
  | 'signed'
  | 'signin'
  | 'landing'

export interface AccessInput {
  demo: boolean
  /** True when the backend settings are present. */
  configured: boolean
  restoring: boolean
  signedIn: boolean
  route: Route
}

/** Routes anyone may open without signing in. Everything else needs a signed-in person. */
export const PUBLIC_ROUTES: readonly Route['name'][] = ['playground']

export const isPublicRoute = (route: Route): boolean => PUBLIC_ROUTES.includes(route.name)

/** The side-panel entries a signed-out visitor sees: the start page and the playground. Nothing that needs an account. */
export const PUBLIC_NAV_LABELS: readonly string[] = ['Home', 'Playground']

export function chooseScreen({ demo, configured, restoring, signedIn, route }: AccessInput): Screen {
  if (demo) return 'demo'
  // The playground needs no backend, so a copy with no settings can still show it.
  if (!configured) return isPublicRoute(route) ? 'public-playground' : 'misconfigured'
  // Wait for a saved session before choosing, so a signed-in person is not shown the signed-out page for a moment.
  if (restoring) return 'restoring'
  if (signedIn) return 'signed'
  if (isPublicRoute(route)) return 'public-playground'
  if ((route.name === 'join' && route.code !== '') || route.name === 'signin') return 'signin'
  return 'landing'
}

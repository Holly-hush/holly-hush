import { describe, expect, it } from 'vitest'
import { PUBLIC_NAV_LABELS, PUBLIC_ROUTES, chooseScreen, isPublicRoute, type AccessInput } from './access.ts'
import { parseHash, type Route } from './router.ts'

const base: AccessInput = { demo: false, configured: true, restoring: false, signedIn: false, route: { name: 'home' } }
const at = (hash: string, over: Partial<AccessInput> = {}): ReturnType<typeof chooseScreen> =>
  chooseScreen({ ...base, route: parseHash(hash), ...over })

const ALL_ROUTES: Route[] = [
  { name: 'home' },
  { name: 'groups' },
  { name: 'group' },
  { name: 'reveal' },
  { name: 'exclusions' },
  { name: 'dashboard' },
  { name: 'integrity' },
  { name: 'playground' },
  { name: 'create' },
  { name: 'signin', next: '' },
  { name: 'join', code: '' },
  { name: 'join', code: 'ABCD-EFGH-JKLM' },
]

describe('the playground is open to everyone', () => {
  it('shows without signing in', () => {
    expect(at('#/playground')).toBe('public-playground')
  })

  it('shows even when the backend settings are missing, because it uses no backend', () => {
    expect(at('#/playground', { configured: false })).toBe('public-playground')
  })

  it('shows the signed-in app, not the public copy, once someone is signed in', () => {
    expect(at('#/playground', { signedIn: true })).toBe('signed')
  })

  it('waits for a saved session first, so a signed-in person never sees the signed-out copy', () => {
    expect(at('#/playground', { restoring: true })).toBe('restoring')
  })

  it('is the only public page', () => {
    expect(PUBLIC_ROUTES).toEqual(['playground'])
    const open = ALL_ROUTES.filter(isPublicRoute).map((r) => r.name)
    expect(open).toEqual(['playground'])
  })
})

describe('every other page still needs a sign-in', () => {
  it('sends a signed-out visitor to the start page for each signed-in page', () => {
    for (const hash of ['', '#/groups', '#/group', '#/reveal', '#/exclusions', '#/dashboard', '#/integrity', '#/create', '#/join']) {
      expect(at(hash)).toBe('landing')
    }
  })

  it('shows the sign-in form for the sign-in page and for an invite link', () => {
    expect(at('#/signin')).toBe('signin')
    expect(at('#/join?code=ABCD-EFGH-JKLM')).toBe('signin')
  })

  it('shows the signed-in app to a signed-in person on any page', () => {
    for (const route of ALL_ROUTES) expect(chooseScreen({ ...base, signedIn: true, route })).toBe('signed')
  })

  it('says the app is not set up on every other page when the settings are missing', () => {
    for (const route of ALL_ROUTES.filter((r) => r.name !== 'playground')) {
      expect(chooseScreen({ ...base, configured: false, route })).toBe('misconfigured')
    }
  })

  it('shows the demo only in demo mode', () => {
    expect(at('#/groups', { demo: true })).toBe('demo')
    expect(at('#/playground', { demo: true })).toBe('demo')
  })

  it('never shows a signed-in page to someone who is not signed in', () => {
    for (const route of ALL_ROUTES) {
      for (const configured of [true, false]) {
        for (const restoring of [true, false]) {
          expect(chooseScreen({ ...base, configured, restoring, route })).not.toBe('signed')
        }
      }
    }
  })
})

describe('what a signed-out visitor sees in the side panel', () => {
  it('is only the start page and the playground', () => {
    expect(PUBLIC_NAV_LABELS).toEqual(['Home', 'Playground'])
  })
})

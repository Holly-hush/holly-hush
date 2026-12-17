import { useEffect, useState } from 'react'
import { formatInviteInput } from './invite.ts'

/** The app's pages. They live in the part of the address after `#`, so no server is involved. */
export type Route = { name: 'home' } | { name: 'create' } | { name: 'signin' } | { name: 'join'; code: string }

/** Pure so it can be tested. An unknown address is the home page. */
export function parseHash(hash: string): Route {
  const [path = '', query = ''] = hash.replace(/^#/, '').split('?')
  if (path === '/join') {
    const code = new URLSearchParams(query).get('code') ?? ''
    return { name: 'join', code: formatInviteInput(code) }
  }
  if (path === '/create') return { name: 'create' }
  if (path === '/signin') return { name: 'signin' }
  return { name: 'home' }
}

/** Go to a page, for example '/create'. An empty path is the home page. */
export function navigate(path: string): void {
  window.location.hash = path
}

/** The link a host shares. The code sits after `#`, which browsers never send to a server. */
export function inviteLink(origin: string, code: string): string {
  return `${origin}/#/join?code=${encodeURIComponent(code)}`
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash))
  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash))
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}

/** Take the code out of the address bar once it has been read, so it is not left in history or screenshots. */
export function clearInviteFromAddress(): void {
  if (window.location.hash.includes('code=')) {
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#/join`)
  }
}

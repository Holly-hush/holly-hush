import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApi } from './api/client.ts'
import { checkCreate, checkWishlist, isRealDate, localToday, wishIcon, withoutWish, type CreateForm } from './forms.ts'
import { parseHash } from './router.ts'
import { formatDate, formatRupees, inviteMessage, isLocalOrigin, mailLink, whatsappLink } from './share.ts'

const good: CreateForm = { name: ' Family Christmas ', budget: '500', date: '2026-12-25', displayName: ' Asha ' }

describe('create group form', () => {
  it('trims and builds the request', () => {
    expect(checkCreate(good, '2026-12-17')).toEqual({
      ok: true,
      value: { name: 'Family Christmas', budgetInr: 500, exchangeDate: '2026-12-25', displayName: 'Asha' },
    })
  })

  it.each<[Partial<CreateForm>, string]>([
    [{ name: '   ' }, 'name'],
    [{ name: 'x'.repeat(61) }, 'name'],
    [{ budget: '' }, 'budget'],
    [{ budget: '12.5' }, 'budget'],
    [{ budget: '-5' }, 'budget'],
    [{ budget: '0' }, 'budget'],
    [{ budget: '100001' }, 'budget'],
    [{ date: '' }, 'date'],
    [{ date: '2026-02-30' }, 'date'],
    [{ date: '2026-12-16' }, 'today'],
    [{ displayName: ' ' }, 'name'],
    [{ displayName: 'y'.repeat(41) }, 'name'],
  ])('refuses %j', (patch) => {
    expect(checkCreate({ ...good, ...patch }, '2026-12-17').ok).toBe(false)
  })

  it('accepts the limits exactly, and today', () => {
    expect(checkCreate({ ...good, name: 'n'.repeat(60), budget: '100000', date: '2026-12-17', displayName: 'd'.repeat(40) }, '2026-12-17').ok).toBe(true)
    expect(checkCreate({ ...good, budget: '1' }, '2026-12-17').ok).toBe(true)
  })

  it('knows real calendar dates, and today in local time', () => {
    expect(isRealDate('2028-02-29')).toBe(true)
    expect(isRealDate('2027-02-29')).toBe(false)
    expect(isRealDate('25-12-2026')).toBe(false)
    expect(localToday(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })
})

describe('wishlist form', () => {
  it('trims, drops empty rows and keeps the order', () => {
    expect(checkWishlist([' book ', '', '  ', 'mug'])).toEqual({ ok: true, value: ['book', 'mug'] })
    expect(checkWishlist([''])).toEqual({ ok: true, value: [] })
  })

  it('refuses more than five wishes or a wish that is too long', () => {
    expect(checkWishlist(['1', '2', '3', '4', '5', '6']).ok).toBe(false)
    expect(checkWishlist(['1', '2', '3', '4', '5']).ok).toBe(true)
    expect(checkWishlist(['a'.repeat(101)]).ok).toBe(false)
    expect(checkWishlist(['a'.repeat(100)]).ok).toBe(true)
  })
})

describe('removing a wish', () => {
  it('takes out just that wish and keeps the order of the rest', () => {
    expect(withoutWish(['a', 'b', 'c'], 1)).toEqual(['a', 'c'])
    expect(withoutWish(['a', 'b', 'c'], 0)).toEqual(['b', 'c'])
  })

  it('leaves one empty box when the last wish is removed', () => {
    expect(withoutWish(['a'], 0)).toEqual([''])
  })

  it('does not change the list for an index that is not there', () => {
    expect(withoutWish(['a', 'b'], 7)).toEqual(['a', 'b'])
  })

  it('gives every wish a small picture, repeating after five', () => {
    expect(wishIcon(0)).toBe(wishIcon(5))
    expect(new Set([0, 1, 2, 3, 4].map(wishIcon)).size).toBe(5)
  })
})

describe('sharing an invite', () => {
  const details = { groupName: 'Family Christmas', budgetInr: 1500, exchangeDate: '2026-12-25', link: 'https://x.test/#/join?code=K7M2-9QXA-4TLE' }

  it('formats rupees and dates', () => {
    expect(formatRupees(1500)).toBe('₹1,500')
    expect(formatRupees(100000)).toBe('₹1,00,000')
    expect(formatDate('2026-12-05')).toBe('5 December 2026')
    expect(formatDate('nonsense')).toBe('nonsense')
  })

  it('writes a message with the public details and the link, and nothing about people', () => {
    const message = inviteMessage(details)
    expect(message).toContain('Family Christmas')
    expect(message).toContain('₹1,500')
    expect(message).toContain('25 December 2026')
    expect(message).toContain('Group: *Family Christmas*')
    expect(message).toContain('Budget: ₹1,500')
    expect(message).toContain('Gifts on: 25 December 2026')
    expect(message).toContain('48 hours')
    expect(message).toContain('🎅')
    // like the reference note: the label, then the link on its own line
    expect(message).toContain('Link:\n' + details.link)
  })

  it('writes the mail copy without the WhatsApp bold marks, so no stray asterisks show', () => {
    const mail = inviteMessage(details, { bold: false })
    expect(mail).toContain('Group: Family Christmas\n')
    expect(mail).not.toContain('*')
    // everything else is the same as the WhatsApp copy
    expect(inviteMessage(details).replace(/\*/g, '')).toBe(mail)
  })

  it('builds links that open WhatsApp and the mail app with the text encoded', () => {
    const message = inviteMessage(details)
    const wa = whatsappLink(message)
    expect(wa.startsWith('https://wa.me/?text=')).toBe(true)
    expect(decodeURIComponent(wa.slice('https://wa.me/?text='.length))).toBe(message)
    const mail = mailLink('Secret Santa: a & b', message)
    expect(mail.startsWith('mailto:?subject=')).toBe(true)
    expect(mail).toContain(encodeURIComponent('a & b'))
  })

  it('knows when an address only works on this computer', () => {
    expect(isLocalOrigin('http://localhost:5173')).toBe(true)
    expect(isLocalOrigin('http://127.0.0.1:5173')).toBe(true)
    expect(isLocalOrigin('https://main.example.test')).toBe(false)
    expect(isLocalOrigin('not a url')).toBe(false)
  })
})

describe('routes', () => {
  it('finds the create page, and still treats anything unknown as home', () => {
    expect(parseHash('#/create')).toEqual({ name: 'create' })
    expect(parseHash('#/signin')).toEqual({ name: 'signin' })
    expect(parseHash('#/whatever')).toEqual({ name: 'home' })
    expect(parseHash('')).toEqual({ name: 'home' })
  })
})

describe('API paths', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('calls the contract routes with the ids encoded', async () => {
    const fetchMock = vi.fn(async () => new Response('{}', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    vi.stubGlobal('sessionStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} })
    const { session } = await import('./auth/session.ts')
    const jwt = `x.${btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 }))}.y`
    session.start({ idToken: jwt, refreshToken: 'r', expiresIn: 3600 })
    const api = createApi({ apiUrl: 'https://api.example.test', region: 'ap-south-1', clientId: 'c' })

    await api.createGroup({ name: 'n', budgetInr: 1, exchangeDate: '2026-12-25', displayName: 'd' })
    await api.getGroup('g/1')
    await api.createInvite('g_1')
    await api.getWishlist('g_1')
    await api.setWishlist('g_1', { items: ['a'] })
    await api.removeMember('g_1', 'm_1', { expectedVersion: 3 })

    const calls = (fetchMock.mock.calls as unknown as [string, RequestInit][]).map(([url, init]) => `${init.method} ${url.replace('https://api.example.test', '')}`)
    expect(calls).toEqual([
      'POST /groups',
      'GET /groups/g%2F1',
      'POST /groups/g_1/invite',
      'GET /groups/g_1/me/wishlist',
      'PUT /groups/g_1/me/wishlist',
      'POST /groups/g_1/members/m_1/remove',
    ])
    session.end()
  })
})

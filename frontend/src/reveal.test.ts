import * as fc from 'fast-check'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApi } from './api/client.ts'
import { ApiError } from './api/errors.ts'
import type { AppConfig } from './config.ts'
import {
  formatBudget,
  formatExchangeDate,
  initialStep,
  readReveal,
  revealBody,
  revealPath,
  revealReducer,
  type RevealEvent,
  type RevealStep,
} from './reveal.ts'

vi.mock('./auth/session.ts', () => ({ session: { token: async () => 'TOKEN', end: vi.fn() } }))

const answer = { receiverName: 'Riya', wishlist: ['Coffee mug', 'Sketchbook'], state: 'LOCKED' as const }
const run = (start: RevealStep, ...events: RevealEvent[]) => events.reduce(revealReducer, start)
const fail = (code: string, status = 409): RevealEvent => ({ type: 'failed', status, code })

describe('reveal steps', () => {
  it('starts with the warning when nobody has revealed yet, without it once locked, and waits before the draw', () => {
    expect(initialStep('DRAWN')).toEqual({ kind: 'ready', needsConfirm: true })
    expect(initialStep('LOCKED')).toEqual({ kind: 'ready', needsConfirm: false })
    expect(initialStep('OPEN')).toEqual({ kind: 'waiting' })
  })

  it('DRAWN: shows the warning, and calls with confirmation only after the person confirms', () => {
    const start = initialStep('DRAWN')
    expect(run(start, { type: 'open' })).toEqual({ kind: 'confirm' })
    expect(run(start, { type: 'open' }, { type: 'confirm' })).toEqual({ kind: 'loading', confirmed: true })
    expect(run(start, { type: 'open' }, { type: 'confirm' }, { type: 'succeeded', response: answer })).toEqual({
      kind: 'revealed',
      receiverName: 'Riya',
      wishlist: ['Coffee mug', 'Sketchbook'],
    })
  })

  it('DRAWN: "Not yet" goes back to the closed gift and calls nothing', () => {
    expect(run(initialStep('DRAWN'), { type: 'open' }, { type: 'cancel' })).toEqual({ kind: 'ready', needsConfirm: true })
  })

  it('LOCKED: no warning, the call goes straight out without confirmation', () => {
    expect(run(initialStep('LOCKED'), { type: 'open' })).toEqual({ kind: 'loading', confirmed: false })
  })

  it('LOCK_CONFIRMATION_REQUIRED shows the warning instead of an error', () => {
    expect(run(initialStep('LOCKED'), { type: 'open' }, fail('LOCK_CONFIRMATION_REQUIRED'))).toEqual({ kind: 'confirm' })
  })

  it('WRONG_STATE means not drawn yet', () => {
    expect(run(initialStep('LOCKED'), { type: 'open' }, fail('WRONG_STATE'))).toEqual({ kind: 'waiting' })
  })

  it('VERSION_CONFLICT can be retried, with exactly the confirmation given before', () => {
    const confirmedFailure = run(initialStep('DRAWN'), { type: 'open' }, { type: 'confirm' }, fail('VERSION_CONFLICT'))
    expect(confirmedFailure).toMatchObject({ kind: 'error', code: 'VERSION_CONFLICT', canRetry: true })
    expect(revealReducer(confirmedFailure, { type: 'retry' })).toEqual({ kind: 'loading', confirmed: true })

    const lockedFailure = run(initialStep('LOCKED'), { type: 'open' }, fail('VERSION_CONFLICT'))
    expect(revealReducer(lockedFailure, { type: 'retry' })).toEqual({ kind: 'loading', confirmed: false })
  })

  it('network trouble, rate limits and server errors can be retried', () => {
    for (const [code, status] of [['NETWORK', 0], ['UNKNOWN', 429], ['UNKNOWN', 502]] as const) {
      expect(run(initialStep('LOCKED'), { type: 'open' }, fail(code, status))).toMatchObject({ kind: 'error', canRetry: true })
    }
  })

  it('not a member and not found are final: retry does nothing', () => {
    for (const [code, status] of [['NOT_A_MEMBER', 403], ['NOT_FOUND', 404]] as const) {
      const step = run(initialStep('LOCKED'), { type: 'open' }, fail(code, status))
      expect(step).toMatchObject({ kind: 'error', code, canRetry: false })
      expect(revealReducer(step, { type: 'retry' })).toBe(step)
    }
  })

  it('ignores results that arrive when nothing is loading', () => {
    const ready = initialStep('DRAWN')
    expect(revealReducer(ready, { type: 'succeeded', response: answer })).toBe(ready)
    expect(revealReducer(ready, fail('VERSION_CONFLICT'))).toBe(ready)
    expect(revealReducer({ kind: 'waiting' }, { type: 'open' })).toEqual({ kind: 'waiting' })
  })

  it('copies the wishlist, so the screen never holds the response object itself', () => {
    const response = { ...answer, wishlist: ['Mug'] }
    const step = run(initialStep('LOCKED'), { type: 'open' }, { type: 'succeeded', response })
    response.wishlist.push('changed later')
    expect(step).toMatchObject({ wishlist: ['Mug'] })
  })

  const event = fc.oneof(
    fc.constantFrom<RevealEvent>({ type: 'open' }, { type: 'confirm' }, { type: 'cancel' }, { type: 'retry' }),
    fc.constant<RevealEvent>({ type: 'succeeded', response: answer }),
    fc
      .constantFrom('VERSION_CONFLICT', 'LOCK_CONFIRMATION_REQUIRED', 'WRONG_STATE', 'NOT_A_MEMBER', 'NOT_FOUND', 'NETWORK', 'UNKNOWN')
      .map((code): RevealEvent => fail(code)),
  )

  it('property: confirmation is only ever sent after the person pressed "Open it"', () => {
    fc.assert(
      fc.property(fc.constantFrom('OPEN', 'DRAWN', 'LOCKED' as const), fc.array(event, { maxLength: 30 }), (state, events) => {
        let step = initialStep(state)
        let confirmedByPerson = false
        for (const e of events) {
          if (e.type === 'confirm' && step.kind === 'confirm') confirmedByPerson = true
          step = revealReducer(step, e)
          if (step.kind === 'loading' && step.confirmed) expect(confirmedByPerson).toBe(true)
        }
      }),
    )
  })

  it('property: a name is only ever shown after a successful answer while loading', () => {
    fc.assert(
      fc.property(fc.constantFrom('OPEN', 'DRAWN', 'LOCKED' as const), fc.array(event, { maxLength: 30 }), (state, events) => {
        let step = initialStep(state)
        for (const e of events) {
          const before = step
          step = revealReducer(step, e)
          if (step.kind === 'revealed' && before.kind !== 'revealed') {
            expect(before.kind).toBe('loading')
            expect(e.type).toBe('succeeded')
          }
        }
      }),
    )
  })
})

describe('reveal request and answer', () => {
  it('sends confirmLock only when confirming', () => {
    expect(revealBody(true)).toEqual({ confirmLock: true })
    expect(revealBody(false)).toEqual({})
    expect('confirmLock' in revealBody(false)).toBe(false)
  })

  it('builds the path and escapes the group id', () => {
    expect(revealPath('g_1')).toBe('/groups/g_1/reveal')
    expect(revealPath('a/b?c')).toBe('/groups/a%2Fb%3Fc/reveal')
  })

  it('keeps only the public fields of a good answer', () => {
    expect(readReveal({ ...answer, sub: 'sub-1', giverId: 'm_2' })).toEqual(answer)
    expect(Object.keys(readReveal({ ...answer, extra: 1 }) ?? {}).sort()).toEqual(['receiverName', 'state', 'wishlist'])
  })

  it('refuses an answer of the wrong shape', () => {
    for (const bad of [
      null,
      'Riya',
      {},
      { ...answer, receiverName: '' },
      { ...answer, receiverName: 5 },
      { ...answer, wishlist: 'Mug' },
      { ...answer, wishlist: [1] },
      { ...answer, state: 'DRAWN' },
    ]) {
      expect(readReveal(bad)).toBeNull()
    }
  })

  it('formats the budget in rupees and the date without time zones', () => {
    expect(formatBudget(1500)).toBe('₹1,500')
    expect(formatBudget(100000)).toBe('₹1,00,000')
    expect(formatExchangeDate('2026-12-25')).toBe('25 Dec 2026')
    expect(formatExchangeDate('2027-01-05')).toBe('5 Jan 2027')
    expect(formatExchangeDate('2026-13-01')).toBe('2026-13-01')
    expect(formatExchangeDate('soon')).toBe('soon')
  })
})

describe('reveal API method', () => {
  const config: AppConfig = { apiUrl: 'https://api.example.test', region: 'ap-south-1', clientId: 'client-1' }
  const writes = vi.fn()
  const fakeStorage = () => ({ getItem: () => null, setItem: writes, removeItem: writes, clear: writes, key: () => null, length: 0 })

  beforeEach(() => {
    writes.mockClear()
    vi.stubGlobal('localStorage', fakeStorage())
    vi.stubGlobal('sessionStorage', fakeStorage())
    for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) vi.spyOn(console, level)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  const stubFetch = (status: number, body: unknown) => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }))
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
  }

  it('posts confirmLock when confirming, and returns the checked answer', async () => {
    const fetchMock = stubFetch(200, { ...answer, sub: 'sub-1' })
    const out = await createApi(config).reveal('g_1', revealBody(true))
    expect(out).toEqual(answer)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api.example.test/groups/g_1/reveal')
    expect(init.method).toBe('POST')
    expect(init.body).toBe('{"confirmLock":true}')
  })

  it('posts an empty body when not confirming', async () => {
    const fetchMock = stubFetch(200, answer)
    await createApi(config).reveal('g_1', revealBody(false))
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(init.body).toBe('{}')
  })

  it('turns an answer of the wrong shape into a plain failure', async () => {
    stubFetch(200, { receiverName: 'Riya' })
    await expect(createApi(config).reveal('g_1', {})).rejects.toMatchObject({ status: 0, code: 'UNKNOWN' })
  })

  it('passes the contract error code through', async () => {
    stubFetch(409, { error: 'LOCK_CONFIRMATION_REQUIRED', message: 'confirm first' })
    const err = await createApi(config).reveal('g_1', {}).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err).toMatchObject({ status: 409, code: 'LOCK_CONFIRMATION_REQUIRED' })
  })

  it('a whole reveal writes nothing to storage and logs nothing', async () => {
    stubFetch(200, answer)
    let step = run(initialStep('DRAWN'), { type: 'open' }, { type: 'confirm' })
    if (step.kind !== 'loading') throw new Error('expected loading')
    const response = await createApi(config).reveal('g_1', revealBody(step.confirmed))
    step = revealReducer(step, { type: 'succeeded', response })
    expect(step.kind).toBe('revealed')
    expect(writes).not.toHaveBeenCalled()
    for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) expect(console[level]).not.toHaveBeenCalled()
  })
})

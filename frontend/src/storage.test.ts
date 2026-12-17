import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { forgetAllGroups, forgetGroupId, MAX_REMEMBERED_GROUPS, rememberedGroupId, rememberedGroupIds, rememberGroupId } from './storage.ts'

/** A stand-in for the browser's localStorage, so these run without a browser. */
function fakeStorage(): Storage {
  const data = new Map<string, string>()
  return {
    get length() {
      return data.size
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, String(value)),
  }
}

describe('remembered groups on this device', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', fakeStorage())
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('starts empty', () => {
    expect(rememberedGroupId()).toBeNull()
    expect(rememberedGroupIds()).toEqual([])
  })

  it('keeps the earlier group when another is started or joined, newest first', () => {
    rememberGroupId('g_first')
    rememberGroupId('g_second')
    expect(rememberedGroupId()).toBe('g_second')
    expect(rememberedGroupIds()).toEqual(['g_second', 'g_first'])
  })

  it('does not list a group twice, and switching back puts it first', () => {
    rememberGroupId('g_a')
    rememberGroupId('g_b')
    rememberGroupId('g_a')
    expect(rememberedGroupIds()).toEqual(['g_a', 'g_b'])
  })

  it('keeps at most five groups, dropping the oldest', () => {
    for (let i = 1; i <= MAX_REMEMBERED_GROUPS + 2; i++) rememberGroupId(`g_${i}`)
    const ids = rememberedGroupIds()
    expect(ids).toHaveLength(MAX_REMEMBERED_GROUPS)
    expect(ids[0]).toBe(`g_${MAX_REMEMBERED_GROUPS + 2}`)
    expect(ids).not.toContain('g_1')
  })

  it('forgetting the one shown now brings the next one up; forgetting by id removes only that one', () => {
    rememberGroupId('g_a')
    rememberGroupId('g_b')
    rememberGroupId('g_c')
    forgetGroupId()
    expect(rememberedGroupIds()).toEqual(['g_b', 'g_a'])
    forgetGroupId('g_a')
    expect(rememberedGroupIds()).toEqual(['g_b'])
  })

  it('forgets everything on sign out', () => {
    rememberGroupId('g_a')
    rememberGroupId('g_b')
    forgetAllGroups()
    expect(rememberedGroupIds()).toEqual([])
    expect(rememberedGroupId()).toBeNull()
  })

  it('still finds the single group an earlier version stored, and moves it to the new key', () => {
    localStorage.setItem('hh.groupId', 'g_old')
    expect(rememberedGroupId()).toBe('g_old')
    rememberGroupId('g_new')
    expect(rememberedGroupIds()).toEqual(['g_new', 'g_old'])
    expect(localStorage.getItem('hh.groupId')).toBeNull()
  })

  it('treats damaged stored data as empty instead of crashing', () => {
    localStorage.setItem('hh.groups', '{not json')
    expect(rememberedGroupIds()).toEqual([])
    localStorage.setItem('hh.groups', '{"a":1}')
    expect(rememberedGroupIds()).toEqual([])
    localStorage.setItem('hh.groups', '["g_ok", 5, ""]')
    expect(rememberedGroupIds()).toEqual(['g_ok'])
  })

  it('never throws when storage is unavailable', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
      removeItem: () => {
        throw new Error('blocked')
      },
    })
    expect(rememberedGroupId()).toBeNull()
    expect(() => rememberGroupId('g_a')).not.toThrow()
    expect(() => forgetGroupId()).not.toThrow()
    expect(() => forgetAllGroups()).not.toThrow()
  })
})

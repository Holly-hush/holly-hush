import * as fc from 'fast-check'
import { LIMITS } from '@holly-hush/shared'
import { describe, expect, it } from 'vitest'
import { AFFILIATE_TAG, GIFT_IDEAS, ideaUrl, searchText, shopSearchUrl, suggestIdeas } from './gifts.ts'

describe('the shop search link', () => {
  it('is a plain search on the shop, with the item as the only parameter', () => {
    const url = new URL(shopSearchUrl('Coffee mug') as string)
    expect(url.protocol).toBe('https:')
    expect(url.hostname).toBe('www.amazon.in')
    expect(url.pathname).toBe('/s')
    expect([...url.searchParams.keys()]).toEqual(['k'])
    expect(url.searchParams.get('k')).toBe('Coffee mug')
    expect(url.hash).toBe('')
    expect(url.username + url.password).toBe('')
    expect(shopSearchUrl('Coffee mug')).toBe('https://www.amazon.in/s?k=Coffee+mug')
  })

  it('has no affiliate tag and nothing but the search words', () => {
    const link = shopSearchUrl('Fairy lights') as string
    expect(link).not.toMatch(/tag=|ref=|linkCode|creative|camp/i)
    expect(link.split('?')[1]).toBe('k=Fairy+lights')
  })

  it('keeps characters that could break out of the address inside the search words', () => {
    for (const item of ['Tom & Jerry book', 'a=1&tag=x', 'C# guide', 'who? what/where', '100% cotton', 'a#b?c=d', '"quoted" <b>bold</b>', 'rock\\roll']) {
      const url = new URL(shopSearchUrl(item) as string)
      expect(url.hostname).toBe('www.amazon.in')
      expect([...url.searchParams.keys()]).toEqual(['k'])
      expect(url.searchParams.get('k')).toBe(searchText(item))
      expect(url.hash).toBe('')
    }
    expect(new URL(shopSearchUrl('a=1&tag=x') as string).searchParams.get('tag')).toBeNull()
  })

  it('handles other scripts and emoji', () => {
    expect(new URL(shopSearchUrl('कॉफ़ी मग') as string).searchParams.get('k')).toBe('कॉफ़ी मग')
    expect(new URL(shopSearchUrl('🎁 box') as string).searchParams.get('k')).toBe('🎁 box')
  })

  it('turns control characters and runs of spaces into single spaces', () => {
    expect(searchText('  Coffee \t\n  mug \r\n')).toBe('Coffee mug')
    expect(searchText('a\u0000b\u0007c')).toBe('a b c')
    expect(searchText('x‮y')).toBe('x‮y') // other characters are left alone
  })

  it('gives nothing to search for when the item is empty or only spaces', () => {
    expect(shopSearchUrl('')).toBeNull()
    expect(shopSearchUrl('   \t\n ')).toBeNull()
    expect(shopSearchUrl('\u0000\u0001')).toBeNull()
  })

  it('cuts a very long item to the wishlist item limit, by characters not bytes', () => {
    const long = 'a'.repeat(500)
    expect(searchText(long)).toHaveLength(LIMITS.wishlistItemLength.max)
    const emoji = '🎁'.repeat(300)
    expect([...searchText(emoji)]).toHaveLength(LIMITS.wishlistItemLength.max)
    expect(searchText('x'.repeat(99) + ' ' + 'y'.repeat(10)).endsWith(' ')).toBe(false)
  })

  it('property: any text gives either nothing or an address on the shop with only the search words', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 300 }), (item) => {
        const link = shopSearchUrl(item)
        const words = searchText(item)
        if (words === '') {
          expect(link).toBeNull()
        } else {
          const url = new URL(link as string)
          expect(url.origin).toBe('https://www.amazon.in')
          expect(url.pathname).toBe('/s')
          expect([...url.searchParams.keys()]).toEqual(['k'])
          expect(url.searchParams.get('k')).toBe(words)
          expect(url.hash).toBe('')
          expect([...words].length).toBeLessThanOrEqual(LIMITS.wishlistItemLength.max)
        }
      }),
    )
  })
})

describe('links in the screens', () => {
  const sources = import.meta.glob<string>('./screens/*.tsx', { query: '?raw', import: 'default', eager: true })
  const files = Object.keys(sources)

  it('finds the screens to check', () => {
    expect(files.length).toBeGreaterThan(3)
  })

  it('every link that opens a new tab says rel="noopener noreferrer"', () => {
    for (const file of files) {
      const source = sources[file] as string
      for (const tag of source.match(/<a\b[^>]*>/gs) ?? []) {
        if (/target=["{]/.test(tag)) expect(tag, `${file}: ${tag}`).toMatch(/rel=["{]?["']?noopener noreferrer/)
      }
    }
  })

  it('no screen counts or logs clicks on a shop link', () => {
    for (const file of files) {
      const source = sources[file] as string
      if (!source.includes('shopSearchUrl')) continue
      expect(source).not.toMatch(/console\./)
      expect(source).not.toMatch(/sendBeacon|analytics|track\(/i)
      expect(source).not.toMatch(/onClick=\{[^}]*\}[^>]*shopSearchUrl/)
    }
  })
})

describe('the dummy gift ideas', () => {
  it('has unique ids and sensible prices', () => {
    expect(new Set(GIFT_IDEAS.map((i) => i.id)).size).toBe(GIFT_IDEAS.length)
    for (const idea of GIFT_IDEAS) expect(idea.priceInr).toBeGreaterThan(0)
  })

  it('suggests at most four, none over the budget', () => {
    fc.assert(
      fc.property(fc.array(fc.string({ maxLength: 20 }), { maxLength: 5 }), fc.option(fc.integer({ min: 0, max: 2000 }), { nil: undefined }), (list, budget) => {
        const ideas = suggestIdeas(list, budget)
        expect(ideas.length).toBeLessThanOrEqual(4)
        if (budget !== undefined) for (const i of ideas) expect(i.priceInr).toBeLessThanOrEqual(budget)
      }),
    )
  })

  it('puts ideas that match the wishlist first', () => {
    expect(suggestIdeas(['a nice scarf'], undefined)[0]?.id).toBe('scarf')
    expect(suggestIdeas(['Coffee mug'], undefined)[0]?.id).toBe('mug')
  })

  it('suggests nothing when the budget is below every price', () => {
    expect(suggestIdeas([], 10)).toEqual([])
  })

  it('links are plain searches with no tag while the tag is empty', () => {
    expect(AFFILIATE_TAG).toBe('')
    for (const idea of GIFT_IDEAS) {
      const url = new URL(ideaUrl(idea))
      expect(url.origin).toBe('https://www.amazon.in')
      expect([...url.searchParams.keys()]).toEqual(['k'])
    }
  })
})

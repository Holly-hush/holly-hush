import { LIMITS } from '@holly-hush/shared'

/**
 * A search link for a wishlist item, shown to the person who drew it (on their own reveal). It is built from the
 * item's text and nothing else: the function takes no name, no group id and no other argument, so nothing about the
 * people or the draw can end up in the address. There is no affiliate tag and no tracking, and the app logs and
 * counts no clicks. Links open in a new tab with `rel="noopener noreferrer"`, so the shop is not told which page the
 * visitor came from.
 */
const SHOP_SEARCH = 'https://www.amazon.in/s'

/** Control characters (tabs, line breaks and the like) become spaces so they cannot split or hide anything. */
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f-\u009f]+/g

/** The words to search for: control characters turned into spaces, runs of spaces made one, cut to the item limit. */
export function searchText(item: string): string {
  const flat = item.replace(CONTROL, ' ').replace(/\s+/g, ' ').trim()
  return [...flat].slice(0, LIMITS.wishlistItemLength.max).join('').trim()
}

/** The shop search address for an item, or null when there is nothing to search for. */
export function shopSearchUrl(item: string): string | null {
  const text = searchText(item)
  if (text === '') return null
  const url = new URL(SHOP_SEARCH)
  url.searchParams.set('k', text)
  return url.toString()
}

/**
 * Where an affiliate tag would go. It is empty on purpose: nobody on the team has an Associates account yet, so no
 * tag is added and the links stay plain searches. When one exists, set it here (one place) and every link carries it.
 */
export const AFFILIATE_TAG = ''

export type GiftIdea = {
  id: string
  /** A single emoji used as the picture, so there is no image file to ship or credit. */
  icon: string
  title: string
  /** An example price in rupees. These are made-up demo values, not live prices. */
  priceInr: number
  /** What the shop search looks for. */
  search: string
  /** Words in a wishlist item that make this idea more relevant. */
  keywords: string[]
}

/** A small dummy catalog of Christmas-flavoured ideas. Titles and prices are examples, labelled as such on screen. */
export const GIFT_IDEAS: readonly GiftIdea[] = [
  { id: 'mug', icon: '☕', title: 'Cosy reindeer mug', priceInr: 399, search: 'christmas reindeer coffee mug', keywords: ['mug', 'coffee', 'tea', 'cup'] },
  { id: 'socks', icon: '🧦', title: 'Snowflake woolly socks', priceInr: 349, search: 'christmas woolly socks', keywords: ['sock', 'wool', 'warm'] },
  { id: 'candle', icon: '🕯️', title: 'Pine and cinnamon candle', priceInr: 499, search: 'christmas scented candle', keywords: ['candle', 'scent', 'aroma'] },
  { id: 'cocoa', icon: '🍫', title: 'Hot chocolate gift set', priceInr: 599, search: 'hot chocolate gift set', keywords: ['chocolate', 'cocoa', 'sweet', 'snack'] },
  { id: 'lights', icon: '✨', title: 'Warm fairy lights', priceInr: 449, search: 'fairy lights warm white', keywords: ['light', 'lamp', 'decor'] },
  { id: 'book', icon: '📖', title: 'A cosy winter read', priceInr: 299, search: 'winter cosy fiction book', keywords: ['book', 'read', 'novel'] },
  { id: 'scarf', icon: '🧣', title: 'Soft knit scarf', priceInr: 799, search: 'knit winter scarf', keywords: ['scarf', 'knit', 'muffler'] },
  { id: 'ornament', icon: '🔔', title: 'Glass bauble set', priceInr: 549, search: 'christmas glass baubles set', keywords: ['bauble', 'ornament', 'tree'] },
  { id: 'cookies', icon: '🍪', title: 'Gingerbread cookie kit', priceInr: 699, search: 'gingerbread cookie kit', keywords: ['cookie', 'bake', 'ginger'] },
  { id: 'blanket', icon: '🛋️', title: 'Fleece throw blanket', priceInr: 999, search: 'fleece throw blanket', keywords: ['blanket', 'throw', 'sofa'] },
]

/** Up to `count` ideas: ones matching the wishlist first, then the rest in catalog order; none over the budget. */
export function suggestIdeas(wishlist: readonly string[], budgetInr: number | undefined, count = 4): GiftIdea[] {
  const text = wishlist.join(' ').toLowerCase()
  const score = (idea: GiftIdea) => idea.keywords.filter((k) => text.includes(k)).length
  return GIFT_IDEAS.map((idea, order) => ({ idea, order }))
    .filter(({ idea }) => budgetInr === undefined || idea.priceInr <= budgetInr)
    .sort((a, b) => score(b.idea) - score(a.idea) || a.order - b.order)
    .slice(0, count)
    .map(({ idea }) => idea)
}

/** The shop address for a catalog idea, with the affiliate tag only when one has been set. */
export function ideaUrl(idea: GiftIdea): string {
  const url = new URL(SHOP_SEARCH)
  url.searchParams.set('k', idea.search)
  if (AFFILIATE_TAG !== '') url.searchParams.set('tag', AFFILIATE_TAG)
  return url.toString()
}

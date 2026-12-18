import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// The installable-app files are fixed text and pictures in frontend/public. A wrong size or a missing icon only shows
// up when a phone refuses to offer "Add to Home screen", so check them here, where a mistake is cheap to find. This test
// lives with the backend tests because they can read files (the frontend project has no Node types).
const publicFile = (name: string) => new URL(`../../frontend/public/${name}`, import.meta.url)
const manifest = JSON.parse(readFileSync(publicFile('manifest.webmanifest'), 'utf8')) as {
  name: string
  short_name: string
  start_url: string
  scope: string
  display: string
  background_color: string
  theme_color: string
  icons: Array<{ src: string; sizes: string; type: string; purpose?: string }>
}

/** Width and height from a PNG's header, so the test does not trust the file name. */
function pngSize(name: string): { width: number; height: number } {
  const bytes = readFileSync(publicFile(name))
  expect(bytes.subarray(1, 4).toString('ascii')).toBe('PNG')
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
}

describe('installable app manifest', () => {
  it('has what a phone needs to offer installing the app', () => {
    expect(manifest.name).toBe('Holly Hush')
    expect(manifest.short_name.length).toBeLessThanOrEqual(12)
    expect(manifest.start_url).toBe('/')
    expect(manifest.scope).toBe('/')
    expect(manifest.display).toBe('standalone')
    expect(manifest.background_color).toMatch(/^#[0-9a-f]{6}$/i)
    expect(manifest.theme_color).toMatch(/^#[0-9a-f]{6}$/i)
  })

  it('lists a 192 and a 512 icon, plus a maskable one, and each file is really that size', () => {
    const sizes = manifest.icons.map((icon) => icon.sizes)
    expect(sizes).toContain('192x192')
    expect(sizes).toContain('512x512')
    expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true)
    for (const icon of manifest.icons) {
      expect(icon.type).toBe('image/png')
      const [w, h] = icon.sizes.split('x').map(Number)
      expect(pngSize(icon.src.replace(/^\//, ''))).toEqual({ width: w, height: h })
    }
  })

  it('has the iPhone home-screen icon at 180 by 180', () => {
    expect(pngSize('apple-touch-icon.png')).toEqual({ width: 180, height: 180 })
  })

  it('is linked from the page, and the page sets the same theme colour', () => {
    const html = readFileSync(new URL('../../frontend/index.html', import.meta.url), 'utf8')
    expect(html).toContain('rel="manifest" href="/manifest.webmanifest"')
    expect(html).toContain('rel="apple-touch-icon" href="/apple-touch-icon.png"')
    expect(html).toContain(`name="theme-color" content="${manifest.theme_color}"`)
  })
})

/**
 * The pictures, each used where the design puts it. All files are in public/art.
 * - santa: the start page. santaTree: sign in. sleighMoon: Home.
 * - market: Start a group. bells: Group ready. train: Join a group. snowmenGift: My groups.
 * - wreath: Group page while open. tree: Group page after the draw and the host dashboard.
 * - balcony: Reveal screens. globe: the revealed match. ornaments: not used yet.
 */
export const ART = {
  santa: '/art/santa.webp',
  sleighMoon: '/art/home-sleigh.webp',
  santaTree: '/art/scene-santa-tree.webp',
  market: '/art/market.webp',
  bells: '/art/bells.webp',
  train: '/art/join-train.webp',
  ornaments: '/art/ornaments.webp',
  wreath: '/art/wreath.webp',
  tree: '/art/tree.webp',
  balcony: '/art/balcony.webp',
  balconyWrapped: '/art/balcony-wrapped.webp',
  balconyQuiet: '/art/balcony-quiet.webp',
  globe: '/art/globe.webp',
  clockSquare: '/art/clock-square.webp',
  snowmenGift: '/art/snowmen-gift.webp',
  snowmenPair: '/art/snowmen-pair.webp',
  drawScene: '/art/draw-scene.webp',
  playScene: '/art/play-scene.webp',
  hallTree: '/art/hall-tree.webp',
  snowmenLights: '/art/snowmen-lights.webp',
} as const

/** The picture beside the playground: the room, or the draw scene while a draw is being tried. */
export function playgroundArt(scene: 'room' | 'draw'): { src: string; ratio: number; rock?: boolean } {
  return scene === 'draw' ? { src: ART.drawScene, ratio: 0.9 } : { src: ART.playScene, ratio: 0.676, rock: true }
}

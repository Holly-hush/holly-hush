import type { Theme } from '../theme.ts'

/**
 * The pictures, each used where the design puts it. All files are in public/art.
 * - santa: the start page. santaTree: sign in. sleighMoon: Home.
 * - market: Start a group. bells: Group ready. train: Join a group. snowmenGift: My groups.
 * - hallTree: the group page, for the host and for members.
 * - balcony: Reveal screens. globe: the revealed match. ornaments: not used yet.
 */
export const ART = {
  santa: '/art/santa.webp',
  startScene: '/art/start-scene.webp',
  startLogo: '/art/logo-start.png',
  signinScene: '/art/signin-scene-2.webp',
  postOffice: '/art/signin-scene-2.webp',
  sleighMoon: '/art/home-sleigh.webp',
  homeOrnaments: '/art/home-ornaments.webp',
  homeGift: '/art/home-gift.webp',
  homeLetter: '/art/home-letter.webp',
  santaTree: '/art/scene-santa-tree.webp',
  market: '/art/market.webp',
  bells: '/art/bells.webp',
  train: '/art/join-train.webp',
  ornaments: '/art/ornaments.webp',
  balcony: '/art/balcony.webp',
  balconyWrapped: '/art/balcony-wrapped.webp',
  balconyQuiet: '/art/balcony-quiet.webp',
  globe: '/art/globe.webp',
  clockSquare: '/art/clock-square.webp',
  snowmenGift: '/art/snowmen-gift.webp',
  snowmenPair: '/art/snowmen-pair.webp',
  drawScene: '/art/draw-scene.webp',
  playScene: '/art/play-scene.webp',
  playWorkshop: '/art/play-scene.webp',
  playRouletteScene: '/art/play-scene.webp',
  playDrum: '/art/play-drum.webp',
  playWish: '/art/play-wish.webp',
  playRoulette: '/art/play-roulette.webp',
  playNote: '/art/play-note.webp',
  hallTree: '/art/dash-tree.webp',
  snowmenLights: '/art/snowmen-lights.webp',
} as const

type ArtName = keyof typeof ART

const LIGHT_ART: Partial<Record<ArtName, string>> = {
  startScene: '/art/light/welcome-santa.webp',
  startLogo: '/art/light/welcome-logo.webp',
  signinScene: '/art/light/signin-mailbox.jpg',
  postOffice: '/art/light/post-office.jpg',
  sleighMoon: '/art/light/home-village.webp',
  homeOrnaments: '/art/light/home-ornaments.webp',
  homeGift: '/art/light/home-gift.png',
  homeLetter: '/art/light/home-letter.png',
  snowmenPair: '/art/light/my-groups-snowmen.webp',
  snowmenLights: '/art/light/exclusions-snowmen.jpg',
  market: '/art/light/market.jpg',
  bells: '/art/light/group-ready.jpg',
  train: '/art/light/train.jpg',
  hallTree: '/art/light/group-square.webp',
  balconyWrapped: '/art/light/balcony.jpg',
  balconyQuiet: '/art/light/integrity-book.jpg',
  globe: '/art/light/snow-globe.jpg',
  clockSquare: '/art/light/clock-tower.jpg',
  drawScene: '/art/light/draw-workshop.jpg',
  playScene: '/art/light/workshop-room.jpg',
  playWorkshop: '/art/light/workshop.jpg',
  playRouletteScene: '/art/light/roulette-workshop.jpg',
  playDrum: '/art/light/play-drum.webp',
  playWish: '/art/light/play-wish.webp',
  playRoulette: '/art/light/play-roulette.webp',
  playNote: '/art/light/play-note.webp',
}

/** Dark uses the clean cut-out drum on the Try a draw card. The three small cards keep the older pictures, which have their titles painted in. */
const DARK_ART: Partial<Record<ArtName, string>> = {
  playDrum: '/art/dark/play-drum.webp',
}

export function artPath(name: ArtName, theme: Theme): string {
  return (theme === 'light' ? LIGHT_ART[name] : DARK_ART[name]) ?? ART[name]
}

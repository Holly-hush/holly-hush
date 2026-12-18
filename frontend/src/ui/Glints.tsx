import type { CSSProperties } from 'react'

type Kind = 'bulb' | 'win' | 'lantern' | 'body' | 'spark'
/** One light or glint: where it sits in the picture (pixels of the picture), and optionally its width as a share of the picture. */
type Item = { k: Kind; x: number; y: number; s?: number }
type Scene = { w: number; h: number; items: Item[]; snow?: { x: number; y: number; w: number; h: number; round?: boolean } | 'all'; snowCount?: number; river?: { x: number; y: number; w: number; h: number } }

const bulbs = (pts: [number, number][], s?: number): Item[] => pts.map(([x, y]) => ({ k: 'bulb', x, y, s }))
const wins = (pts: [number, number][], s?: number): Item[] => pts.map(([x, y]) => ({ k: 'win', x, y, s }))
const sparks = (pts: [number, number][], s?: number): Item[] => pts.map(([x, y]) => ({ k: 'spark', x, y, s }))

/** The pictures that come alive, by file. Positions were read off each picture. */
export const SCENES: Record<string, Scene> = {
  '/art/light/welcome-santa.png': {
    w: 1672,
    h: 941,
    snow: 'all',
    snowCount: 36,
    items: [
      ...bulbs([[1555, 74], [1633, 117], [1662, 150], [1630, 179], [1646, 277], [1620, 315]], 7),
      ...wins([[924, 406], [902, 452]], 7),
      ...sparks([[1536, 820], [1270, 815], [1463, 543], [1191, 637], [1150, 256], [1380, 80], [1565, 700], [1330, 600]], 2.2),
    ],
  },
  '/art/light/home-village.png': {
    w: 510, h: 863, snow: 'all', snowCount: 8,
    items: [],
  },
  '/art/light/my-groups-snowmen.png': {
    w: 1672, h: 869,
    items: bulbs([[1247, 118], [1322, 135], [1408, 121], [1446, 176], [1527, 150], [1603, 121]], 2.4),
  },
  '/art/light/exclusions-snowmen.jpg': {
    w: 536, h: 865, snow: 'all',
    items: bulbs([[71, 49], [163, 79], [267, 95], [375, 130], [477, 149]], 8),
  },
  '/art/light/market.jpg': {
    w: 565, h: 864, snow: 'all',
    items: bulbs([[230, 246], [310, 211], [410, 175], [515, 130]], 10),
  },
  '/art/light/group-square.png': {
    w: 1602, h: 912,
    items: [
      ...bulbs([[1402, 126], [1386, 240], [1429, 324], [1368, 423], [1453, 482]], 2.8),
      ...wins([[1541, 417], [1536, 167]], 2.4),
    ],
  },
  '/art/light/snow-globe.jpg': {
    w: 558, h: 865,
    snow: { x: 33, y: 129, w: 487, h: 470, round: true },
    items: wins([[261, 421], [291, 450]], 10),
  },
  '/art/light/group-ready.jpg': { w: 134, h: 332, snow: 'all', items: [] },
  '/art/light/train.jpg': { w: 690, h: 864, snow: 'all', items: [] },
  '/art/light/balcony.jpg': { w: 535, h: 867, snow: 'all', items: [] },
  '/art/light/integrity-book.jpg': {
    w: 242, h: 361,
    items: [{ k: 'lantern', x: 201, y: 97, s: 40 }],
  },
  '/art/light/clock-tower.jpg': { w: 123, h: 358, snow: 'all', items: [] },
  '/art/light/workshop.jpg': {
    w: 1672, h: 941, snow: 'all', snowCount: 8,
    items: [{ k: 'lantern', x: 1356, y: 439, s: 7 }],
  },
  '/art/light/workshop-room.jpg': { w: 527, h: 865, items: sparks([[255, 91], [418, 87], [436, 205]]) },
  '/art/light/roulette-workshop.jpg': { w: 533, h: 865, items: sparks([[255, 91], [417, 109], [441, 204]]) },
  '/art/light/draw-workshop.jpg': {
    w: 264, h: 810,
    items: [{ k: 'lantern', x: 130, y: 436, s: 34 }],
  },
  '/art/snowmen-lights.webp': {
    w: 1154,
    h: 1736,
    snow: 'all',
    items: [
      { k: 'body', x: 383, y: 1164, s: 40 },
      { k: 'body', x: 906, y: 1164, s: 40 },
      { k: 'lantern', x: 113, y: 1282, s: 22 },
      ...bulbs([[172, 361], [344, 316], [456, 381], [616, 266], [801, 320], [959, 389], [1091, 351], [150, 140]], 7),
      ...sparks([[300, 700], [560, 640], [700, 540], [850, 700], [260, 900], [700, 940], [520, 1100], [1000, 1000], [180, 1450], [450, 1500], [760, 1520], [980, 1450], [640, 1330], [330, 1340], [1050, 1300], [500, 200]], 3),
    ],
  },
  '/art/dash-tree.webp': {
    w: 736,
    h: 952,
    snow: 'all',
    items: [
      { k: 'spark', x: 367, y: 80, s: 12 },
      { k: 'lantern', x: 90, y: 365, s: 20 },
      { k: 'lantern', x: 186, y: 525, s: 12 },
      { k: 'lantern', x: 563, y: 555, s: 10 },
      { k: 'lantern', x: 707, y: 530, s: 14 },
      ...bulbs([[300, 215], [435, 275], [335, 355], [455, 470], [255, 565], [520, 570], [300, 635], [410, 625], [215, 655], [370, 150], [395, 420], [340, 520]], 5),
      ...wins([[620, 415], [556, 420], [676, 415], [622, 600], [125, 250], [155, 255], [125, 330], [155, 335]], 4),
      ...sparks([[367, 80], [330, 210], [420, 330], [300, 450], [470, 540], [250, 600], [520, 620], [180, 540], [600, 560], [640, 250]], 3),
    ],
  },
  '/art/snowmen-pair.webp': {
    w: 614,
    h: 868,
    snow: 'all',
    items: [
      { k: 'body', x: 190, y: 610 },
      { k: 'body', x: 450, y: 590 },
      { k: 'lantern', x: 46, y: 668 },
      ...bulbs([[183, 90], [239, 127], [323, 139], [413, 100], [497, 143], [561, 173]]),
      ...wins([[240, 267], [262, 268], [312, 263], [337, 263], [403, 232], [313, 238]]),
      ...sparks([[120, 690], [210, 720], [300, 700], [380, 735], [470, 700], [540, 760], [160, 800], [260, 790], [350, 810], [440, 780], [200, 560], [270, 600], [400, 590], [470, 640], [150, 640], [330, 660]]),
    ],
  },
  '/art/market.webp': {
    w: 1100,
    h: 1736,
    snow: 'all',
    items: [
      { k: 'body', x: 365, y: 720, s: 50 },
      { k: 'body', x: 265, y: 195, s: 46 },
      { k: 'lantern', x: 630, y: 1130, s: 24 },
      { k: 'lantern', x: 812, y: 1150, s: 26 },
      { k: 'lantern', x: 212, y: 830, s: 16 },
      { k: 'body', x: 920, y: 860, s: 46 },
      ...wins([[150, 560], [240, 660], [75, 765], [180, 680], [95, 765], [60, 1020], [250, 1000], [530, 815]], 5),
      ...bulbs([[330, 600], [405, 560], [300, 800], [425, 850], [370, 960], [345, 690], [450, 700]], 7),
      ...sparks([[905, 760], [960, 870], [1030, 790], [840, 770], [1010, 860], [900, 960], [420, 270], [160, 100], [60, 390], [330, 480], [470, 1260], [150, 1420], [250, 1560]], 4),
    ],
  },
  '/art/start-scene.webp': {
    w: 1672,
    h: 940,
    river: { x: 640, y: 645, w: 165, h: 135 },
    items: [
      { k: 'body', x: 784, y: 91, s: 13 },
      ...bulbs([[599, 136], [611, 139], [637, 130], [640, 141], [647, 120], [656, 138], [664, 126], [676, 138], [679, 122], [690, 135]], 1.8),
      ...wins([[820, 540], [800, 562], [842, 590], [780, 590], [832, 468], [860, 555]], 2.2),
      ...sparks([[606, 132], [644, 124], [670, 132], [686, 128], [1545, 175], [1600, 330], [1500, 262], [1000, 345], [1190, 300], [1380, 120], [1620, 120], [560, 300], [760, 700], [900, 760]], 1.1),
    ],
  },
  '/art/globe.webp': {
    w: 1400,
    h: 1736,
    snow: { x: 110, y: 120, w: 1030, h: 960, round: true },
    items: [
      { k: 'lantern', x: 65, y: 1040, s: 22 },
      { k: 'body', x: 760, y: 770, s: 36 },
      ...wins([[420, 720], [590, 680], [485, 685], [620, 685], [450, 745]], 4),
      ...bulbs([[890, 540], [1010, 680], [255, 700], [400, 560]], 7),
      ...sparks([[745, 382], [655, 438], [765, 477], [520, 500], [350, 610], [810, 430], [600, 225], [790, 260], [900, 300], [500, 330], [450, 450], [700, 330], [870, 480], [300, 470], [560, 560], [930, 420], [640, 270], [980, 620], [200, 800]], 3),
    ],
  },
}

const pct = (x: number, y: number, sc: Scene): CSSProperties => ({ left: `${(x / sc.w) * 100}%`, top: `${(y / sc.h) * 100}%` })

function Flakes({ count }: { count: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <b
          key={i}
          className="flake"
          style={{
            left: `${(((i + 1) * 0.618034) % 1) * 100}%`,
            animationDuration: `${12 + (((i + 1) * 0.56984) % 1) * 12}s`,
            animationDelay: `${-(((i + 1) * 0.324717) % 1) * 24}s`,
            ['--drift' as string]: `${((((i + 1) * 0.465571) % 1) - 0.5) * 60}px`,
          }}
        />
      ))}
    </>
  )
}

/** Lights and glints laid over a picture. Decorative only, and still for anyone who prefers less motion. */
export function SceneGlints({ src }: { src: string }) {
  const sc = SCENES[src]
  if (!sc) return null
  return (
    <div className="glints" aria-hidden="true">
      {sc.items.map((it, i) => (
        <span
          key={i}
          className={it.k === 'spark' ? 'spark' : `glow ${it.k}`}
          style={{
            ...pct(it.x, it.y, sc),
            ...(it.s ? { width: `${it.s}%` } : null),
            animationDelay: `${-((i * 7) % 11) * (it.k === 'spark' ? 0.45 : 0.55)}s`,
            animationDuration: it.k === 'spark' ? `${2.6 + (i % 4) * 0.6}s` : it.k === 'bulb' || it.k === 'win' ? `${3.2 + (i % 3) * 0.7}s` : undefined,
          }}
        />
      ))}
      {sc.river && (
        <div className="river" style={{ left: `${(sc.river.x / sc.w) * 100}%`, top: `${(sc.river.y / sc.h) * 100}%`, width: `${(sc.river.w / sc.w) * 100}%`, height: `${(sc.river.h / sc.h) * 100}%` }}>
          {[8, 22, 36, 50, 63, 76, 88].map((top, i) => (
            <i key={top} style={{ top: `${top}%`, left: `${(i * 37) % 50}%`, width: `${28 + ((i * 13) % 5) * 8}%`, animationDelay: `${-i * 1.1}s`, animationDuration: `${5 + (i % 3) * 1.3}s` }} />
          ))}
        </div>
      )}
      {sc.snow === 'all' && <Flakes count={sc.snowCount ?? 22} />}
      {sc.snow && sc.snow !== 'all' && (
        <div className="globe-snow" style={{ left: `${(sc.snow.x / sc.w) * 100}%`, top: `${(sc.snow.y / sc.h) * 100}%`, width: `${(sc.snow.w / sc.w) * 100}%`, height: `${(sc.snow.h / sc.h) * 100}%` }}>
          <Flakes count={30} />
        </div>
      )}
    </div>
  )
}

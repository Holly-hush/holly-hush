import type { CSSProperties } from 'react'

/** The snowmen picture, 614 wide by 868 high. Positions below are in pixels of that picture and become shares of it. */
export const SNOWMEN = { src: '/art/snowmen-pair.webp', w: 614, h: 868 }

const pct = (x: number, y: number): CSSProperties => ({ left: `${(x / SNOWMEN.w) * 100}%`, top: `${(y / SNOWMEN.h) * 100}%` })

const BULBS: [number, number][] = [[183, 90], [239, 127], [323, 139], [413, 100], [497, 143], [561, 173]]
const WINDOWS: [number, number][] = [[240, 267], [262, 268], [312, 263], [337, 263], [403, 232], [313, 238]]
/** Twinkles on the snow and the snowmen's glowing bodies. */
const SPARKS: [number, number][] = [
  [120, 690], [210, 720], [300, 700], [380, 735], [470, 700], [540, 760], [160, 800], [260, 790], [350, 810], [440, 780],
  [200, 560], [270, 600], [400, 590], [470, 640], [150, 640], [330, 660],
]

/** Lights and glints laid over the snowmen picture. Decorative only, and still for anyone who prefers less motion. */
export function SnowmenGlints() {
  return (
    <div className="glints" aria-hidden="true">
      <span className="glow body" style={{ ...pct(190, 610), animationDelay: '0s' }} />
      <span className="glow body" style={{ ...pct(450, 590), animationDelay: '-2.2s' }} />
      <span className="glow lantern" style={pct(46, 668)} />
      {BULBS.map(([x, y], i) => (
        <span key={`b${i}`} className="glow bulb" style={{ ...pct(x, y), animationDelay: `${-i * 0.9}s`, animationDuration: `${3.2 + (i % 3) * 0.7}s` }} />
      ))}
      {WINDOWS.map(([x, y], i) => (
        <span key={`w${i}`} className="glow win" style={{ ...pct(x, y), animationDelay: `${-i * 1.3}s` }} />
      ))}
      {SPARKS.map(([x, y], i) => (
        <i key={`s${i}`} className="spark" style={{ ...pct(x, y), animationDelay: `${-((i * 7) % 11) * 0.45}s`, animationDuration: `${2.6 + (i % 4) * 0.6}s` }} />
      ))}
      {Array.from({ length: 22 }, (_, i) => (
        <b
          key={`f${i}`}
          className="flake"
          style={{
            left: `${((i + 1) * 0.618034 % 1) * 100}%`,
            animationDuration: `${12 + (((i + 1) * 0.569840) % 1) * 12}s`,
            animationDelay: `${-(((i + 1) * 0.324717) % 1) * 24}s`,
            ['--drift' as string]: `${((((i + 1) * 0.465571) % 1) - 0.5) * 60}px`,
          }}
        />
      ))}
    </div>
  )
}

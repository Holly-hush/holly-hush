/**
 * The shared Christmas kit for the draw-side screens (reveal, exclusion editor, host dashboard), so that all of them
 * look like one app: a string of twinkling bulbs along the top of each card, a Santa hat, a dusk village banner, a
 * knit-sweater hem with trees and bows, and a lit tree with presents. Everything is inline SVG with fixed positions
 * (no images, no randomness). Colours and motion live in draw-kit.css. All of it is decoration (aria-hidden).
 */

const BULB_COLOURS = ['#ff4d6d', '#ffd95e', '#59d98e', '#6aa8ff']
const SWAGS = 12

/** A wire hung in swags with coloured bulbs that twinkle in turn. Sits along the top edge of a card. */
export function LightString() {
  return (
    <svg className="dw-lights" viewBox="0 0 360 30" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">
      <path className="dw-wire" d={`M0 3${' q15 14 30 0'.repeat(SWAGS)}`} fill="none" />
      {Array.from({ length: SWAGS }, (_, i) => {
        const x = 15 + 30 * i
        const colour = BULB_COLOURS[i % BULB_COLOURS.length]
        return (
          <g key={i} className="dw-lamp" style={{ animationDelay: `${(i % 4) * -0.55}s` }} transform={`translate(${x} 13) scale(1.35) translate(${-x} -13)`}>
            <circle cx={x} cy={18} r={9} fill={colour} opacity="0.45" />
            <rect x={x - 1.9} y={9.6} width="3.8" height="3.6" rx="0.8" fill="#3b3550" />
            <path d={`M${x - 3.3} 13 h6.6 q1.2 5.2 -3.3 8 q-4.5 -2.8 -3.3 -8 z`} fill={colour} />
            <circle cx={x - 1} cy={15.6} r="1" fill="#fff" opacity="0.7" />
          </g>
        )
      })}
    </svg>
  )
}

/** A red Santa hat with a fur band and pompom. */
export function SantaHat({ className }: { className?: string }) {
  return (
    <svg className={className ?? 'dw-hat'} viewBox="0 0 64 58" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="dw-hat-red" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f0527f" />
          <stop offset="1" stopColor="#b51f4f" />
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="55" rx="24" ry="2.4" fill="#000" opacity="0.25" />
      <path d="M9 42 C9 22 22 8 40 7 C50 6.5 56 12 56 20 C56 25 54 30 54 42 Z" fill="url(#dw-hat-red)" />
      <path d="M16 40 C17 26 26 15 38 12" stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.28" />
      <circle cx="53" cy="12" r="6.2" fill="#fbf7ff" />
      <circle cx="51.2" cy="10.2" r="2" fill="#fff" />
      <rect x="4" y="38" width="56" height="14" rx="7" fill="#fbf7ff" />
      <path d="M9 44 q4 3 8 0 t8 0 t8 0 t8 0 t8 0" stroke="#d9d2ec" strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </svg>
  )
}

/** One fir tree. `lights` adds blinking bulbs, `star` a golden star. Drawn with its trunk at (x, y). */
export function Tree({ x, y, scale, lights, star }: { x: number; y: number; scale: number; lights?: boolean; star?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <rect x="-3" y="0" width="6" height="8" fill="#5b3a2a" />
      <path d="M-22 2 L0 -22 L22 2 Z" fill="#1d6b4c" />
      <path d="M-18 -12 L0 -34 L18 -12 Z" fill="#23805a" />
      <path d="M-13 -25 L0 -44 L13 -25 Z" fill="#2a9467" />
      <path d="M-22 2 L0 -22 L-4 -6 Z" fill="#ffffff" opacity="0.18" />
      {lights &&
        [
          [-14, -2], [-4, -6], [8, -3], [16, -1], [-10, -16], [2, -18], [11, -15], [-5, -30], [6, -29],
        ].map(([bx, by], i) => (
          <circle key={i} className="dw-bulb" cx={bx} cy={by} r="1.8" fill={BULB_COLOURS[i % BULB_COLOURS.length]} />
        ))}
      {star && (
        <path
          className="dw-star"
          d="M0 -53 L2.4 -47.6 L8 -47 L3.8 -43.4 L5 -38 L0 -40.8 L-5 -38 L-3.8 -43.4 L-8 -47 L-2.4 -47.6 Z"
          fill="#ffd95e"
        />
      )}
    </g>
  )
}

/** The tall lit tree with presents under it, as the centrepiece of a scene. */
export function GiftTree({ x, y, scale }: { x: number; y: number; scale: number }) {
  const presents: [number, number, number, number, string, string][] = [
    [-30, 6, 18, 13, '#d52a60', '#ffd95e'],
    [-9, 9, 16, 10, '#2a9467', '#ffe9a8'],
    [10, 5, 20, 14, '#6aa8ff', '#fff3c2'],
    [26, 10, 13, 9, '#ffd95e', '#d52a60'],
  ]
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse cx="0" cy="18" rx="40" ry="5" fill="#000" opacity="0.18" />
      <rect x="-4" y="0" width="8" height="12" fill="#5b3a2a" />
      <path d="M-34 4 L0 -34 L34 4 Z" fill="#1d6b4c" />
      <path d="M-28 -18 L0 -54 L28 -18 Z" fill="#23805a" />
      <path d="M-21 -40 L0 -72 L21 -40 Z" fill="#2a9467" />
      <path d="M-34 4 L0 -34 L-6 -8 Z" fill="#fff" opacity="0.16" />
      <path d="M-30 -2 Q0 -14 30 -2 M-23 -24 Q0 -35 23 -24 M-16 -46 Q0 -54 16 -46" stroke="#ffd95e" strokeWidth="1.6" fill="none" opacity="0.9" />
      {[
        [-22, -6], [-8, -11], [10, -9], [23, -4], [-15, -28], [1, -31], [15, -27], [-7, -50], [8, -48], [-1, -60],
      ].map(([bx, by], i) => (
        <circle key={i} className="dw-bulb" cx={bx} cy={by} r="2.3" fill={BULB_COLOURS[i % BULB_COLOURS.length]} />
      ))}
      {[[-12, -1], [14, 2], [-4, -22], [8, -38]].map(([bx, by], i) => (
        <circle key={i} cx={bx} cy={by} r="2.6" fill="#d52a60" stroke="#ffd95e" strokeWidth="0.6" />
      ))}
      <path className="dw-star" d="M0 -88 L3.4 -80 L12 -79 L5.6 -73.4 L7.4 -65 L0 -69.4 L-7.4 -65 L-5.6 -73.4 L-12 -79 L-3.4 -80 Z" fill="#ffd95e" />
      {presents.map(([px, py, w, h, box, ribbon], i) => (
        <g key={i}>
          <rect x={px} y={py} width={w} height={h} rx="1.6" fill={box} />
          <rect x={px + w / 2 - 1.3} y={py} width="2.6" height={h} fill={ribbon} />
          <rect x={px} y={py + h / 2 - 1.3} width={w} height="2.6" fill={ribbon} opacity="0.85" />
          <path d={`M${px + w / 2} ${py} q-5 -6 -6 -1 q2 3 6 1 q4 2 6 -1 q-1 -5 -6 1`} fill={ribbon} />
        </g>
      ))}
    </g>
  )
}

/** Houses either side of the church tower, which stands at x = 0. `x` is each house's left edge. */
const HOUSES: { x: number; w: number; h: number; wall: string; windows: number }[] = [
  { x: -44, w: 34, h: 26, wall: '#6b3a3a', windows: 2 },
  { x: -80, w: 28, h: 34, wall: '#5a3a52', windows: 2 },
  { x: -122, w: 36, h: 24, wall: '#7a4a35', windows: 2 },
  { x: 14, w: 30, h: 30, wall: '#4f3a5f', windows: 1 },
  { x: 48, w: 34, h: 22, wall: '#6b3a3a', windows: 2 },
]

/** A row of snow-roofed houses with lit windows around a church tower, with the ground line at (x, y). */
export function Village({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <rect x="-8" y="-62" width="16" height="62" fill="#4a3a63" />
      <path d="M-11 -62 L0 -86 L11 -62 Z" fill="#f4f6ff" />
      <path d="M0 -92 V-86 M-2.5 -89.5 H2.5" stroke="#ffd95e" strokeWidth="1.2" />
      <circle cx="0" cy="-50" r="4.2" fill="#ffe9a8" className="dw-window" />
      <rect x="-2" y="-34" width="4" height="9" rx="2" fill="#ffd95e" className="dw-window" />
      {HOUSES.map((h, i) => (
        <g key={i} transform={`translate(${h.x} 0)`}>
          <rect x="0" y={-h.h} width={h.w} height={h.h} fill={h.wall} />
          <path d={`M-4 ${-h.h + 1} L${h.w / 2} ${-h.h - 17} L${h.w + 4} ${-h.h + 1} Z`} fill="#f4f6ff" />
          <rect x={h.w - 9} y={-h.h - 14} width="5" height="9" fill="#6c3d2c" />
          {Array.from({ length: h.windows }, (_, w) => (
            <rect
              key={w}
              className="dw-window"
              x={h.windows === 1 ? h.w / 2 - 4 : 5 + w * (h.w - 18)}
              y={-h.h + 7}
              width="8"
              height="8"
              rx="1"
              fill="#ffd95e"
              style={{ animationDelay: `${(i + w) * -0.9}s` }}
            />
          ))}
          <rect x={h.w / 2 - 3.5} y="-9" width="7" height="9" rx="1" fill="#2e2036" />
        </g>
      ))}
    </g>
  )
}

/** A short dusk banner (sky, mountains, village, lit trees) for the top of the editor and dashboard screens. */
export function Banner() {
  return (
    <svg className="dw-banner" viewBox="0 0 360 96" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="dw-dusk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1a1040" />
          <stop offset="0.5" stopColor="#4a2370" />
          <stop offset="0.85" stopColor="#b04275" />
          <stop offset="1" stopColor="#e8786e" />
        </linearGradient>
      </defs>
      <rect width="360" height="96" fill="url(#dw-dusk)" />
      {[[24, 12], [70, 26], [118, 10], [172, 22], [226, 8], [276, 24], [330, 14]].map(([sx, sy], i) => (
        <circle key={i} className="dw-twinkle" cx={sx} cy={sy} r={i % 2 ? 0.9 : 1.3} fill="#fffbe8" style={{ animationDelay: `${i * -0.5}s` }} />
      ))}
      <path d="M0 70 L50 40 L90 62 L140 34 L200 64 L250 38 L310 60 L360 44 V96 H0 Z" fill="#33215f" opacity="0.8" />
      <path d="M0 80 L60 58 L120 76 L190 54 L260 74 L330 56 L360 66 V96 H0 Z" fill="#241a4d" />
      <Village x={88} y={86} scale={0.78} />
      <Tree x={250} y={88} scale={0.62} lights />
      <Tree x={278} y={90} scale={0.8} lights star />
      <Tree x={312} y={88} scale={0.58} />
      <Tree x={26} y={90} scale={0.6} />
      <path d="M0 88 Q90 80 180 87 T360 84 V96 H0 Z" fill="#e8ecff" />
      <path d="M0 93 Q120 88 240 92 T360 90 V96 H0 Z" fill="#c4cdf2" />
    </svg>
  )
}

/** The hem of a knitted sweater: rows of green trees and red bows on cream wool, along the bottom of a card. */
export function KnitHem() {
  return (
    <svg className="dw-knit" height="38" aria-hidden="true" focusable="false">
      <defs>
        <pattern id="dw-knit-tile" width="64" height="38" patternUnits="userSpaceOnUse">
          <rect width="64" height="38" fill="#efe4cf" />
          <path d="M0 3 H64 M0 35 H64" stroke="#d3bf98" strokeWidth="1.6" strokeDasharray="3 2" />
          <g>
            <path d="M16 31 V27" stroke="#6b4a2a" strokeWidth="2.4" />
            <path d="M8 27 L16 15 L24 27 Z" fill="#2f7d57" />
            <path d="M10 20 L16 9 L22 20 Z" fill="#3a9467" />
            <path d="M16 3.5 l1.4 3 3.2 .3 -2.4 2.1 .8 3.1 -3 -1.7 -3 1.7 .8 -3.1 -2.4 -2.1 3.2 -.3 z" fill="#e5b73a" transform="translate(0 1)" />
          </g>
          <g>
            <path d="M46 20 C38 10 36 22 44 22 Z M46 20 C54 10 56 22 48 22 Z" fill="#b8243f" />
            <rect x="43.6" y="17.8" width="4.8" height="5" rx="1.6" fill="#8f1730" />
            <path d="M44 23 L40 32 M48 23 L52 32" stroke="#b8243f" strokeWidth="2.6" strokeLinecap="round" />
          </g>
          <g>
            <path d="M29 24 q3 -6 6 0 M29 24 q3 6 6 0" fill="none" stroke="#2f7d57" strokeWidth="1.6" />
            <circle cx="31" cy="24" r="1.3" fill="#b8243f" />
            <circle cx="33.4" cy="24.6" r="1.3" fill="#b8243f" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="38" fill="url(#dw-knit-tile)" />
    </svg>
  )
}

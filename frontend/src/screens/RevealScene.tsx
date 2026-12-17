/**
 * A small Christmas night drawn in inline SVG for the reveal screen: Santa's sleigh and reindeer crossing the
 * moon, a vintage car driving home with a tree on its roof, a cabin with a smoking chimney, lit trees and snow.
 * Decoration only (aria-hidden). Every position is fixed, so there is no randomness; all motion is CSS and stops
 * for anyone who asks their device for reduced motion (see reveal.css).
 */

const STARS: [number, number][] = [
  [22, 18], [64, 40], [98, 14], [140, 30], [178, 12], [214, 36], [248, 18], [332, 22], [344, 70], [118, 66], [30, 76], [196, 70],
]
const FLAKES: [number, number][] = [
  [14, 2], [48, 0], [82, 4], [116, 1], [150, 3], [184, 0], [218, 2], [252, 4], [286, 1], [320, 3], [348, 0], [66, 2], [200, 1], [300, 0],
]
const BULB_COLOURS = ['#ffd95e', '#ff6f97', '#8be3b6', '#8fb8ff']

function Tree({ x, y, scale, lights, star }: { x: number; y: number; scale: number; lights?: boolean; star?: boolean }) {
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
          <circle key={i} className="rv-bulb" cx={bx} cy={by} r="1.8" fill={BULB_COLOURS[i % BULB_COLOURS.length]} />
        ))}
      {star && <path className="rv-star" d="M0 -53 L2.4 -47.6 L8 -47 L3.8 -43.4 L5 -38 L0 -40.8 L-5 -38 L-3.8 -43.4 L-8 -47 L-2.4 -47.6 Z" fill="#ffd95e" />}
    </g>
  )
}

function Reindeer({ x }: { x: number }) {
  return (
    <g className="rv-deer" transform={`translate(${x} 0)`}>
      <ellipse cx="0" cy="0" rx="9" ry="4.2" fill="#b98a5e" />
      <path d="M6 -2 L10 -9" stroke="#b98a5e" strokeWidth="3.4" strokeLinecap="round" />
      <ellipse cx="12.5" cy="-10" rx="3.6" ry="2.4" fill="#c99a6c" />
      <path d="M10.5 -12 l-2 -5 m1 2.4 l-3 -1 M12 -12.4 l1.4 -5 m-0.6 2.2 l2.6 -1.6" stroke="#f1e2c4" strokeWidth="1.1" strokeLinecap="round" fill="none" />
      <path className="rv-legs" d="M-6 3 l-3 6 M-3 3 l-1 6.4 M4 3 l2 6.2 M7 2 l4 5.4" stroke="#8a6440" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="-9" cy="-2" r="1.6" fill="#f1e2c4" />
      <circle cx="9" cy="-1" r="1.3" fill="#ffd95e" />
    </g>
  )
}

export function RevealScene({ quiet }: { quiet?: boolean }) {
  return (
    <svg className={`rv-scene${quiet ? ' is-quiet' : ''}`} viewBox="0 0 360 200" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="rv-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#060a22" />
          <stop offset="0.6" stopColor="#14205a" />
          <stop offset="1" stopColor="#2a3a86" />
        </linearGradient>
        <radialGradient id="rv-moon-glow">
          <stop offset="0" stopColor="#fff6d8" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff6d8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="rv-beam" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffe9a8" stopOpacity="0.7" />
          <stop offset="1" stopColor="#ffe9a8" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="rv-snow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f4f6ff" />
          <stop offset="1" stopColor="#c9d3f5" />
        </linearGradient>
      </defs>

      <rect width="360" height="200" fill="url(#rv-sky)" />
      {STARS.map(([sx, sy], i) => (
        <circle key={i} className="rv-twinkle" cx={sx} cy={sy} r={i % 3 === 0 ? 1.4 : 0.9} fill="#fffbe8" />
      ))}

      <circle cx="292" cy="50" r="48" fill="url(#rv-moon-glow)" />
      <circle cx="292" cy="50" r="22" fill="#fff4d2" />
      <circle cx="285" cy="44" r="4" fill="#efe2b8" />
      <circle cx="299" cy="58" r="3" fill="#efe2b8" />

      {/* Santa's sleigh and two reindeer, flying across the moon */}
      <g className="rv-flight">
        <g transform="translate(0 56)">
        <g className="rv-bob">
          <circle className="rv-trail" cx="-30" cy="4" r="1.4" fill="#ffd95e" />
          <circle className="rv-trail" cx="-40" cy="7" r="1" fill="#ffd95e" />
          <circle className="rv-trail" cx="-50" cy="5" r="0.8" fill="#ffd95e" />
          <path d="M16 1 L46 -1 M16 3 L70 0" stroke="#ffd95e" strokeWidth="0.7" opacity="0.8" />
          <Reindeer x={52} />
          <Reindeer x={76} />
          <circle cx="-12" cy="-6" r="6" fill="#6b4fa8" />
          <circle cx="-3" cy="-7" r="6" fill="#d52a60" />
          <circle cx="-1" cy="-15" r="3.6" fill="#f2c9a5" />
          <circle cx="0" cy="-12.6" r="3" fill="#ffffff" />
          <path d="M-4.6 -16.5 L0 -24 L3.8 -16.8 Z" fill="#d52a60" />
          <circle cx="0.4" cy="-24.2" r="1.3" fill="#ffffff" />
          <path d="M-20 -2 H14 Q18 -2 18 -9 V-11 H13 V-6 H-20 Z" fill="#b51f4f" />
          <path d="M-22 6 H14 Q21 6 21 0" stroke="#ffd95e" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          <path d="M-14 -2 V6 M8 -2 V6" stroke="#ffd95e" strokeWidth="1.2" />
        </g>
        </g>
      </g>

      <path d="M0 140 Q80 112 170 136 T360 128 V200 H0 Z" fill="#9fb0ea" opacity="0.55" />
      <Tree x={232} y={134} scale={0.62} />
      <Tree x={258} y={130} scale={0.8} lights />
      <Tree x={340} y={132} scale={0.7} />

      {/* Cabin with a lit window and chimney smoke */}
      <g transform="translate(38 128)">
        <circle className="rv-smoke" cx="22" cy="-22" r="3" fill="#dfe4ff" />
        <circle className="rv-smoke" cx="22" cy="-22" r="3" fill="#dfe4ff" />
        <circle className="rv-smoke" cx="22" cy="-22" r="3" fill="#dfe4ff" />
        <rect x="18" y="-22" width="7" height="12" fill="#6c3d2c" />
        <rect x="0" y="-6" width="40" height="22" fill="#7a4a35" />
        <path d="M-5 -4 L20 -22 L45 -4 Z" fill="#f4f6ff" />
        <rect className="rv-window" x="7" y="0" width="9" height="8" rx="1" fill="#ffd95e" />
        <rect x="24" y="2" width="9" height="14" rx="1" fill="#4a2a1e" />
        <circle cx="31" cy="9" r="0.9" fill="#ffd95e" />
      </g>

      <path d="M0 160 Q110 142 220 158 T360 152 V200 H0 Z" fill="url(#rv-snow)" />
      <Tree x={122} y={160} scale={1.05} lights star />
      <Tree x={92} y={164} scale={0.66} />
      <Tree x={304} y={160} scale={0.9} lights />

      {/* The road home, and a vintage car with a tree tied on its roof */}
      <rect x="0" y="178" width="360" height="12" fill="#3a4580" opacity="0.85" />
      <path d="M0 184 H360" stroke="#ffd95e" strokeWidth="1" strokeDasharray="8 10" opacity="0.6" />
      <g className="rv-drive">
        <g transform="translate(0 168)">
          <path d="M34 4 L80 -4 L80 14 L34 8 Z" fill="url(#rv-beam)" />
          <path d="M-4 -1 L30 -1 L30 -9" stroke="#8a5a3a" strokeWidth="0.8" fill="none" />
          <path d="M-6 -3 L34 -3 L12 -14 Z" fill="#23805a" />
          <path d="M-2 -3 L28 -3 L12 -10 Z" fill="#2a9467" />
          <path d="M4 -3 V2 M22 -3 V2" stroke="#e9d6b0" strokeWidth="0.9" />
          <path d="M-2 8 Q-2 2 4 2 L8 -3 H22 L28 2 H32 Q36 2 36 8 V12 H-2 Z" fill="#d52a60" />
          <path d="M9 -1.5 H15 V2 H6.5 Z M17 -1.5 H21.5 L25 2 H17 Z" fill="#bfe3ff" />
          <rect x="33" y="5" width="3" height="2.4" rx="1" fill="#fff1b8" />
          <rect x="-2" y="9.5" width="38" height="1.4" fill="#ffd95e" opacity="0.7" />
          <g transform="translate(6 12)">
            <g className="rv-wheel">
              <circle r="4" fill="#1b1f3a" />
              <circle r="1.8" fill="#c9cde6" />
              <path d="M-3 0 H3 M0 -3 V3" stroke="#1b1f3a" strokeWidth="0.8" />
            </g>
          </g>
          <g transform="translate(28 12)">
            <g className="rv-wheel">
              <circle r="4" fill="#1b1f3a" />
              <circle r="1.8" fill="#c9cde6" />
              <path d="M-3 0 H3 M0 -3 V3" stroke="#1b1f3a" strokeWidth="0.8" />
            </g>
          </g>
        </g>
      </g>

      <g className="rv-snowfall">
        {FLAKES.map(([fx, fy], i) => (
          <circle key={i} className="rv-flake" cx={fx} cy={fy} r={i % 4 === 0 ? 1.8 : 1.1} fill="#ffffff" />
        ))}
      </g>
    </svg>
  )
}

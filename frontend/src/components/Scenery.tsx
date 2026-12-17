import type { CSSProperties } from 'react'

/**
 * The winter-night picture, drawn in inline SVG and animated with CSS only: a moon, twinkling stars, a sleigh with
 * Santa and two reindeer that gallop across the sky, and rows of swaying pines with blinking lights. No images,
 * no scripts, no timers. Everything is switched off for reduced-motion settings (see styles.css).
 */

export function Sleigh({ className = '' }: { className?: string }) {
  return (
    <svg className={`sleigh ${className}`} viewBox="0 0 300 100" aria-hidden="true" focusable="false">
      {/* drawn facing left, then mirrored so the reindeer lead the way to the right */}
      <g transform="translate(300 0) scale(-1 1)">
      {/* sparkle trail */}
      <g className="trail" fill="#ffe27a">
        <circle cx="262" cy="58" r="2.4" />
        <circle cx="276" cy="52" r="1.8" />
        <circle cx="286" cy="62" r="1.4" />
        <circle cx="270" cy="68" r="1.2" />
      </g>
      <g transform="translate(-6 0)">
        {/* reins */}
        <path d="M148 48 C128 46 112 48 92 50 M92 50 C74 52 60 50 42 49" fill="none" stroke="#f3efff" strokeWidth="1.3" opacity="0.85" />

        {/* reindeer, back */}
        <g>
          <g className="leg a"><rect x="14" y="56" width="3.4" height="20" rx="1.7" fill="#c08a5a" /></g>
          <g className="leg b"><rect x="22" y="56" width="3.4" height="20" rx="1.7" fill="#c08a5a" /></g>
          <ellipse cx="32" cy="50" rx="19" ry="9.5" fill="#d9a066" />
          <g className="leg b"><rect x="38" y="56" width="3.4" height="20" rx="1.7" fill="#d9a066" /></g>
          <g className="leg a"><rect x="46" y="56" width="3.4" height="20" rx="1.7" fill="#d9a066" /></g>
          <path d="M46 46 L58 34 L66 38 L56 52 Z" fill="#d9a066" />
          <circle cx="66" cy="37" r="5.2" fill="#d9a066" />
          <circle className="nose" cx="71" cy="38.5" r="2.6" fill="#ff3b3b" />
          <circle cx="65" cy="35.5" r="1" fill="#261a3a" />
          <path d="M61 32 L58 22 M58 22 L53 25 M58 22 L60 16 M64 31 L66 21 M66 21 L71 23" fill="none" stroke="#f3efff" strokeWidth="1.6" strokeLinecap="round" />
        </g>

        {/* reindeer, front */}
        <g transform="translate(70 -2)">
          <g className="leg b"><rect x="14" y="56" width="3.4" height="20" rx="1.7" fill="#c08a5a" /></g>
          <g className="leg a"><rect x="22" y="56" width="3.4" height="20" rx="1.7" fill="#c08a5a" /></g>
          <ellipse cx="32" cy="50" rx="19" ry="9.5" fill="#d9a066" />
          <g className="leg a"><rect x="38" y="56" width="3.4" height="20" rx="1.7" fill="#d9a066" /></g>
          <g className="leg b"><rect x="46" y="56" width="3.4" height="20" rx="1.7" fill="#d9a066" /></g>
          <path d="M46 46 L58 34 L66 38 L56 52 Z" fill="#d9a066" />
          <circle cx="66" cy="37" r="5.2" fill="#d9a066" />
          <circle cx="65" cy="35.5" r="1" fill="#261a3a" />
          <circle cx="71" cy="38.5" r="2" fill="#261a3a" />
          <path d="M61 32 L58 22 M58 22 L53 25 M58 22 L60 16 M64 31 L66 21 M66 21 L71 23" fill="none" stroke="#f3efff" strokeWidth="1.6" strokeLinecap="round" />
        </g>

        {/* sleigh */}
        <g transform="translate(142 0)">
          <path d="M6 66 Q0 66 0 58 L0 50 Q0 44 6 44 L50 44 Q56 44 56 50 L56 60 Q56 66 50 66 Z" fill="#c21e56" stroke="#8f1240" strokeWidth="1.5" />
          <path d="M-4 74 Q-4 70 4 70 L60 70 Q74 70 74 56" fill="none" stroke="#ffd95e" strokeWidth="3" strokeLinecap="round" />
          <path d="M6 70 L8 64 M48 70 L46 64" stroke="#ffd95e" strokeWidth="2" strokeLinecap="round" />
          {/* gift sack */}
          <path d="M34 44 Q32 26 44 28 Q54 30 50 44 Z" fill="#ffd95e" stroke="#e0b52e" strokeWidth="1" />
          <rect x="40" y="30" width="3" height="14" fill="#c21e56" />
          {/* Santa */}
          <g className="santa">
            <rect x="9" y="30" width="19" height="19" rx="8" fill="#e23a3a" />
            <circle cx="18.5" cy="26" r="6.3" fill="#ffd9b8" />
            <path d="M12 28 Q18.5 38 25 28 Q18.5 33 12 28 Z" fill="#fff" />
            <path d="M12 24 Q14 12 26 14 Q22 17 25 24 Z" fill="#e23a3a" />
            <rect x="11.5" y="22.8" width="14" height="3.2" rx="1.6" fill="#fff" />
            <circle cx="27" cy="14" r="2.6" fill="#fff" />
            <circle cx="16.5" cy="25.5" r="0.9" fill="#261a3a" />
            <circle cx="21" cy="25.5" r="0.9" fill="#261a3a" />
          </g>
        </g>
      </g>
      </g>
    </svg>
  )
}

export function Moon() {
  return <div className="moon" aria-hidden="true" />
}

const STARS = Array.from({ length: 36 }, (_, i) => ({
  left: (i * 29 + 7) % 100,
  top: (i * 17 + 3) % 62,
  size: 1.5 + ((i * 5) % 3),
  delay: -((i * 13) % 9),
  duration: 2.2 + ((i * 7) % 4),
}))

/** Twinkling stars across the top of every screen. */
export function Stars() {
  return (
    <div className="stars" aria-hidden="true">
      {STARS.map((s, i) => (
        <span
          key={i}
          style={{ left: `${s.left}%`, top: `${s.top}%`, width: s.size, height: s.size, animationDelay: `${s.delay}s`, animationDuration: `${s.duration}s` } as CSSProperties}
        />
      ))}
    </div>
  )
}

const LIGHT_COLOURS = ['#ffd95e', '#ff5d8f', '#6ec5ff', '#8be3b6']

function trees(count: number, spacing: number, offset: number, base: number) {
  return Array.from({ length: count }, (_, i) => ({
    x: offset + i * spacing,
    h: base + ((i * 29) % 46),
    w: 46 + ((i * 17) % 24),
    delay: -((i * 7) % 6),
  }))
}

function Tree({ x, h, w, delay, fill, lights }: { x: number; h: number; w: number; delay: number; fill: string; lights: boolean }) {
  const top = 180 - h
  const tier = h / 3
  return (
    <g className="tree" style={{ animationDelay: `${delay}s` } as CSSProperties}>
      <rect x={x + w / 2 - 3} y={176} width="6" height="6" fill="#3a2418" />
      <polygon points={`${x},176 ${x + w / 2},${top + tier * 1.2} ${x + w},176`} fill={fill} />
      <polygon points={`${x + w * 0.1},${top + tier * 1.7} ${x + w / 2},${top + tier * 0.5} ${x + w * 0.9},${top + tier * 1.7}`} fill={fill} />
      <polygon points={`${x + w * 0.22},${top + tier * 0.9} ${x + w / 2},${top} ${x + w * 0.78},${top + tier * 0.9}`} fill={fill} />
      {lights &&
        [0, 1, 2, 3, 4].map((k) => (
          <circle
            key={k}
            className="light"
            cx={x + w * (0.3 + ((k * 0.19) % 0.45))}
            cy={top + tier * (0.7 + k * 0.5)}
            r="2.6"
            fill={LIGHT_COLOURS[(k + Math.round(x)) % 4]}
            style={{ animationDelay: `${-(k * 0.4 + (x % 7) * 0.2)}s` } as CSSProperties}
          />
        ))}
      <polygon className="star-top" points={`${x + w / 2},${top - 9} ${x + w / 2 + 3},${top - 2} ${x + w / 2 + 10},${top - 2} ${x + w / 2 + 4.5},${top + 3} ${x + w / 2 + 6.5},${top + 10} ${x + w / 2},${top + 6} ${x + w / 2 - 6.5},${top + 10} ${x + w / 2 - 4.5},${top + 3} ${x + w / 2 - 10},${top - 2} ${x + w / 2 - 3},${top - 2}`} fill="#ffd95e" opacity={lights ? 1 : 0} />
    </g>
  )
}

/** Rows of pines along the bottom: a back row, a front row with blinking lights, and a snowy hill. */
export function Pines({ className = '' }: { className?: string }) {
  return (
    <svg className={`pines ${className}`} viewBox="0 0 1200 180" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      {trees(17, 74, -30, 62).map((t, i) => (
        <Tree key={`b${i}`} {...t} fill="#0d2230" lights={false} />
      ))}
      {trees(13, 98, 20, 86).map((t, i) => (
        <Tree key={`f${i}`} {...t} fill="#0f3a3a" lights />
      ))}
      <path d="M0 180 L0 160 Q300 134 600 158 T1200 150 L1200 180 Z" fill="#e9eefc" opacity="0.92" />
      <path d="M0 180 L0 170 Q320 150 640 170 T1200 164 L1200 180 Z" fill="#cfd9f5" />
    </svg>
  )
}

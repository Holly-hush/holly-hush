import type { CSSProperties } from 'react'

/** Deterministic positions, so the sky is the same on every visit and needs no randomness at render time. */
const STARS = Array.from({ length: 70 }, (_, i) => ({
  left: (i * 53 + 7) % 100,
  top: (i * 29 + 13) % 100,
  size: 1 + ((i * 7) % 3),
  duration: 2.4 + ((i * 11) % 30) / 10,
  delay: -((i * 17) % 40) / 10,
}))

const FLAKES = Array.from({ length: 46 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  size: 3 + ((i * 7) % 5),
  duration: 11 + ((i * 13) % 13),
  delay: -((i * 17) % 23),
  drift: ((i * 11) % 60) - 30,
  opacity: 0.35 + ((i * 3) % 5) / 10,
}))

/** Falling snow. Decorative only. */
export function Snowfall() {
  return (
    <div className="snowfall" aria-hidden="true">
      {FLAKES.map((f, i) => (
        <span
          key={i}
          style={
            {
              left: `${f.left}%`,
              width: f.size,
              height: f.size,
              opacity: f.opacity,
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
              '--drift': `${f.drift}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}

/** The night behind every page: a deep sky, twinkling stars, a slow aurora and falling snow. Decorative only. */
export function Sky() {
  return (
    <div className="sky-bg" aria-hidden="true">
      <div className="aurora" />
      {STARS.map((s, i) => (
        <span
          key={i}
          className="star"
          style={{ left: `${s.left}%`, top: `${s.top}%`, width: s.size, height: s.size, animationDuration: `${s.duration}s`, animationDelay: `${s.delay}s` }}
        />
      ))}
      <span className="shooting" />
      <Snowfall />
    </div>
  )
}

/** Gold motes that float up over a picture. */
export function Sparkles({ count = 16 }: { count?: number }) {
  return (
    <div className="sparkles" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          style={
            {
              left: `${(i * 41 + 9) % 96}%`,
              animationDuration: `${6 + ((i * 7) % 7)}s`,
              animationDelay: `${-((i * 13) % 11)}s`,
              '--size': `${3 + (i % 4)}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}

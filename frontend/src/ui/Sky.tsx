import type { CSSProperties } from 'react'

/** Deterministic positions, so the sky is the same on every visit and needs no randomness at render time. */
const STARS = Array.from({ length: 70 }, (_, i) => ({
  left: (i * 53 + 7) % 100,
  top: (i * 29 + 13) % 100,
  size: 1 + ((i * 7) % 3),
  duration: 2.4 + ((i * 11) % 30) / 10,
  delay: -((i * 17) % 40) / 10,
}))

/** Golden-ratio steps spread the flakes evenly across the width and through time, so none line up in a column. */
const frac = (n: number, k: number) => (n * k) % 1
const FLAKES = Array.from({ length: 64 }, (_, i) => ({
  left: frac(i + 1, 0.618034) * 100,
  size: 3 + Math.round(frac(i + 1, 0.754877) * 3),
  duration: 14 + frac(i + 1, 0.569840) * 14,
  delay: -frac(i + 1, 0.324717) * 28,
  drift: (frac(i + 1, 0.465571) - 0.5) * 90,
  opacity: 0.5 + frac(i + 1, 0.879385) * 0.45,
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

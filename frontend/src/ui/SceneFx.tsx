import type { CSSProperties } from 'react'

/** Evenly spread, repeatable positions, so the effects are the same on every visit. */
const frac = (n: number, k: number) => (n * k) % 1

const FLAKES = Array.from({ length: 26 }, (_, i) => ({
  left: frac(i + 1, 0.618034) * 100,
  size: 3 + Math.round(frac(i + 1, 0.754877) * 3),
  duration: 12 + frac(i + 1, 0.56984) * 12,
  delay: -frac(i + 1, 0.324717) * 24,
  drift: (frac(i + 1, 0.465571) - 0.5) * 70,
  opacity: 0.55 + frac(i + 1, 0.879385) * 0.4,
}))

const TWINKLES = Array.from({ length: 16 }, (_, i) => ({
  left: frac(i + 1, 0.618034) * 100,
  top: frac(i + 1, 0.754877) * 42,
  size: 2 + Math.round(frac(i + 1, 0.56984) * 2),
  duration: 2.4 + frac(i + 1, 0.324717) * 3,
  delay: -frac(i + 1, 0.465571) * 5,
}))

/** Where a picture has a clock face, as a percentage of the picture: centre, and the second hand's length. */
const CLOCKS: Record<string, { ar: number; x: number; y: number; len: number }> = {
  '/art/light/bg-states.jpg': { ar: 1310 / 768, x: 85.27, y: 42.84, len: 4.6 },
}

/** Where a train picture's chimney is, as a percentage of the picture. */
const CHIMNEYS: Record<string, { ar: number; x: number; y: number }> = {
  '/art/dark/bg-train.webp': { ar: 1672 / 941, x: 88.2, y: 46 },
}

/** Slow snow over the whole scene; in the night scenes also twinkling stars and now and then a shooting star. */
export function SceneFx({ src, night, smoke }: { src: string; night: boolean; smoke: boolean }) {
  const clock = CLOCKS[src]
  const chimney = smoke ? CHIMNEYS[src] : undefined
  const frame = clock ?? chimney
  return (
    <>
      <div className={night ? 'scene-fx night' : 'scene-fx'} aria-hidden="true">
        {night && TWINKLES.map((s, i) => (
          <span key={`t${i}`} className="fx-twinkle" style={{ left: `${s.left}%`, top: `${s.top}%`, width: s.size, height: s.size, animationDuration: `${s.duration}s`, animationDelay: `${s.delay}s` }} />
        ))}
        {night && <span className="fx-shoot" />}
        {FLAKES.map((f, i) => (
          <span
            key={i}
            className="fx-flake"
            style={{ left: `${f.left}%`, width: f.size, height: f.size, opacity: f.opacity, animationDuration: `${f.duration}s`, animationDelay: `${f.delay}s`, ['--drift' as string]: `${f.drift}px` } as CSSProperties}
          />
        ))}
      </div>
      {frame && (
        <div className="fx-frame" aria-hidden="true" style={{ ['--ar' as string]: frame.ar }}>
          {clock && (
            <span className="fx-clock" style={{ left: `${clock.x}%`, top: `${clock.y}%`, height: `${clock.len}%` }} />
          )}
          {chimney && [0, 1.3, 2.6, 3.9, 5.2].map((d) => (
            <span key={d} className="fx-puff" style={{ left: `${chimney.x}%`, top: `${chimney.y}%`, animationDelay: `${-d}s` }} />
          ))}
        </div>
      )}
    </>
  )
}

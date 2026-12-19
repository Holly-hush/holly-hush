import type { CSSProperties } from 'react'


/** Evenly spread, repeatable positions, so the effects are the same on every visit. */
const frac = (n: number, k: number) => (n * k) % 1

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
  '/art/dark/bg-village.webp': { ar: 1672 / 941, x: 82.7, y: 23.9, len: 4.2 },
  '/art/dark/bg-sleigh.webp': { ar: 1672 / 941, x: 81.75, y: 31.1, len: 2.7 },
  '/art/dark/bg-square.webp': { ar: 1672 / 941, x: 89.25, y: 20, len: 2.2 },
  '/art/light/bg-square.jpg': { ar: 1672 / 941, x: 94.2, y: 24.3, len: 2.4 },
}

/** Where a train picture's chimney is, as a percentage of the picture. */
const CHIMNEYS: Record<string, { ar: number; pts: [number, number][]; size?: number }> = {
  '/art/dark/bg-train.webp': { ar: 1672 / 941, pts: [[88.2, 46]] },
  '/art/dark/bg-sleigh.webp': { ar: 1672 / 941, pts: [[74.4, 43.9]], size: 2.4 },
  '/art/light/bg-village.jpg': { ar: 1672 / 941, pts: [[81.6, 29.7], [74.4, 37.5], [84.45, 32.5]], size: 3.6 },
}

/** In the night scenes twinkling stars and now and then a shooting star. */
export function SceneFx({ src, night }: { src: string; night: boolean; smoke?: boolean }) {
  const clock = CLOCKS[src]
  const chimney = CHIMNEYS[src]
  const frame = clock ?? chimney
  return (
    <>
      <div className={night ? 'scene-fx night' : 'scene-fx'} aria-hidden="true">
        {night && TWINKLES.map((s, i) => (
          <span key={`t${i}`} className="fx-twinkle" style={{ left: `${s.left}%`, top: `${s.top}%`, width: s.size, height: s.size, animationDuration: `${s.duration}s`, animationDelay: `${s.delay}s` }} />
        ))}
        {night && src.includes("/bg-home.") && <span className="fx-shoot" />}
      </div>
      {frame && (
        <div className="fx-frame" aria-hidden="true" style={{ ['--ar' as string]: frame.ar }}>
          {clock && (
            <span className="fx-clock" style={{ left: `${clock.x}%`, top: `${clock.y}%`, height: `${clock.len}%` }} />
          )}
          {chimney && chimney.pts.flatMap(([px, py], j) => [0, 1.3, 2.6, 3.9, 5.2].map((d) => (
            <span key={`${j}-${d}`} className="fx-puff" style={{ left: `${px}%`, top: `${py}%`, animationDelay: `${-d - j * 0.9}s`, ...(chimney.size ? { width: `${chimney.size}%`, filter: 'blur(0.25rem)', animationName: 'fxPuffS' } : {}) }} />
          )))}
        </div>
      )}
    </>
  )
}

/** A few slow flakes on the right side only, where the picture has snow in the air. */
const SNOWY = ['/art/light/bg-states.jpg']
const RIGHT_FLAKES = Array.from({ length: 9 }, (_, i) => ({
  left: frac(i + 1, 0.618034) * 100,
  size: 3 + Math.round(frac(i + 1, 0.754877) * 2),
  duration: 14 + frac(i + 1, 0.56984) * 10,
  delay: -frac(i + 1, 0.324717) * 24,
  drift: (frac(i + 1, 0.465571) - 0.5) * 50,
  opacity: 0.55 + frac(i + 1, 0.879385) * 0.35,
}))

export function RightSnow({ src }: { src: string }) {
  if (!SNOWY.includes(src)) return null
  return (
    <div className="scene-fx snow-right" aria-hidden="true">
      {RIGHT_FLAKES.map((f, i) => (
        <span
          key={i}
          className="fx-flake"
          style={{ left: `${f.left}%`, width: f.size, height: f.size, opacity: f.opacity, animationDuration: `${f.duration}s`, animationDelay: `${f.delay}s`, ['--drift' as string]: `${f.drift}px` } as CSSProperties}
        />
      ))}
    </div>
  )
}

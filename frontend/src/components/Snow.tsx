import type { CSSProperties } from 'react'

/** Falling snow behind the whole app. Pure CSS animation, fixed positions (no randomness), hidden from screen readers. */
const FLAKES = Array.from({ length: 42 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  size: 3 + ((i * 7) % 5),
  duration: 9 + ((i * 13) % 11),
  delay: -((i * 17) % 19),
  drift: ((i * 11) % 50) - 25,
  opacity: 0.45 + ((i * 3) % 5) / 10,
}))

export function Snow() {
  return (
    <div className="snow" aria-hidden="true">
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

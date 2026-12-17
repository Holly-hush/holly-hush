/** Small drawn pieces from the design: gold line icons, a frosted pine sprig and a holly sprig. All decorative. */

const gold = '#e9c46a'

export function CoinsIcon() {
  return (
    <svg className="orn-icon" viewBox="0 0 32 28" aria-hidden="true" focusable="false">
      <g fill="none" stroke={gold} strokeWidth="1.6">
        <ellipse cx="12" cy="7" rx="9" ry="3.6" />
        <path d="M3 7v4.4c0 2 4 3.6 9 3.6s9-1.6 9-3.6V7" />
        <path d="M3 11.4v4.4c0 2 4 3.6 9 3.6" />
        <ellipse cx="20" cy="17" rx="9" ry="3.6" />
        <path d="M11 17v4.4c0 2 4 3.6 9 3.6s9-1.6 9-3.6V17" />
      </g>
    </svg>
  )
}

export function CalendarIcon() {
  return (
    <svg className="orn-icon" viewBox="0 0 28 28" aria-hidden="true" focusable="false">
      <g fill="none" stroke={gold} strokeWidth="1.6" strokeLinecap="round">
        <rect x="3" y="5" width="22" height="20" rx="3" />
        <path d="M3 10.5h22M9 2.5v5M19 2.5v5" />
      </g>
      <g fill={gold}>
        {[0, 1, 2, 3].flatMap((c) => [0, 1, 2].map((r) => <rect key={`${c}${r}`} x={7 + c * 4.2} y={13.5 + r * 3.6} width="2.2" height="2.2" rx=".4" />))}
      </g>
    </svg>
  )
}

export function CheckBadge() {
  return (
    <svg className="orn-check" viewBox="0 0 36 36" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="orn-mint" cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#d6fbe9" />
          <stop offset="1" stopColor="#7fdcb0" />
        </radialGradient>
      </defs>
      <circle cx="18" cy="18" r="16" fill="url(#orn-mint)" />
      <path d="M10.5 18.5l5 5 10-11" fill="none" stroke="#0b1b2c" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** Needles along a gentle curve, drawn as one path so it stays crisp at any size. */
function needles(x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, count: number, len: number): string {
  let d = `M${x0} ${y0} Q${cx} ${cy} ${x1} ${y1}`
  for (let i = 1; i <= count; i++) {
    const t = i / (count + 1)
    const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t ** 2 * x1
    const y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t ** 2 * y1
    const dx = 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx)
    const dy = 2 * (1 - t) * (cy - y0) + 2 * t * (y1 - cy)
    const a = Math.atan2(dy, dx)
    const l = len * (1.1 - t * 0.55)
    for (const side of [1, -1]) {
      const b = a + side * 0.75
      d += ` M${x.toFixed(1)} ${y.toFixed(1)} l${(Math.cos(b) * l).toFixed(1)} ${(Math.sin(b) * l).toFixed(1)}`
    }
  }
  return d
}

/** Frosted fir in a banner corner, as in the design. `side` mirrors it for the right corner. */
export function FrostSprig({ side }: { side: 'left' | 'right' }) {
  return (
    <svg className={`orn-frost ${side}`} viewBox="0 0 120 72" aria-hidden="true" focusable="false">
      <g fill="none" strokeLinecap="round">
        <path d={needles(-4, 70, 30, 40, 88, 24, 16, 15)} stroke="#c9dcf3" strokeOpacity=".75" strokeWidth="1.3" />
        <path d={needles(-4, 46, 18, 22, 52, 2, 11, 12)} stroke="#b7cdea" strokeOpacity=".6" strokeWidth="1.2" />
        <path d={needles(20, 72, 56, 62, 112, 60, 13, 11)} stroke="#dce8f8" strokeOpacity=".55" strokeWidth="1.1" />
      </g>
    </svg>
  )
}

/** Holly with pine on a card's top corner. */
export function HollySprig() {
  return (
    <svg className="orn-holly" viewBox="0 0 120 84" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="orn-berry" cx="35%" cy="30%" r="70%">
          <stop offset="0" stopColor="#ff8a8a" />
          <stop offset=".45" stopColor="#d3121f" />
          <stop offset="1" stopColor="#6d0710" />
        </radialGradient>
        <linearGradient id="orn-leaf" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2f6b3a" />
          <stop offset="1" stopColor="#123a22" />
        </linearGradient>
      </defs>
      <g fill="none" strokeLinecap="round">
        <path d={needles(10, 50, 40, 40, 72, 36, 12, 12)} stroke="#8fa75a" strokeWidth="1.4" />
        <path d={needles(86, 40, 92, 62, 96, 84, 9, 11)} stroke="#a6b36a" strokeWidth="1.3" />
        <path d={needles(90, 34, 104, 18, 122, 10, 8, 10)} stroke="#7f9a50" strokeWidth="1.3" />
      </g>
      <path d="M72 30c6-10 18-14 28-10-3 2-2 6 1 7-4 1-5 5-3 8-5-1-8 2-8 6-3-3-7-3-10 0 1-4-2-8-8-11z" fill="url(#orn-leaf)" stroke="#c9a24f" strokeWidth=".8" />
      <path d="M84 46c-2 10 2 20 10 26 0-3 4-4 6-2 0-4 3-7 6-6-2-4 0-8 4-8-6-6-16-10-26-10z" fill="url(#orn-leaf)" stroke="#c9a24f" strokeWidth=".8" />
      {[
        [80, 38, 5.2],
        [90, 35, 5.6],
        [86, 45, 5],
        [96, 43, 4.6],
        [76, 47, 4.4],
        [104, 36, 4],
      ].map(([x, y, r], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={r} fill="url(#orn-berry)" />
          <circle cx={(x ?? 0) - (r ?? 0) * 0.35} cy={(y ?? 0) - (r ?? 0) * 0.35} r={(r ?? 0) * 0.28} fill="#fff" opacity=".7" />
        </g>
      ))}
    </svg>
  )
}

const LEAF = 'M0 0C4-7 9-6 12-11C14-5 19-6 23-9C23-3 28-3 33-5C30-1 35 2 40 4C33 6 32 10 28 12C25 9 20 11 17 14C15 10 9 11 6 9C3 7 2 3 0 0Z'

function Berries({ at, id }: { at: [number, number, number][]; id: string }) {
  return (
    <>
      {at.map(([x, y, r], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={r} fill={`url(#${id}-berry)`} stroke="#5a0610" strokeWidth=".4" />
          <circle cx={x - r * 0.35} cy={y - r * 0.38} r={r * 0.28} fill="#fff" opacity=".75" />
        </g>
      ))}
    </>
  )
}

function HollyDefs({ id }: { id: string }) {
  return (
    <defs>
      <radialGradient id={`${id}-berry`} cx="35%" cy="30%" r="70%">
        <stop offset="0" stopColor="#ff8f8f" />
        <stop offset=".45" stopColor="#d3121f" />
        <stop offset="1" stopColor="#6d0710" />
      </radialGradient>
      <linearGradient id={`${id}-leaf`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#3c8a4a" />
        <stop offset="1" stopColor="#123a22" />
      </linearGradient>
    </defs>
  )
}

/** A gold swash with a holly sprig and a berry cluster in the middle: it sits under a heading. */
export function HollyFlourish({ id = 'hf' }: { id?: string }) {
  return (
    <svg className="orn-flourish" viewBox="0 0 260 44" aria-hidden="true" focusable="false">
      <HollyDefs id={id} />
      <g fill="none" stroke="#d8aa56" strokeWidth="1.8" strokeLinecap="round">
        <path d="M4 30C34 30 58 14 92 14c12 0 20 6 30 12" />
        <path d="M256 30C226 30 202 14 168 14c-12 0-20 6-30 12" />
        <path d="M30 31c8-4 16-6 26-6" opacity=".6" />
        <path d="M230 31c-8-4-16-6-26-6" opacity=".6" />
      </g>
      <g stroke="#d8aa56" strokeWidth=".7" fill={`url(#${id}-leaf)`}>
        <path d={LEAF} transform="translate(130 24) rotate(-155) scale(.95)" />
        <path d={LEAF} transform="translate(130 24) rotate(-25) scale(.95)" />
        <path d={LEAF} transform="translate(130 24) rotate(-98) scale(.7)" />
      </g>
      <Berries id={id} at={[[125, 25, 4.6], [133, 26, 4.8], [129, 19, 4.4]]} />
    </svg>
  )
}

/** A bunch of holly leaves and berries with pine needles, to dress the end of a ribbon or the corner of a card. */
export function HollyBranch({ side = 'left', id = 'hb' }: { side?: 'left' | 'right'; id?: string }) {
  return (
    <svg className={`orn-branch ${side}`} viewBox="0 0 130 70" aria-hidden="true" focusable="false">
      <HollyDefs id={id} />
      <g fill="none" strokeLinecap="round">
        <path d={needles(4, 44, 40, 30, 96, 28, 14, 13)} stroke="#6f9a55" strokeWidth="1.4" />
        <path d={needles(6, 52, 44, 60, 100, 56, 13, 12)} stroke="#5f8c4c" strokeWidth="1.3" />
        <path d={needles(10, 38, 36, 12, 84, 6, 11, 11)} stroke="#8fb06a" strokeWidth="1.2" />
      </g>
      <g stroke="#d8aa56" strokeWidth=".7" fill={`url(#${id}-leaf)`}>
        <path d={LEAF} transform="translate(86 38) rotate(-28) scale(1.05)" />
        <path d={LEAF} transform="translate(86 38) rotate(38) scale(1.05)" />
        <path d={LEAF} transform="translate(86 38) rotate(-85) scale(.8)" />
      </g>
      <Berries id={id} at={[[84, 38, 5.4], [93, 41, 5.6], [87, 46, 5], [90, 33, 4.6]]} />
    </svg>
  )
}

/** The night-sky picture on the landing page: a moon, a sleigh crossing the sky and a row of pines. All drawn here, no images. */
export function Sleigh() {
  return (
    <svg className="sleigh" viewBox="0 0 210 70" aria-hidden="true" focusable="false">
      <g fill="none" stroke="#f3efff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        {/* reins */}
        <path d="M118 30 C104 32 92 34 78 34 M78 34 C66 35 56 34 44 33" strokeWidth="1.2" opacity="0.8" />
        {/* sleigh */}
        <path d="M122 40 L122 28 Q122 22 128 22 L150 22 Q158 22 158 30 L158 40 Z" fill="#c21e56" stroke="#f3efff" />
        <path d="M116 50 Q116 46 122 46 L170 46 Q182 46 182 36" />
        <path d="M120 46 L124 40 M164 46 L160 40" />
        {/* gift sack */}
        <path d="M140 22 Q142 12 150 14 Q156 16 152 22 Z" fill="#ffe27a" stroke="#ffe27a" />
        {/* reindeer 1 */}
        <path d="M40 34 Q40 27 48 27 L66 27 Q72 27 72 33" fill="#f3efff" />
        <path d="M72 30 L82 22 M82 22 L80 16 M82 22 L88 19" />
        <path d="M44 34 L42 46 M52 34 L52 46 M64 34 L66 46 M70 33 L72 46" />
        {/* reindeer 2 */}
        <path d="M6 36 Q6 30 14 30 L30 30 Q36 30 36 35" fill="#f3efff" />
        <path d="M36 32 L45 25 M45 25 L43 19 M45 25 L51 22" />
        <path d="M10 36 L8 47 M18 36 L18 47 M28 36 L30 47 M34 35 L36 47" />
      </g>
    </svg>
  )
}

export function Moon() {
  return <div className="moon" aria-hidden="true" />
}

const TREES = Array.from({ length: 16 }, (_, i) => ({ x: i * 75 - 20, h: 70 + ((i * 29) % 50), w: 44 + ((i * 17) % 22) }))

export function Pines() {
  return (
    <svg className="pines" viewBox="0 0 1200 170" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      {TREES.map((t, i) => (
        <polygon key={i} points={`${t.x},170 ${t.x + t.w / 2},${170 - t.h} ${t.x + t.w},170`} fill="#0e2a2c" />
      ))}
      <path d="M0 170 L0 150 Q300 120 600 148 T1200 140 L1200 170 Z" fill="#0b1226" />
    </svg>
  )
}

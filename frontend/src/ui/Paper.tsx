import type { ReactNode } from 'react'

const A = '/art/auth/'

/** Rough torn edge for the letter, drawn once and used by the paper's background. */
function Deckle() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <filter id="deckle" x="-3%" y="-3%" width="106%" height="106%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="4" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="9" />
      </filter>
    </svg>
  )
}

/** Wax seal with a snowflake, for the bottom of the ticket. */
function Seal() {
  return (
    <svg className="seal" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="sealFill" cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="#d8323f" />
          <stop offset="0.6" stopColor="#a01426" />
          <stop offset="1" stopColor="#6e0b19" />
        </radialGradient>
      </defs>
      <path d="M50 3c9 0 13 6 21 8s14 7 16 16 2 13 6 20-2 13-6 20-7 13-16 16-12 8-21 8-13-6-21-8-14-7-16-16-2-13-6-20 2-13 6-20 7-13 16-16 12-8 21-8Z" fill="url(#sealFill)" stroke="#4d0812" strokeWidth="1" />
      <circle cx="50" cy="50" r="33" fill="none" stroke="#e8b6a0" strokeOpacity=".55" strokeWidth="1.5" />
      <g stroke="#f1c9a6" strokeWidth="2.2" strokeLinecap="round" fill="none">
        {[0, 60, 120].map((r) => (
          <g key={r} transform={`rotate(${r} 50 50)`}>
            <path d="M50 22V78" />
            <path d="M43 29 50 36 57 29" />
            <path d="M43 71 50 64 57 71" />
          </g>
        ))}
      </g>
    </svg>
  )
}

/**
 * A sheet of paper over a picture: the sign-in letter, or the Join ticket. Everything on it scales with the
 * paper's width (container units), so the card looks the same at any window size.
 */
export function Paper({ variant, children }: { variant: 'letter' | 'ticket'; children: ReactNode }) {
  return (
    <div className={`paper ${variant}`}>
      {variant === 'letter' && <Deckle />}
      <div className="paper-sheet" aria-hidden="true" />
      {variant === 'letter' ? (
        <>
          <img className="pp trees-a" src={`${A}trees-a.png`} alt="" />
          <img className="pp a-tl" src={`${A}sprig-a-tl.png`} alt="" />
          <img className="pp a-tr" src={`${A}sprig-a-tr.png`} alt="" />
          <img className="pp a-bl" src={`${A}sprig-a-bl.png`} alt="" />
          <img className="pp a-br" src={`${A}sprig-a-br.png`} alt="" />
          <img className="pp garland-a" src={`${A}garland-a.png`} alt="" />
        </>
      ) : (
        <>
          <img className="pp trees-b" src={`${A}trees-b.png`} alt="" />
          <img className="pp b-tl" src={`${A}flour-b-tl.png`} alt="" />
          <img className="pp b-tr" src={`${A}flour-b-tr.png`} alt="" />
          <img className="pp b-bl" src={`${A}flour-b-bl.png`} alt="" />
          <img className="pp b-br" src={`${A}flour-b-br.png`} alt="" />
          <Seal />
        </>
      )}
      <div className="paper-body">{children}</div>
    </div>
  )
}

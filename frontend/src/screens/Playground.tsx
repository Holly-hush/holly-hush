import './gifts.css'
import { useEffect, useState } from 'react'
import { artPath } from '../ui/art.ts'
import { HollyFlourish } from '../ui/Ornaments.tsx'
import { useTheme } from '../ui/ThemeMenu.tsx'
import { NoteToy, RouletteToy, WishlistToy } from './PlayToys.tsx'
import type { Phase } from '../playground.ts'
import { TryDraw } from './TryDraw.tsx'

type Toy = 'hub' | 'wish' | 'roulette' | 'note' | 'draw'

/** Which picture sits beside the page. */
export type PlayScene = 'hub' | 'room' | 'wish' | 'note' | 'draw' | 'roulette'

/** Three small Christmas toys. Nothing here is saved or sent anywhere: it is only for fun. */
export function Playground({ onScene }: { onScene?: (scene: PlayScene) => void }) {
  const [toy, setToy] = useState<Toy>('hub')
  const [startAt, setStartAt] = useState<Phase>('OPEN')
  useEffect(() => {
    onScene?.(toy === 'draw' || toy === 'hub' || toy === 'roulette' || toy === 'wish' || toy === 'note' ? toy : 'room')
  }, [toy, onScene])
  if (toy === 'hub') return <Hub onPick={setToy} onState={(phase) => { setStartAt(phase); setToy('draw') }} />
  return (
    <div className="pg">
      {toy !== 'draw' && (
        <button type="button" className="pg-back" onClick={() => setToy('hub')}>
          <span aria-hidden="true">←</span> <u>Playground</u>
        </button>
      )}
      {toy === 'wish' && <WishlistToy />}
      {toy === 'roulette' && <RouletteToy />}
      {toy === 'note' && <NoteToy />}
      {toy === 'draw' && <TryDraw key={startAt} startAt={startAt} onBack={() => { setStartAt('OPEN'); setToy('hub') }} />}
    </div>
  )
}

const STATES: { phase: Phase; name: string; sub: string }[] = [
  { phase: 'OPEN', name: 'Open', sub: 'Add people and block pairs. Nothing is drawn yet.' },
  { phase: 'DRAWN', name: 'Drawn', sub: 'Names are drawn. Remove a dropout before anyone looks.' },
  { phase: 'LOCKED', name: 'Locked', sub: 'Someone has peeked, so the group is locked for good.' },
]

function Hub({ onPick, onState }: { onPick: (toy: Toy) => void; onState: (phase: Phase) => void }) {
  const theme = useTheme()
  return (
    <div className="pg pg-hub">
      <h1 className="pg-title">Playground</h1>
      <p className="pg-lead">Try the real draw, then play.</p>
      <div className="pg-grid">
        <button type="button" className="pg-card pg-card-draw" onClick={() => onPick('draw')}>
          <img src={artPath('playDrum', theme)} alt="" />
          <span className="pg-card-text">
            <span className="pg-card-kicker">Start here</span>
            <span className="pg-card-name">Try a draw</span>
            <HollyFlourish id="hdf" />
            <span className="pg-card-sub">Add made-up people, block pairs, draw the names and peek.</span>
          </span>
        </button>
        <button type="button" className="pg-card pg-card-wish" aria-label="Build a wishlist" onClick={() => onPick('wish')}>
          <img src={artPath('playWish', theme)} alt="" />
          <span className="pg-light-label" aria-hidden="true" hidden>Build a wishlist</span>
        </button>
        <button type="button" className="pg-card pg-card-roulette" aria-label="Gift idea roulette" onClick={() => onPick('roulette')}>
          <img src={artPath('playRoulette', theme)} alt="" />
          <span className="pg-light-label" aria-hidden="true" hidden>Gift idea roulette</span>
        </button>
        <button type="button" className="pg-card pg-card-note" aria-label="Write a gift note" onClick={() => onPick('note')}>
          <img src={artPath('playNote', theme)} alt="" />
          <span className="pg-light-label" aria-hidden="true" hidden>Write a gift note</span>
        </button>
      </div>
      <h2 className="pg-states-title">Try a draw · States</h2>
      <div className="pg-states">
        {STATES.map((s, i) => (
          <button key={s.phase} type="button" className="pg-state" onClick={() => onState(s.phase)}>
            <span className="pg-state-num" aria-hidden="true">{i + 1}</span>
            <span className="pg-state-name">{s.name}</span>
            <span className="pg-state-sub">{s.sub}</span>
          </button>
        ))}
      </div>
    </div>
  )
}


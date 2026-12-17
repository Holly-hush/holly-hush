import { useEffect, useState } from 'react'
import { HollyFlourish } from '../ui/Ornaments.tsx'
import { NoteToy, RouletteToy, WishlistToy } from './PlayToys.tsx'
import { TryDraw } from './TryDraw.tsx'

type Toy = 'hub' | 'wish' | 'roulette' | 'note' | 'draw'

/** Which picture sits beside the page. */
export type PlayScene = 'room' | 'draw'

/** Three small Christmas toys. Nothing here is saved or sent anywhere: it is only for fun. */
export function Playground({ onScene }: { onScene?: (scene: PlayScene) => void }) {
  const [toy, setToy] = useState<Toy>('hub')
  useEffect(() => {
    onScene?.(toy === 'draw' ? 'draw' : 'room')
  }, [toy, onScene])
  if (toy === 'hub') return <Hub onPick={setToy} />
  return (
    <div className="pg">
      <button type="button" className={toy === 'draw' ? 'pg-back hidden' : 'pg-back'} onClick={() => setToy('hub')}>
        <span aria-hidden="true">←</span> <u>Playground</u>
      </button>
      {toy === 'wish' && <WishlistToy />}
      {toy === 'roulette' && <RouletteToy />}
      {toy === 'note' && <NoteToy />}
      {toy === 'draw' && <TryDraw onBack={() => setToy('hub')} />}
    </div>
  )
}

function Hub({ onPick }: { onPick: (toy: Toy) => void }) {
  return (
    <div className="pg pg-hub">
      <h1 className="pg-title">Playground</h1>
      <p className="pg-lead">Try the real draw, then play.</p>
      <div className="pg-grid">
        <button type="button" className="pg-card pg-card-draw" onClick={() => onPick('draw')}>
          <img src="/art/play-drum.webp" alt="" />
          <span className="pg-card-text">
            <span className="pg-card-kicker">Start here</span>
            <span className="pg-card-name">Try a draw</span>
            <HollyFlourish id="hdf" />
            <span className="pg-card-sub">Add made-up people, block pairs, draw the names and peek.</span>
          </span>
        </button>
        <button type="button" className="pg-card pg-card-wish" aria-label="Build a wishlist" onClick={() => onPick('wish')}>
          <img src="/art/play-wish.webp" alt="" />
        </button>
        <button type="button" className="pg-card pg-card-roulette" aria-label="Gift idea roulette" onClick={() => onPick('roulette')}>
          <img src="/art/play-roulette.webp" alt="" />
        </button>
        <button type="button" className="pg-card pg-card-note" aria-label="Write a gift note" onClick={() => onPick('note')}>
          <img src="/art/play-note.webp" alt="" />
        </button>
      </div>
    </div>
  )
}


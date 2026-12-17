import { useEffect, useRef, useState } from 'react'
import { TryDraw } from './TryDraw.tsx'

type Toy = 'hub' | 'globe' | 'tree' | 'gift' | 'draw'

/** Which picture sits beside the page. */
export type PlayScene = 'room' | 'draw'

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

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
      {toy === 'globe' && <Globe />}
      {toy === 'tree' && <Tree />}
      {toy === 'gift' && <Gift />}
      {toy === 'draw' && <TryDraw onBack={() => setToy('hub')} />}
    </div>
  )
}

function Flourish() {
  return (
    <svg className="pg-flourish" viewBox="0 0 230 34" aria-hidden="true" focusable="false">
      <path d="M2 24c26-2 48-14 74-14 14 0 22 8 39 8s25-8 39-8c26 0 48 12 74 14" fill="none" stroke="#d8aa56" strokeWidth="2" strokeLinecap="round" />
      <path d="M115 16c-10-9-22-8-26-1 8 6 20 6 26 1zm0 0c10-9 22-8 26-1-8 6-20 6-26 1z" fill="#3f6b3a" stroke="#d8aa56" strokeWidth="1" />
      <circle cx="109" cy="22" r="4" fill="#c4162f" />
      <circle cx="116" cy="24" r="4" fill="#c4162f" />
      <circle cx="122" cy="21" r="4" fill="#c4162f" />
    </svg>
  )
}

function Hub({ onPick }: { onPick: (toy: Toy) => void }) {
  return (
    <div className="pg pg-hub">
      <h1 className="pg-title">Playground</h1>
      <p className="pg-lead">Pick a Christmas activity.</p>
      <div className="pg-grid">
        <button type="button" className="pg-card pg-card-globe" onClick={() => onPick('globe')}>
          <img src="/art/play-globe.webp" alt="" />
          <span className="pg-card-text">
            <span className="pg-card-name">Shake a snow globe</span>
            <Flourish />
          </span>
        </button>
        <button type="button" className="pg-card pg-card-tree" onClick={() => onPick('tree')}>
          <img src="/art/play-tree.webp" alt="" />
          <span className="pg-card-name small">Decorate a tree</span>
        </button>
        <button type="button" className="pg-card pg-card-gift" onClick={() => onPick('gift')}>
          <img src="/art/play-gift.webp" alt="" />
          <span className="pg-card-name small">Wrap a gift</span>
        </button>
      </div>
      <p className="pg-more">
        <button type="button" onClick={() => onPick('draw')}>
          Try a draw <span aria-hidden="true">→</span>
        </button>
      </p>
    </div>
  )
}

function ToyHead({ title }: { title: string }) {
  return (
    <>
      <h1 className="pg-toy-title">{title}</h1>
      <Flourish />
    </>
  )
}

/* ---------- the snow globe ---------- */

interface Flake {
  x: number
  y: number
  vx: number
  vy: number
  r: number
}

const FLAKES = 150
// The glass, as fractions of the picture: centre and radius.
const GLASS = { cx: 0.5, cy: 0.44, r: 0.44 }
// Where loose snow comes to rest: the snowy ground inside the glass.
const floorAt = (x: number) => 0.7 - Math.pow((x - 0.5) * 2, 2) * 0.08

function restFlake(): Flake {
  const x = GLASS.cx + (Math.random() - 0.5) * 0.62
  return { x, y: floorAt(x) - Math.random() * 0.025, vx: 0, vy: 0, r: 0.5 + Math.random() * 1.4 }
}

function Globe() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const flakes = useRef<Flake[]>(Array.from({ length: FLAKES }, restFlake))
  const stir = useRef(0)
  const raf = useRef(0)
  const [shaking, setShaking] = useState(false)

  useEffect(() => {
    const el = canvas.current
    if (!el) return
    const ctx = el.getContext('2d')
    if (!ctx) return
    let last = performance.now()
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const w = el.width
      const h = el.height
      ctx.clearRect(0, 0, w, h)
      ctx.save()
      ctx.beginPath()
      ctx.arc(GLASS.cx * w, GLASS.cy * h, GLASS.r * w * 0.96, 0, Math.PI * 2)
      ctx.clip()
      stir.current = Math.max(0, stir.current - dt)
      for (const f of flakes.current) {
        if (stir.current > 0 || f.y < floorAt(f.x) - 0.03) {
          f.vx += (Math.random() - 0.5) * (stir.current > 0 ? 1.4 : 0.25) * dt * 6
          f.vy += 0.045 * dt * 6 + (stir.current > 0 ? (Math.random() - 0.62) * 0.35 * dt * 6 : 0)
          f.vx *= 0.985
          f.vy *= 0.985
          f.x += f.vx * dt
          f.y += f.vy * dt
          // keep inside the glass
          const dx = f.x - GLASS.cx
          const dy = (f.y - GLASS.cy) * (h / w)
          const dist = Math.hypot(dx, dy)
          if (dist > GLASS.r * 0.94) {
            f.x = GLASS.cx + (dx / dist) * GLASS.r * 0.94
            f.y = GLASS.cy + ((dy / dist) * GLASS.r * 0.94) * (w / h)
            f.vx *= -0.4
            f.vy *= -0.2
          }
          const floor = floorAt(f.x)
          if (f.y >= floor) {
            f.y = floor - Math.random() * 0.01
            f.vx = 0
            f.vy = 0
          }
        }
        ctx.beginPath()
        ctx.fillStyle = 'rgba(255,255,255,0.92)'
        ctx.arc(f.x * w, f.y * h, f.r * (w / 300), 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
      raf.current = requestAnimationFrame(draw)
    }
    raf.current = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf.current)
  }, [])

  function shake() {
    setShaking(true)
    window.setTimeout(() => setShaking(false), 900)
    if (reducedMotion()) {
      // No movement: just scatter the snow through the glass and leave it.
      for (const f of flakes.current) {
        f.x = GLASS.cx + (Math.random() - 0.5) * 0.7
        f.y = GLASS.cy + (Math.random() - 0.7) * 0.6
        f.vx = 0
        f.vy = 0
      }
      return
    }
    stir.current = 2.6
    for (const f of flakes.current) {
      f.vx += (Math.random() - 0.5) * 0.9
      f.vy -= 0.25 + Math.random() * 0.6
    }
  }

  function reset() {
    stir.current = 0
    flakes.current = Array.from({ length: FLAKES }, restFlake)
  }

  return (
    <section className="pg-panel pg-globe-panel">
      <ToyHead title="Shake a snow globe" />
      <div className={`pg-globe${shaking ? ' shaking' : ''}`}>
        <img src="/art/toy-globe.webp" alt="A snow globe with a little village inside" />
        <canvas ref={canvas} width={600} height={580} aria-hidden="true" />
      </div>
      <div className="pg-actions">
        <button type="button" className="pg-red" onClick={shake}>
          Shake
        </button>
        <button type="button" className="pg-outline" onClick={reset}>
          Reset
        </button>
      </div>
    </section>
  )
}

/* ---------- the tree ---------- */

const BAUBLE_COLOURS = ['#d3162f', '#e8b14a', '#2b63c9', '#d3162f', '#e8b14a']
const MAX_BAUBLES = 21
// The tree in the picture (270 x 335): a triangle from the tip down to the lowest branches.
const TREE = { tip: { x: 135, y: 16 }, baseY: 262, halfBase: 112 }

function insideTree(): { x: number; y: number } {
  const y = TREE.tip.y + 30 + Math.random() * (TREE.baseY - TREE.tip.y - 40)
  const half = ((y - TREE.tip.y) / (TREE.baseY - TREE.tip.y)) * TREE.halfBase * 0.82
  return { x: TREE.tip.x + (Math.random() * 2 - 1) * half, y }
}

interface Bauble {
  id: number
  x: number
  y: number
  colour: string
}

function Tree() {
  const [baubles, setBaubles] = useState<Bauble[]>([])
  const [lights, setLights] = useState(false)
  const [star, setStar] = useState(false)
  const next = useRef(0)

  const addBaubles = () =>
    setBaubles((all) => {
      const room = MAX_BAUBLES - all.length
      const more = Array.from({ length: Math.min(3, room) }, () => ({ id: next.current++, ...insideTree(), colour: BAUBLE_COLOURS[next.current % BAUBLE_COLOURS.length] as string }))
      return [...all, ...more]
    })
  const reset = () => {
    setBaubles([])
    setLights(false)
    setStar(false)
  }

  // A zig-zag string of lights down the tree, from the tip to the lowest branches.
  const bulbs = Array.from({ length: 22 }, (_, i) => {
    const t = i / 21
    const y = TREE.tip.y + 28 + t * (TREE.baseY - TREE.tip.y - 40)
    const half = ((y - TREE.tip.y) / (TREE.baseY - TREE.tip.y)) * TREE.halfBase * 0.86
    const side = Math.sin(t * Math.PI * 5)
    return { x: TREE.tip.x + side * half, y: y + Math.abs(Math.cos(t * Math.PI * 5)) * 5, delay: (i % 7) * 0.23 }
  })

  return (
    <section className="pg-panel pg-tree-panel">
      <ToyHead title="Decorate a tree" />
      <div className="pg-treebox">
        <img src="/art/toy-tree.webp" alt="A small fir tree in a gold pot" />
        <svg viewBox="0 0 270 335" aria-hidden="true" focusable="false">
          {lights && (
            <g className="pg-bulbs">
              {bulbs.map((b, i) => (
                <circle key={i} cx={b.x} cy={b.y} r="4" fill="#ffe08a" style={{ animationDelay: `${b.delay}s` }} />
              ))}
            </g>
          )}
          {baubles.map((b) => (
            <g key={b.id} className="pg-bauble" transform={`translate(${b.x} ${b.y})`}>
              <rect x="-1.6" y="-11" width="3.2" height="4" fill="#e8b14a" />
              <circle r="7.5" cy="-1" fill={b.colour} stroke="rgba(255,255,255,0.35)" strokeWidth="0.8" />
              <circle r="2" cx="-2.4" cy="-3.4" fill="rgba(255,255,255,0.65)" />
            </g>
          ))}
          {star && (
            <g className="pg-star" transform={`translate(${TREE.tip.x} ${TREE.tip.y - 2})`}>
              <path d="M0 -17 4.6 -5.5 17 -5 7.4 2.7 10.6 14.5 0 7.8 -10.6 14.5 -7.4 2.7 -17 -5 -4.6 -5.5Z" fill="#ffd34d" stroke="#b9801c" strokeWidth="1" />
            </g>
          )}
        </svg>
      </div>
      <div className="pg-tools">
        <button type="button" className="pg-tool" onClick={addBaubles} disabled={baubles.length >= MAX_BAUBLES}>
          <span className="pg-tool-icon bauble" aria-hidden="true" />
          Baubles
        </button>
        <button type="button" className={`pg-tool${lights ? ' on' : ''}`} aria-pressed={lights} onClick={() => setLights((v) => !v)}>
          <span className="pg-tool-icon lights" aria-hidden="true" />
          Lights
        </button>
        <button type="button" className={`pg-tool${star ? ' on' : ''}`} aria-pressed={star} onClick={() => setStar((v) => !v)}>
          <span className="pg-tool-icon starry" aria-hidden="true" />
          Star
        </button>
        <button type="button" className="pg-outline small" onClick={reset}>
          Reset
        </button>
      </div>
    </section>
  )
}

/* ---------- the gift ---------- */

const PAPERS = [
  { key: 'snow', label: 'Red snowflake paper', base: '#a5182d', mark: '✻', ink: '#f3c9a0' },
  { key: 'trees', label: 'Cream tree paper', base: '#efe3c6', mark: '▲', ink: '#3d6b3a' },
  { key: 'stars', label: 'Navy star paper', base: '#1a2a5c', mark: '★', ink: '#e8b14a' },
] as const
const RIBBONS = [
  { key: 'red', label: 'Red ribbon', a: '#d3162f', b: '#8e0f1f' },
  { key: 'gold', label: 'Gold ribbon', a: '#f0c765', b: '#b9841f' },
  { key: 'green', label: 'Green ribbon', a: '#2f8a4c', b: '#15502b' },
] as const

function Gift() {
  const [paper, setPaper] = useState(0)
  const [ribbon, setRibbon] = useState(0)
  const [wrapped, setWrapped] = useState(false)
  const p = PAPERS[paper] ?? PAPERS[0]
  const r = RIBBONS[ribbon] ?? RIBBONS[0]
  const marks = Array.from({ length: 16 }, (_, i) => ({ x: 74 + (i % 4) * 44 + (Math.floor(i / 4) % 2) * 22, y: 148 + Math.floor(i / 4) * 24 }))

  return (
    <section className="pg-panel pg-gift-panel">
      <ToyHead title="Wrap a gift" />
      <div className="pg-giftbox">
        <svg viewBox="0 0 300 250" role="img" aria-label={wrapped ? `A gift in ${p.label.toLowerCase()} with a ${r.label.toLowerCase()}` : 'A plain box waiting to be wrapped'}>
          <defs>
            <linearGradient id="pg-rib" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor={r.b} />
              <stop offset="0.5" stopColor={r.a} />
              <stop offset="1" stopColor={r.b} />
            </linearGradient>
            <clipPath id="pg-body">
              <rect x="56" y="132" width="188" height="96" rx="3" />
            </clipPath>
          </defs>
          <ellipse cx="150" cy="232" rx="118" ry="9" fill="rgba(0,0,0,0.4)" />
          {/* the box */}
          <rect x="56" y="132" width="188" height="96" rx="3" fill={wrapped ? p.base : '#c8a878'} />
          <g clipPath="url(#pg-body)" fill={p.ink} opacity={wrapped ? 0.75 : 0} style={{ transition: 'opacity 0.5s' }} fontSize="15" textAnchor="middle">
            {marks.map((m, i) => (
              <text key={i} x={m.x} y={m.y}>
                {p.mark}
              </text>
            ))}
          </g>
          <rect x="48" y="104" width="204" height="34" rx="3" fill={wrapped ? p.base : '#b89864'} />
          <rect x="48" y="104" width="204" height="34" rx="3" fill="rgba(0,0,0,0.12)" />
          {/* the ribbon and bow */}
          <g className={`pg-ribbon${wrapped ? ' on' : ''}`}>
            <rect x="136" y="104" width="28" height="124" fill="url(#pg-rib)" />
            <rect x="48" y="112" width="204" height="14" fill="url(#pg-rib)" opacity="0.001" />
            <rect x="56" y="170" width="188" height="16" fill="url(#pg-rib)" />
          </g>
          <g className={`pg-bow${wrapped ? ' on' : ''}`} transform="translate(150 100)">
            <path d="M0 0C-18-44-78-52-68-18-62 2-20 6 0 0Z" fill="url(#pg-rib)" stroke="rgba(0,0,0,0.25)" />
            <path d="M0 0C18-44 78-52 68-18 62 2 20 6 0 0Z" fill="url(#pg-rib)" stroke="rgba(0,0,0,0.25)" />
            <path d="M0 2C-12 28-34 40-48 56l16 4C-20 44-6 30 0 2Z" fill={r.b} />
            <path d="M0 2C12 28 34 40 48 56l-16 4C20 44 6 30 0 2Z" fill={r.b} />
            <circle r="10" cy="-2" fill={r.a} stroke="rgba(0,0,0,0.25)" />
          </g>
        </svg>
      </div>
      <div className="pg-swatches">
        <p>Paper</p>
        <div role="radiogroup" aria-label="Paper">
          {PAPERS.map((x, i) => (
            <button key={x.key} type="button" role="radio" aria-checked={i === paper} aria-label={x.label} className={`pg-swatch paper-${x.key}${i === paper ? ' on' : ''}`} onClick={() => setPaper(i)} />
          ))}
        </div>
        <p>Ribbon</p>
        <div role="radiogroup" aria-label="Ribbon">
          {RIBBONS.map((x, i) => (
            <button key={x.key} type="button" role="radio" aria-checked={i === ribbon} aria-label={x.label} className={`pg-swatch ribbon-${x.key}${i === ribbon ? ' on' : ''}`} onClick={() => setRibbon(i)} />
          ))}
        </div>
      </div>
      <button type="button" className="pg-red pg-wrap" onClick={() => setWrapped((v) => !v)}>
        {wrapped ? 'Unwrap' : 'Wrap gift'}
      </button>
    </section>
  )
}

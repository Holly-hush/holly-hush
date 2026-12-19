import { useLayoutEffect, useRef, useState } from 'react'
import { SceneGlints } from './Glints.tsx'

type Frame = { box: { left: number; top: number; width: number; height: number }; pic: { left: number; top: number; width: number; height: number } }

/**
 * Lights and glints over the sign-in picture. The picture is placed by CSS (filled or cropped to the right edge),
 * so this reads where it really ended up and lays the light layer exactly on the picture, clipped to the picture's own box.
 */
export function AuthGlints({ src }: { src: string }) {
  const holder = useRef<HTMLDivElement>(null)
  const [frame, setFrame] = useState<Frame | null>(null)

  useLayoutEffect(() => {
    const el = holder.current
    const img = el?.parentElement?.querySelector<HTMLImageElement>('img.scene-art')
    if (!el || !img) return
    const measure = () => {
      // Layout size, not the on-screen rect: the picture eases in with a small scale that must not be measured.
      const r = { left: img.offsetLeft, top: img.offsetTop, width: img.offsetWidth, height: img.offsetHeight }
      const nw = img.naturalWidth
      const nh = img.naturalHeight
      if (!nw || !nh || !r.width || !r.height) return
      const cs = getComputedStyle(img)
      const box = { left: r.left, top: r.top, width: r.width, height: r.height }
      if (cs.objectFit !== 'cover') {
        setFrame({ box, pic: { left: 0, top: 0, width: r.width, height: r.height } })
        return
      }
      const k = Math.max(r.width / nw, r.height / nh)
      const w = nw * k
      const h = nh * k
      const [px, py] = cs.objectPosition.split(' ').map((v) => (v.endsWith('%') ? parseFloat(v) / 100 : 0.5))
      setFrame({ box, pic: { left: (r.width - w) * (px ?? 0.5), top: (r.height - h) * (py ?? 0.5), width: w, height: h } })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(img)
    ro.observe(el.parentElement!)
    img.addEventListener('load', measure)
    return () => {
      ro.disconnect()
      img.removeEventListener('load', measure)
    }
  }, [src])

  return (
    <div ref={holder} className="auth-glints" aria-hidden="true" style={frame ? { left: frame.box.left, top: frame.box.top, width: frame.box.width, height: frame.box.height } : { display: 'none' }}>
      {frame && (
        <div style={{ position: 'absolute', left: frame.pic.left, top: frame.pic.top, width: frame.pic.width, height: frame.pic.height }}>
          <SceneGlints src={src} />
        </div>
      )}
    </div>
  )
}

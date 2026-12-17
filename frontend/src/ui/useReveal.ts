import { useEffect, useRef } from 'react'

/**
 * Fades each child marked `.rise` into view as it scrolls on screen. The class `in` is added once, so nothing
 * flickers. Where the browser cannot observe (or the person prefers less motion) everything is shown at once.
 */
export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const root = ref.current
    if (!root) return
    const items = Array.from(root.querySelectorAll<HTMLElement>('.rise'))
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced || typeof IntersectionObserver === 'undefined') {
      items.forEach((el) => el.classList.add('in'))
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('in')
            observer.unobserve(entry.target)
          }
        }
      },
      { threshold: 0.18 },
    )
    items.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [])
  return ref
}

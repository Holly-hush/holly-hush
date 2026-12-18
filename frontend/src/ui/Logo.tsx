/** The Holly Hush logo, exactly as drawn in the design (public/art/logo-start.png). */
export function Logo({ onClick }: { onClick?: () => void }) {
  const image = <img className="logo-img" src="/art/logo-start.png" alt="Holly Hush" />
  return onClick ? (
    <button type="button" className="logo" onClick={onClick} aria-label="Holly Hush, home">
      {image}
    </button>
  ) : (
    <span className="logo">{image}</span>
  )
}

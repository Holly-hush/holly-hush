/** The Holly Hush wordmark: a flowing script with a sprig of holly. */
export function Logo({ onClick }: { onClick?: () => void }) {
  const mark = (
    <>
      <span className="logo-text">Holly Hush</span>
      <svg className="logo-holly" viewBox="0 0 40 34" aria-hidden="true" focusable="false">
        <path d="M4 20c6-10 14-12 20-6-4 8-12 10-20 6z" fill="#1f7a43" />
        <path d="M18 14c2-9 9-14 18-10-1 9-8 14-18 10z" fill="#2d9a57" />
        <path d="M6 20c6-3 11-4 17-6" stroke="#0f4d28" strokeWidth="1" fill="none" />
        <circle cx="19" cy="22" r="3.6" fill="#d7263d" />
        <circle cx="25" cy="25" r="3.2" fill="#e63950" />
        <circle cx="14" cy="26" r="3" fill="#c4182e" />
        <circle cx="18" cy="21" r="1" fill="#fff" opacity=".6" />
      </svg>
    </>
  )
  return onClick ? (
    <button type="button" className="logo" onClick={onClick} aria-label="Holly Hush, home">
      {mark}
    </button>
  ) : (
    <span className="logo">{mark}</span>
  )
}

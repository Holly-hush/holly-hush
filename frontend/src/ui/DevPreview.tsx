import { useState } from 'react'

const PAGES: { group: string; items: { label: string; href: string }[] }[] = [
  {
    group: 'Signed out',
    items: [
      { label: 'Front page', href: '/' },
      { label: 'Sign in', href: '/#/signin' },
    ],
  },
  {
    group: 'Signed in (made-up data)',
    items: [
      { label: 'Home', href: '/?demo#/' },
      { label: 'My groups', href: '/?demo#/groups' },
      { label: 'Start a group', href: '/?demo#/create' },
      { label: 'Join a group', href: '/?demo#/join' },
      { label: 'Group: host, open', href: '/?demo#/group' },
      { label: 'Group: member, open', href: '/?demo&as=member#/group' },
      { label: 'Group: drawn', href: '/?demo=drawn&as=member#/group' },
      { label: 'Group: locked', href: '/?demo=locked&as=member#/group' },
    ],
  },
]

/**
 * Development only (App renders it behind `import.meta.env.DEV`, so it is not in the production build).
 * A small panel to jump to any page without signing in, using the pretend backend in src/demo.
 */
export function DevPreview() {
  const [open, setOpen] = useState(false)
  return (
    <aside className={open ? 'dev-preview' : 'dev-preview closed'} aria-label="Design preview">
      <button type="button" className="dev-toggle secondary" onClick={() => setOpen(!open)} aria-expanded={open}>
        {open ? '✕ Hide' : '🎨 Preview pages'}
      </button>
      {open && (
        <>
          <strong>Design preview</strong>
          {PAGES.map((g) => (
            <div key={g.group}>
              <p>{g.group}</p>
              <ul>
                {g.items.map((item) => (
                  <li key={item.label}>
                    <a href={item.href}>{item.label}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </>
      )}
    </aside>
  )
}

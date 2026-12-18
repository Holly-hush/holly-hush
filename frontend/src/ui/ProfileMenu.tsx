import { useEffect, useRef, useState } from 'react'
import { session } from '../auth/session.ts'
import { BACKGROUNDS, backgroundOf, characterOf, CHARACTERS, defaultProfile, initialOf, loadProfile, roleHeadline, roleInfo, saveProfile, type Profile, type RoleInfo } from './profile.ts'
import './profile.css'

/** A round picture: the chosen character, or the first letter of the person's name, on a glowing disc. Decoration, so hidden from screen readers. */
export function Face({ profile, initial, size = 'small' }: { profile: Profile; initial: string; size?: 'small' | 'large' }) {
  const bg = backgroundOf(profile).color
  const character = characterOf(profile)
  return (
    <span className={`face face-${size}${character ? ' has-character' : ''}`} aria-hidden="true" style={{ background: `radial-gradient(circle at 35% 28%, ${bg}, #060c20 135%)` }}>
      {character ? character.glyph : initial}
    </span>
  )
}

/**
 * The profile button in the header. Opening it shows the person's own email, whether they host or were invited, a
 * way to pick a character and colour, and Sign out at the end. The choice is saved on this device only, so nobody
 * else sees it and nothing is sent. `loadRoles` reads only each group's role (from "my groups").
 */
export function ProfileMenu({
  onSignOut,
  loadRoles,
  openGroupId = null,
}: {
  onSignOut: () => void
  loadRoles?: () => Promise<{ groupId: string; role: 'HOST' | 'MEMBER' }[]>
  openGroupId?: string | null
}) {
  const email = session.email()
  const [open, setOpen] = useState(false)
  const [picking, setPicking] = useState(false)
  const [profile, setProfile] = useState<Profile>(() => (email ? loadProfile(email) : defaultProfile('')))
  const [saved, setSaved] = useState<'idle' | 'ok' | 'failed'>('idle')
  const [roles, setRoles] = useState<RoleInfo | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        button.current?.focus()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  // Each time the menu opens, ask which groups the person hosts and which they were invited to. A failure just hides the line.
  useEffect(() => {
    if (!open || !loadRoles) return
    let alive = true
    loadRoles().then(
      (groups) => alive && setRoles(roleInfo(groups, openGroupId)),
      () => alive && setRoles(null),
    )
    return () => {
      alive = false
    }
  }, [open, loadRoles, openGroupId])

  if (!email) return null
  const initial = initialOf(email)

  function choose(patch: Partial<Profile>) {
    const next = { ...profile, ...patch }
    setProfile(next)
    setSaved(saveProfile(email as string, next) ? 'ok' : 'failed')
  }

  return (
    <div className="profile" ref={box}>
      <button
        ref={button}
        type="button"
        className="hh-profile"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Your profile"
        onClick={() => setOpen((o) => !o)}
      >
        <Face profile={profile} initial={initial} />
      </button>
      {open && (
        <div className="profile-pop" role="dialog" aria-label="Your profile">
          <div className="profile-head">
            <Face profile={profile} initial={initial} size="large" />
            <div>
              <p className="profile-title">{roles ? roleHeadline(roles) : 'Your profile'}</p>
              <p className="profile-email">{email}</p>
            </div>
          </div>

          {roles && (
            <ul className="profile-roles" aria-label="Your roles">
              {roles.here && <li className="here">In this group: {roles.here === 'HOST' ? 'you are the host' : 'you are a guest'}</li>}
              <li>Hosting {roles.hosting} {roles.hosting === 1 ? 'group' : 'groups'}</li>
              <li>Invited to {roles.guest} {roles.guest === 1 ? 'group' : 'groups'}</li>
            </ul>
          )}

          <button type="button" className="profile-pick-toggle" aria-expanded={picking} onClick={() => setPicking((p) => !p)}>
            <span aria-hidden="true">✨</span> Pick my character
            <small>Who will you be this Christmas?</small>
          </button>

          {picking && (
            <div className="profile-picker">
              <div className="profile-grid" role="radiogroup" aria-label="Choose your character">
                {CHARACTERS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    role="radio"
                    aria-checked={profile.character === c.id}
                    aria-label={c.label}
                    title={c.label}
                    className={profile.character === c.id ? 'pick on' : 'pick'}
                    onClick={() => choose({ character: c.id })}
                  >
                    <span aria-hidden="true">{c.glyph}</span>
                  </button>
                ))}
              </div>
              {profile.character !== null && (
                <button type="button" className="profile-initial" onClick={() => choose({ character: null })}>
                  Back to my initial ({initial})
                </button>
              )}
              <p className="profile-label" id="profile-colours">Choose your glow</p>
              <div className="profile-swatches" role="radiogroup" aria-labelledby="profile-colours">
                {BACKGROUNDS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    role="radio"
                    aria-checked={profile.background === b.id}
                    aria-label={b.label}
                    title={b.label}
                    className={profile.background === b.id ? 'swatch on' : 'swatch'}
                    style={{ background: b.color }}
                    onClick={() => choose({ background: b.id })}
                  />
                ))}
              </div>
              <p className="profile-note" role="status">
                {saved === 'failed'
                  ? 'This browser would not save your choice, so it will reset when you leave.'
                  : saved === 'ok'
                    ? 'Saved on this device.'
                    : 'Kept on this device only. Nobody else sees it.'}
              </p>
            </div>
          )}

          <button type="button" className="profile-out" onClick={onSignOut}>
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}

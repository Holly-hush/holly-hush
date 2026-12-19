import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { session } from '../auth/session.ts'
import { BACKGROUNDS, backgroundOf, characterOf, CHARACTERS, defaultProfile, initialOf, loadProfile, markCharacterPicked, roleHeadline, roleInfo, saveProfile, type Profile, type RoleInfo } from './profile.ts'
import { PROFILE_CHANGED } from '../characterSync.ts'
import { CharacterArt, PeekSanta } from './Characters.tsx'
import './profile.css'

/** The glow colour of the ring (--g) and the body of the disc (--c), handed to the stylesheet as custom properties. */
const tint = (glow: string, color: string): CSSProperties => ({ ['--g' as string]: glow, ['--c' as string]: color })

const PeopleIcon = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false" className="role-icon">
    <g fill="currentColor">
      <circle cx="16" cy="10" r="4.6" />
      <path d="M7 27c0-5.5 4-9 9-9s9 3.5 9 9z" />
      <circle cx="6" cy="13" r="3" />
      <circle cx="26" cy="13" r="3" />
    </g>
  </svg>
)
const MailIcon = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false" className="role-icon">
    <rect x="4" y="8" width="24" height="17" rx="3" fill="currentColor" />
    <path d="M5 10l11 9 11-9" fill="none" stroke="#0b1430" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
const Sparkle = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false" className="toggle-spark">
    <path d="M16 1Q17.5 14.5 31 16Q17.5 17.5 16 31Q14.5 17.5 1 16Q14.5 14.5 16 1z" fill="currentColor" />
  </svg>
)
/** A gold star on a thread, hanging from the top right of the panel. */
const HangingStar = () => (
  <svg viewBox="0 0 40 78" aria-hidden="true" focusable="false" className="profile-star">
    <path d="M20 0v34" stroke="#e7c470" strokeWidth="1.2" />
    <path d="M20 31l4.6 9.4 10.4 1.500-7.500 7.300 1.800 10.300L20 54.500 10.700 59.500l1.800-10.300L5 41.900l10.400-1.500z" fill="url(#profile-gold)" stroke="#fff3c4" strokeWidth="0.8" strokeLinejoin="round" />
    <defs>
      <linearGradient id="profile-gold" x1="0" y1="0" x2="0.5" y2="1">
        <stop offset="0" stopColor="#fff3b0" />
        <stop offset="0.55" stopColor="#f2bd3c" />
        <stop offset="1" stopColor="#b7791a" />
      </linearGradient>
    </defs>
  </svg>
)
const TitleTree = () => (
  <svg viewBox="0 0 24 28" aria-hidden="true" focusable="false" className="title-tree">
    <path d="M12 1l1.6 3.200 3.500.5-2.500 2.500.6 3.500L12 9 8.800 10.700l.6-3.500L6.900 4.700l3.500-.5zM12 10l-6 8h12zM12 15l-8 9h16z" fill="currentColor" />
    <rect x="11" y="24" width="2" height="3" fill="currentColor" />
  </svg>
)

/** A round picture: the chosen character, or the first letter of the person's name, in a glass disc with a glowing ring. Decoration, so hidden from screen readers. */
export function Face({ profile, initial, size = 'small' }: { profile: Profile; initial: string; size?: 'small' | 'large' }) {
  const { glow, color } = backgroundOf(profile)
  const character = characterOf(profile)
  return (
    <span className={`face face-${size}${character ? ' has-character' : ''}`} aria-hidden="true" style={tint(glow, color)}>
      {character ? <CharacterArt id={character.id} eager /> : <b className="face-initial">{initial}</b>}
      <i className="face-gloss" />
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
      const target = e.target as Element
      // Switching the colour theme keeps the profile menu open, so it can be seen in both themes.
      if (target.closest?.('.theme-menu')) return
      if (box.current && !box.current.contains(target)) setOpen(false)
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
  const { glow, color } = backgroundOf(profile)

  function choose(patch: Partial<Profile>) {
    const next = { ...profile, ...patch }
    setProfile(next)
    setSaved(saveProfile(email as string, next) ? 'ok' : 'failed')
    if ('character' in patch) markCharacterPicked(email as string)
    // Any open group screen sends the new character to the server so the other members see it.
    window.dispatchEvent(new Event(PROFILE_CHANGED))
  }

  return (
    <div className="profile" ref={box}>
      <button
        ref={button}
        type="button"
        className="hh-profile"
        style={tint(glow, color)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Your profile"
        onClick={() => setOpen((o) => !o)}
      >
        <Face profile={profile} initial={initial} />
      </button>
      {open && (
        <div className="profile-pop" role="dialog" aria-label="Your profile" style={tint(glow, color)}>
          <HangingStar />
          <div className="profile-head">
            <Face profile={profile} initial={initial} size="large" />
            <div>
              <TitleTree />
              <p className="profile-title">{roles ? roleHeadline(roles) : 'Your profile'}</p>
              <p className="profile-email">{email}</p>
            </div>
          </div>

          {roles && (
            <>
              <ul className="profile-roles" aria-label="Your roles">
                <li>
                  <PeopleIcon /> Hosting {roles.hosting} {roles.hosting === 1 ? 'group' : 'groups'}
                </li>
                <li>
                  <MailIcon /> Invited to {roles.guest} {roles.guest === 1 ? 'group' : 'groups'}
                </li>
              </ul>
              {roles.here && <p className="profile-here">In this group: {roles.here === 'HOST' ? 'you are the host' : 'you are a guest'}</p>}
            </>
          )}

          <div className="profile-peek" aria-hidden="true">
            <PeekSanta />
          </div>
          <button type="button" className="profile-pick-toggle" aria-expanded={picking} onClick={() => setPicking((p) => !p)}>
            <Sparkle />
            <span className="pick-title">Pick my character</span>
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
                    <CharacterArt id={c.id} />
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
                    className={`swatch swatch-${b.id}${profile.background === b.id ? ' on' : ''}`}
                    style={tint(b.glow, b.color)}
                    onClick={() => choose({ background: b.id })}
                  />
                ))}
              </div>
              {saved !== 'idle' && (
                <p className="profile-note" role="status">
                  {saved === 'failed' ? 'This browser would not save your choice, so it will reset when you leave.' : 'Saved on this device.'}
                </p>
              )}
            </div>
          )}

          <button type="button" className="profile-out" onClick={onSignOut}>
            Sign out
          </button>
          <div className="profile-ground" aria-hidden="true" />
        </div>
      )}
    </div>
  )
}

import { useState } from 'react'
import { navigate } from '../router.ts'
import { Shell } from '../ui/Shell.tsx'
import { playgroundArt } from '../ui/art.ts'
import { Playground, type PlayScene } from './Playground.tsx'

/**
 * The playground for someone who is not signed in. It runs the real draw in the browser with made-up people, so it
 * needs no account and no backend, and it stores nothing. The header offers Sign in instead of Sign out, and the side
 * panel shows only the start page and the playground.
 */
export function PublicPlayground() {
  const [scene, setScene] = useState<PlayScene>('room')
  const art = playgroundArt(scene)
  return (
    <Shell route={{ name: 'playground' }} art={art.src} artRatio={art.ratio} artRock={art.rock} signedOut onSignOut={() => navigate('/signin')}>
      <Playground onScene={setScene} />
    </Shell>
  )
}

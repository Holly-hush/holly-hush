/**
 * The profile characters are pictures from the design (frontend/public/art/characters), one WebP per id. They are
 * decoration only: the buttons that show them carry the names, so the images have empty alt text.
 */
export const CHARACTER_PICTURE = (id: string) => `/art/characters/${id}.webp`

export function CharacterArt({ id, eager = false }: { id: string; eager?: boolean }) {
  return <img className="char-img" src={CHARACTER_PICTURE(id)} alt="" draggable={false} loading={eager ? 'eager' : 'lazy'} decoding="async" />
}

/** Santa leaning over the edge of the "Pick my character" button. */
export function PeekSanta() {
  return <img className="peek-img" src="/art/characters/peek-santa.webp" alt="" draggable={false} decoding="async" />
}

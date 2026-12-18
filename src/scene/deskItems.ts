/**
 * Things to find at the desk. Finding one pops an "i" marker over it; the marker opens a card.
 * Fill in `body` (a sentence about the object and why it matters to you) to replace the
 * placeholder. `kicker` (small label above the title) and `link` are optional too.
 */
export const PLACEHOLDER = 'A few words about this will go here soon.'

export type DeskItem = {
  title: string
  kicker?: string
  body?: string
  link?: { label: string; href: string } // e.g. the floppy disk could link to https://ascent-qoce.onrender.com
}

export const DESK_ITEMS: Record<string, DeskItem> = {
  ascent: { title: 'Floppy disk' },
  sentient: { title: 'Printout' },
  notes: { title: 'Course notes' },
  pencil: { title: 'Pencil' },
  acm: { title: 'ACM flyer' },
  acm_note: { title: 'ACM reminder' },
  glassbox: { title: 'GlassBox flyer' },
  gitpush: { title: 'git push note' },
  terps: { title: 'Mug' },
  photos: { title: 'Photos' },
  bonsai: { title: 'Bonsai' },
  birdie: { title: 'Shuttlecock' },
  lantern: { title: 'Lantern' },
  // the hidden one: water the bonsai three times
  bloom: { title: 'Blossoms' },
}

/** Which clickable item a mesh belongs to, from its model file and the names from the mesh up to the model root. */
export function itemIdFor(file: string, names: string[]): string | null {
  const has = (n: string) => names.includes(n)
  switch (file) {
    case 'desk_notes':
      if (has('deployment')) return 'sentient'
      if (has('acm_flyer')) return 'acm'
      if (has('reminder')) return 'acm_note'
      if (has('glassbox_flyer')) return 'glassbox'
      if (has('pencil')) return 'pencil'
      return 'notes' // course_notes
    case 'sticky':
      return 'gitpush'
    case 'mug':
      return 'terps'
    case 'ascent':
    case 'photos':
    case 'bonsai':
    case 'birdie':
    case 'lantern':
      return file
    default:
      return null // mouse, desk, computer, island
  }
}

/**
 * Things on the desk you can click at the desk stage. For now each card just names the object.
 * Add `kicker` (small label above), `body` (a sentence or two) and/or `link` to any entry
 * and the card will show them.
 */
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
  // the lamp is a light switch, not a card: see LAMP in World.tsx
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

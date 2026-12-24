/**
 * Things to find at the desk. Finding one pops an "i" marker over it; the marker opens a card.
 * Fill in `body` (a sentence about the object and why it matters to you) to replace the
 * placeholder. `kicker` (small label above the title) and `link` are optional too.
 */
export const PLACEHOLDER = 'A few words about this will go here soon.'

import type { AppId } from '../desktop/types'

export type DeskItem = {
  title: string
  kicker?: string
  body?: string
  link?: { label: string; href: string } // e.g. the floppy disk could link to https://ascent-qoce.onrender.com
  /** a button that flies to the computer and opens this window (scrolled to `entry`, if given) */
  goto?: { label: string; app: AppId; entry?: string }
}

export const DESK_ITEMS: Record<string, DeskItem> = {
  ascent: {
    title: 'Floppy disk',
    body: 'Ascent, my AI-powered daily planner. You finish a task by snapping a photo, which has been helping me stay accountable!',
    goto: { label: 'Find out more about it', app: 'projects', entry: 'Ascent' },
  },
  sentient: {
    title: 'Printout',
    body: 'Notes from my internship at Sentient. Want to know more?',
    goto: { label: 'See my experience', app: 'experience' },
  },
  notes: { title: 'Course notes', body: 'My UMD CS notes! I just finished up our C course, so I’m glad to be free();' },
  pencil: { title: 'Pencil', body: 'I love jotting things down/journalling before any task.' },
  acm: {
    title: 'ACM flyer',
    body: 'I run operations for ACM at UMD. Curious?',
    goto: { label: 'Learn more', app: 'leadership' },
  },
  glassbox: {
    title: 'GlassBox flyer',
    body: 'We helped a local padel club find out which of their campus flyers actually bring people in.',
    goto: { label: 'Find out more about it', app: 'projects', entry: 'GlassBox Padel (Project LIFT)' },
  },
  gitpush: { title: 'git push note', body: 'A small reminder…' },
  terps: { title: 'Mug', body: 'Go Terps! I also love coffee.' },
  photos: { title: 'Photos', body: 'Some photos with my friends and family.' },
  bonsai: { title: 'Bonsai', body: 'Bonsais have always been my favorite plant. Try watering it a few more times.' },
  birdie: {
    title: 'Shuttlecock',
    body: 'I’ve played and loved competitive badminton for around 5 years now, and I’m happy to be on the UMD Competitive Badminton Team!',
  },
  lantern: { title: 'Lantern', body: 'I really love all kinds of unique lamps and mood lighting, like this one here.' },
  // the hidden one: water the bonsai three times
  bloom: { title: 'Blossoms', body: 'Thanks! 🌸' },
}

/** Which clickable item a mesh belongs to, from its model file and the names from the mesh up to the model root. */
export function itemIdFor(file: string, names: string[]): string | null {
  const has = (n: string) => names.includes(n)
  switch (file) {
    case 'desk_notes':
      if (has('deployment')) return 'sentient'
      if (has('acm_flyer')) return 'acm'
      if (has('reminder')) return null // the ACM reminder is just decoration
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

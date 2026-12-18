export type AppId =
  | 'about'
  | 'experience'
  | 'projects'
  | 'leadership'
  | 'skills'
  | 'education'
  | 'contact'
  | 'minesweeper'
  | 'paint'

/** The desktop is a fixed 800x600 "screen" that is scaled to fit its container. */
export const DESK = { W: 800, H: 600, TASKBAR: 28 } as const

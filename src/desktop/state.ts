import { DESK, type AppId } from './types'

export type Win = {
  id: AppId
  x: number
  y: number
  w: number
  h: number
  z: number
  min: boolean
  max: boolean
}
export type State = { wins: Win[]; zTop: number; active: AppId | null }
export type Action =
  | { type: 'open'; app: AppId; w: number; h: number }
  | { type: 'close'; id: AppId }
  | { type: 'focus'; id: AppId }
  | { type: 'minimize'; id: AppId }
  | { type: 'toggleMax'; id: AppId }
  | { type: 'move'; id: AppId; x: number; y: number }
  | { type: 'resize'; id: AppId; w: number; h: number }

export const initialState: State = { wins: [], zTop: 10, active: null }

const topVisible = (wins: Win[]): AppId | null => {
  const v = wins.filter((w) => !w.min).sort((a, b) => b.z - a.z)[0]
  return v ? v.id : null
}

export function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'open': {
      const z = s.zTop + 1
      if (s.wins.some((w) => w.id === a.app))
        return { ...s, zTop: z, active: a.app, wins: s.wins.map((w) => (w.id === a.app ? { ...w, min: false, z } : w)) }
      const n = s.wins.length % 5
      const x = Math.max(0, Math.min(DESK.W - a.w - 8, 190 + n * 24))
      const y = Math.max(0, Math.min(DESK.H - DESK.TASKBAR - a.h - 4, 20 + n * 26))
      return { ...s, zTop: z, active: a.app, wins: [...s.wins, { id: a.app, x, y, w: a.w, h: a.h, z, min: false, max: false }] }
    }
    case 'close': {
      const wins = s.wins.filter((w) => w.id !== a.id)
      return { ...s, wins, active: s.active === a.id ? topVisible(wins) : s.active }
    }
    case 'focus': {
      const z = s.zTop + 1
      return { ...s, zTop: z, active: a.id, wins: s.wins.map((w) => (w.id === a.id ? { ...w, min: false, z } : w)) }
    }
    case 'minimize': {
      const wins = s.wins.map((w) => (w.id === a.id ? { ...w, min: true } : w))
      return { ...s, wins, active: s.active === a.id ? topVisible(wins) : s.active }
    }
    case 'toggleMax':
      return { ...s, wins: s.wins.map((w) => (w.id === a.id ? { ...w, max: !w.max } : w)) }
    case 'move':
      return {
        ...s,
        wins: s.wins.map((w) =>
          w.id === a.id
            ? {
                ...w,
                x: Math.max(-(w.w - 80), Math.min(DESK.W - 80, a.x)),
                y: Math.max(0, Math.min(DESK.H - DESK.TASKBAR - 24, a.y)),
              }
            : w,
        ),
      }
    case 'resize':
      return {
        ...s,
        wins: s.wins.map((w) => (w.id === a.id ? { ...w, w: Math.max(190, a.w), h: Math.max(120, a.h) } : w)),
      }
  }
}

// Tracks the things a visitor has found (clickable objects, hidden surprises).
// "Registered" things are what exists in this build (e.g. photos only exist if photos.glb is shipped),
// so the total is always reachable. What you have found is remembered between visits.
import { sfx } from './audio'

const KEY = 'found-v1'
const registered = new Set<string>()
const found = new Set<string>(
  (() => {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]
    } catch {
      return []
    }
  })(),
)
const listeners = new Set<() => void>()
export type FoundSnapshot = { found: number; total: number; lastFoundAt: number; ids: ReadonlySet<string> }
let snapshot: FoundSnapshot = { found: 0, total: 0, lastFoundAt: 0, ids: new Set() }

function recompute(newlyFound: boolean) {
  let n = 0
  registered.forEach((id) => found.has(id) && n++)
  snapshot = { found: n, total: registered.size, lastFoundAt: newlyFound ? Date.now() : snapshot.lastFoundAt, ids: new Set(found) }
  listeners.forEach((f) => f())
}

export function register(id: string) {
  if (registered.has(id)) return
  registered.add(id)
  recompute(false)
}

/** Call whenever the visitor discovers something. Safe to call repeatedly; true only the first time. */
export function markFound(id: string): boolean {
  if (!registered.has(id) || found.has(id)) return false
  found.add(id)
  try {
    localStorage.setItem(KEY, JSON.stringify([...found]))
  } catch {
    /* private mode: fine */
  }
  recompute(true)
  if (snapshot.found === snapshot.total) sfx.complete()
  else sfx.found()
  return true
}

export const subscribeFound = (fn: () => void) => {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
export const getFound = () => snapshot

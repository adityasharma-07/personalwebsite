// Tiny synthesized "system sounds". Nothing plays until the visitor has interacted
// with the page (browsers block audio before that), and a mute toggle is always available.
let ctx: AudioContext | null = null
let muted = false
const listeners = new Set<() => void>()

export function unlock() {
  if (ctx) return
  const AC =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  if (!AC) return
  ctx = new AC()
  void ctx.resume()
}

export const subscribeMute = (fn: () => void) => {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
export const getMuted = () => muted
export function setMuted(m: boolean) {
  muted = m
  listeners.forEach((f) => f())
}

function tone(freq: number, start: number, dur: number, type: OscillatorType, vol: number) {
  if (!ctx || muted) return
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = type
  o.frequency.value = freq
  const t = ctx.currentTime + start
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(vol, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(ctx.destination)
  o.start(t)
  o.stop(t + dur + 0.05)
}

export const sfx = {
  click: () => tone(1200, 0, 0.04, 'square', 0.02),
  open: () => {
    tone(520, 0, 0.07, 'triangle', 0.05)
    tone(780, 0.06, 0.09, 'triangle', 0.05)
  },
  close: () => {
    tone(780, 0, 0.07, 'triangle', 0.05)
    tone(520, 0.06, 0.09, 'triangle', 0.05)
  },
  error: () => {
    tone(220, 0, 0.18, 'square', 0.035)
    tone(165, 0.16, 0.26, 'square', 0.035)
  },
  // an original gentle startup chime
  startup: () => {
    const notes: [number, number][] = [
      [392, 0],
      [523.25, 0.2],
      [659.25, 0.4],
      [783.99, 0.6],
      [1046.5, 0.88],
    ]
    notes.forEach(([f, t]) => tone(f, t, 1.1, 'sine', 0.05))
    tone(261.63, 0, 2.0, 'triangle', 0.03)
    tone(329.63, 0, 2.0, 'triangle', 0.025)
  },
}

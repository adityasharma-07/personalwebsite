// Shared sound engine. Everything is synthesized with the Web Audio API (no audio files).
// Nothing plays until the visitor has interacted with the page (browsers block it before that),
// and a mute toggle is always available. All volumes are tunable in the section below.

// ---- Tunables ---------------------------------------------------------------
const MASTER = 0.6 // overall volume, 0–1
const PULL_FADE_IN = 0.09 // seconds
const PULL_FADE_OUT = 0.6 // seconds
const PAD_VOL = 0.02 // per-voice level of the dusk pad
const WIND_VOL = 0.05
const CRICKET_VOL = 0.0065
const AMBIENCE_FADE_IN = 3 // seconds
const PULL_STAR_VOL = 0.3 // the sampled "ding" when the constellation lines reach you
/** ambience level at each camera stage: sky, desk, screen */
const STAGE_LEVEL = [1, 0.75, 0.3]
// -----------------------------------------------------------------------------

let ctx: AudioContext | null = null
let master: GainNode | null = null
let ambBus: GainNode | null = null
let noise: AudioBuffer | null = null
let pullBuf: AudioBuffer | null = null
let pullPending: Promise<AudioBuffer | null> | null = null
// start downloading the ding as soon as the page loads; it is decoded once audio unlocks
const pullData: Promise<ArrayBuffer | null> = fetch('/sounds/pull-star.m4a')
  .then((r) => (r.ok ? r.arrayBuffer() : null))
  .catch(() => null)
let stageLevel = STAGE_LEVEL[0]
// Sound starts off on every visit; the visitor can switch it on with the speaker button.
let muted = true
const listeners = new Set<() => void>()

export function unlock() {
  if (!ctx) {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    ctx = new AC()
    master = ctx.createGain()
    master.gain.value = muted ? 0 : MASTER
    master.connect(ctx.destination)
    ambBus = ctx.createGain()
    ambBus.gain.value = 0
    ambBus.connect(master)
    noise = makeNoise(ctx)
    startAmbience()
    const c = ctx
    pullPending = pullData
      .then((b) => (b ? c.decodeAudioData(b) : null))
      .then((buf) => (pullBuf = buf))
      .catch(() => null) // falls back to the synthesized version
    document.addEventListener('visibilitychange', () => {
      if (!ctx) return
      if (document.hidden) void ctx.suspend()
      else void ctx.resume()
    })
  }
  if (ctx.state === 'suspended' && !document.hidden) void ctx.resume()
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
  if (ctx && master) master.gain.setTargetAtTime(m ? 0 : MASTER, ctx.currentTime, 0.25) // gentle fade when muting
  listeners.forEach((f) => f())
}

/** quieten the night ambience as the camera gets closer to the screen */
export function setStageAudio(stage: number) {
  stageLevel = STAGE_LEVEL[Math.max(0, Math.min(STAGE_LEVEL.length - 1, stage))]
  if (ctx && ambBus) ambBus.gain.setTargetAtTime(stageLevel, ctx.currentTime, 0.6)
}

function makeNoise(c: AudioContext) {
  const len = c.sampleRate * 2
  const buf = c.createBuffer(1, len, c.sampleRate)
  const d = buf.getChannelData(0)
  let last = 0
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1
    last = (last + 0.02 * white) / 1.02 // brown-ish: soft, rumbly
    d[i] = last * 3.5
  }
  return buf
}

// ---- building blocks ---------------------------------------------------------
function tone(freq: number, start: number, dur: number, type: OscillatorType, vol: number, dest?: AudioNode) {
  if (!ctx || !master || muted) return
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = type
  o.frequency.value = freq
  const t = ctx.currentTime + start
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(vol, t + 0.02)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(dest ?? master)
  o.start(t)
  o.stop(t + dur + 0.05)
}

/** a soft glassy chime: a sine plus a quiet inharmonic overtone */
function bell(freq: number, start: number, dur: number, vol: number) {
  tone(freq, start, dur, 'sine', vol)
  tone(freq * 2.76, start, dur * 0.45, 'sine', vol * 0.22)
}

/** a sine whose pitch glides between two frequencies */
function glide(f0: number, f1: number, dur: number, vol: number, start = 0) {
  if (!ctx || !master || muted) return
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  const t = ctx.currentTime + start
  o.type = 'sine'
  o.frequency.setValueAtTime(f0, t)
  o.frequency.exponentialRampToValueAtTime(f1, t + dur)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(vol, t + dur * 0.25)
  g.gain.linearRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(master)
  o.start(t)
  o.stop(t + dur + 0.05)
}

/** filtered noise sweeping between two frequencies: whooshes and swirls */
function sweep(f0: number, f1: number, dur: number, vol: number, q = 1.2, start = 0) {
  if (!ctx || !master || !noise || muted) return
  const src = ctx.createBufferSource()
  src.buffer = noise
  const f = ctx.createBiquadFilter()
  f.type = 'bandpass'
  f.Q.value = q
  const g = ctx.createGain()
  const t = ctx.currentTime + start
  f.frequency.setValueAtTime(f0, t)
  f.frequency.exponentialRampToValueAtTime(f1, t + dur)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(vol, t + dur * 0.35)
  g.gain.linearRampToValueAtTime(0.0001, t + dur)
  src.connect(f).connect(g).connect(master)
  src.start(t)
  src.stop(t + dur + 0.05)
}

// ---- ambient bed: dusk pad, wind and crickets --------------------------------
let ambienceOn = false
function startAmbience() {
  if (!ctx || !ambBus || !noise || ambienceOn) return
  ambienceOn = true
  const c = ctx
  const t0 = c.currentTime
  ambBus.gain.setValueAtTime(0, t0)
  ambBus.gain.linearRampToValueAtTime(stageLevel, t0 + AMBIENCE_FADE_IN)

  // pad: a warm, open chord (A2 E3 G3 B3) that slowly breathes
  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 780
  lp.connect(ambBus)
  ;[110, 164.81, 196, 246.94].forEach((freq, i) => {
    ;(['sine', 'triangle'] as OscillatorType[]).forEach((type, j) => {
      const o = c.createOscillator()
      o.type = type
      o.frequency.value = freq
      o.detune.value = (j ? 1 : -1) * (4 + i * 1.5)
      const g = c.createGain()
      g.gain.value = type === 'sine' ? PAD_VOL : PAD_VOL * 0.4
      const lfo = c.createOscillator()
      lfo.frequency.value = 0.045 + i * 0.021 + j * 0.013
      const lfoAmt = c.createGain()
      lfoAmt.gain.value = PAD_VOL * 0.7
      lfo.connect(lfoAmt).connect(g.gain)
      o.connect(g).connect(lp)
      o.start()
      lfo.start()
    })
  })

  // wind: slow-moving band of brown noise
  const wind = c.createBufferSource()
  wind.buffer = noise
  wind.loop = true
  const wf = c.createBiquadFilter()
  wf.type = 'bandpass'
  wf.frequency.value = 340
  wf.Q.value = 0.7
  const wg = c.createGain()
  wg.gain.value = WIND_VOL
  const wl = c.createOscillator()
  wl.frequency.value = 0.07
  const wla = c.createGain()
  wla.gain.value = 140
  wl.connect(wla).connect(wf.frequency)
  const wl2 = c.createOscillator()
  wl2.frequency.value = 0.11
  const wl2a = c.createGain()
  wl2a.gain.value = WIND_VOL * 0.6
  wl2.connect(wl2a).connect(wg.gain)
  wind.connect(wf).connect(wg).connect(ambBus)
  wind.start()
  wl.start()
  wl2.start()

  // crickets: a few quiet, high triple-chirps at irregular intervals
  ;[4300, 4700, 5100].forEach((pitch, i) => {
    const chirp = () => {
      if (ctx && !muted && !document.hidden && stageLevel > 0.5) {
        const p = pitch * (0.985 + Math.random() * 0.03)
        for (let k = 0; k < 3; k++) tone(p, k * 0.06, 0.035, 'sine', CRICKET_VOL, ambBus!)
      }
      setTimeout(chirp, 1100 + Math.random() * 2600)
    }
    setTimeout(chirp, 1500 + i * 900 + Math.random() * 1200)
  })
}

// ---- one-shot sounds ----------------------------------------------------------
const SPARKLE = [1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093, 2637] // C6 D6 E6 G6 A6 C7 E7

function pullSynth() {
  glide(380, 2400, 0.62, 0.016)
  sweep(700, 5200, 0.6, 0.04, 1.4)
  SPARKLE.forEach((f, i) => bell(f, 0.04 + i * 0.075, 0.45, 0.034))
  bell(1318.51, 0.62, 1.1, 0.04)
  bell(1975.53, 0.62, 1.1, 0.03)
  bell(2637, 0.64, 1.2, 0.024)
}

export const sfx = {
  // desktop "system sounds"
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

  /** the lines reaching for your cursor: the sampled chime, or a synthesized stand-in */
  pull: () => {
    const play = (buf: AudioBuffer) => {
      if (!ctx || !master || muted) return
      const src = ctx.createBufferSource()
      const g = ctx.createGain()
      src.buffer = buf
      const t = ctx.currentTime
      const end = t + buf.duration
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(PULL_STAR_VOL, t + PULL_FADE_IN)
      g.gain.setValueAtTime(PULL_STAR_VOL, end - PULL_FADE_OUT)
      g.gain.linearRampToValueAtTime(0, end)
      src.connect(g).connect(master)
      src.start()
    }
    if (pullBuf) play(pullBuf)
    else if (pullPending) void pullPending.then((buf) => (buf ? play(buf) : pullSynth()))
    else pullSynth()
  },
  /** camera flight: a soft rush of air that rises going in and falls going out */
  whoosh: (forward: boolean) => {
    sweep(forward ? 300 : 2400, forward ? 2400 : 300, 0.9, 0.06, 0.9)
    glide(forward ? 110 : 190, forward ? 190 : 110, 0.9, 0.02)
  },
  hover: () => tone(1900, 0, 0.05, 'sine', 0.012),
  /** a pull-chain lamp switch: a crisp click, then a warm glow up or a soft settle down */
  lamp: (on: boolean) => {
    tone(2400, 0, 0.012, 'square', 0.03)
    tone(on ? 1500 : 1000, 0.012, 0.03, 'square', 0.02)
    if (on) {
      bell(1046.5, 0.06, 0.6, 0.02)
      bell(1568, 0.11, 0.7, 0.014)
    } else {
      tone(330, 0.04, 0.16, 'triangle', 0.025)
    }
  },
  linkClick: () => {
    bell(1046.5, 0, 0.5, 0.04)
    bell(1568, 0.07, 0.6, 0.035)
  },
  select: () => {
    tone(587, 0, 0.12, 'triangle', 0.04)
    bell(1175, 0.03, 0.5, 0.02)
  },
  deselect: () => tone(440, 0, 0.09, 'triangle', 0.03),
  /** a new thing found: a tiny rising twinkle */
  found: () => {
    // a bright, bouncy "i point" chime (our own, in the spirit of holiday-resort games):
    // an airy swoosh up, a quick run of chimes, then a sparkle tail
    sweep(700, 3600, 0.3, 0.022, 1.4)
    ;[1046.5, 1318.51, 1568, 2093].forEach((f, i) => bell(f, 0.06 + i * 0.065, 0.45, 0.03))
    bell(2637, 0.34, 0.9, 0.028)
    ;[3135.96, 3951.07, 3135.96].forEach((f, i) => bell(f, 0.46 + i * 0.07, 0.35, 0.009))
    sweep(1800, 900, 0.22, 0.012, 1.2, 0.2) // the card sliding in
  },
  /** looking at an i point again: a short two-note blip */
  ipoint: () => {
    sweep(900, 2600, 0.2, 0.016, 1.4)
    bell(1568, 0.04, 0.3, 0.028)
    bell(2093, 0.11, 0.35, 0.024)
    bell(2637, 0.18, 0.55, 0.02)
    sweep(1800, 900, 0.22, 0.01, 1.2, 0.16)
  },
  /** the i point and card fading away */
  iclose: () => {
    bell(1568, 0, 0.3, 0.012)
    bell(1046.5, 0.07, 0.4, 0.01)
    sweep(1600, 600, 0.35, 0.01, 1.2)
  },
  /** everything found: a little fanfare of chimes */
  complete: () => {
    ;[1046.5, 1318.51, 1568, 2093, 2637].forEach((f, i) => bell(f, i * 0.11, 1.1, 0.04))
    bell(523.25, 0, 1.6, 0.03)
  },
  /** the birdie flicks up off the desk */
  flick: () => {
    sweep(500, 3200, 0.35, 0.05, 1.1)
    glide(700, 1500, 0.25, 0.012)
  },
  /** the birdie lands */
  tap: () => {
    tone(210, 0, 0.07, 'triangle', 0.045)
    tone(1400, 0, 0.03, 'sine', 0.012)
  },
  /** pouring water: a soft hiss with a few drips */
  water: () => {
    sweep(2200, 4200, 1.3, 0.035, 0.8)
    for (let i = 0; i < 7; i++) glide(1500 + Math.random() * 900, 700 + Math.random() * 400, 0.12, 0.012, 0.4 + i * 0.14 + Math.random() * 0.08)
  },
  /** the bonsai grows a little */
  grow: () => {
    bell(587.33, 0, 0.7, 0.03)
    bell(880, 0.1, 0.8, 0.026)
    glide(300, 600, 0.4, 0.01)
  },
  /** the bonsai blossoms: a shimmering run of chimes */
  bloom: () => {
    ;[1318.51, 1568, 1760, 2093, 2349.32, 2637, 3136].forEach((f, i) => bell(f, i * 0.07, 0.9, 0.026))
    sweep(1200, 6000, 0.9, 0.025, 1.5)
  },
  /** a faint sparkle-streak for a shooting star */
  meteor: () => glide(3200, 1100, 0.55, 0.006),
}

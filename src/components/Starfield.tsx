import { useEffect, useRef } from 'react'
import { sfx, unlock } from '../audio'

export type StarLink = {
  id: string
  label: string
  href: string
  /** position as a fraction of the viewport (0–1) */
  x: number
  y: number
  external?: boolean
}

// ---- Tunables -------------------------------------------------------------
const STAR_DENSITY = 1 / 3400 // stars per CSS pixel of screen area
const SECTORS = 10 // one line per angular sector around the cursor
const MIN_DIST = 140 // px, nearest star a line may come from
const MAX_DIST_FRAC = 0.62 // fraction of the shorter screen side
const GROW_MS = 520 // time for a line to shoot from its star to the cursor
const STAGGER_MS = 220 // random start offset between lines
const MIN_SHOW_MS = 250 // a quick tap still shows the lines for at least this long
const FADE_MS = 900 // fade-out time after you let go
// Keep the constellation a quiet background detail, not the main attraction
const LINE_ALPHA_FAR = 0.05 // line opacity at the star end
const LINE_ALPHA_NEAR = 0.3 // line opacity at the cursor end
const GLOW_STRENGTH = 0.4 // multiplier for glows tied to the lines
// ----------------------------------------------------------------------------

type Star = {
  x: number // 0–1
  y: number
  r: number
  base: number
  speed: number
  phase: number
  depth: number // 0–1, for parallax and drift
  tint: string
}

type Line = { star: number; delay: number }
// cx/cy follow the pointer while it is held; releasedAt is set when it lets go
type Burst = { t0: number; cx: number; cy: number; lines: Line[]; releasedAt: number | null }

const TINTS = ['255,255,255', '222,232,255', '255,240,222']
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)

function makeGlowSprite() {
  const s = 64
  const c = document.createElement('canvas')
  c.width = c.height = s
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.18, 'rgba(235,240,255,0.55)')
  grad.addColorStop(0.5, 'rgba(200,215,255,0.12)')
  grad.addColorStop(1, 'rgba(200,215,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, s, s)
  return c
}

export default function Starfield({
  links,
  hoveredRef,
  interactiveRef,
  ignoreRef,
}: {
  links: StarLink[]
  hoveredRef: React.MutableRefObject<string | null>
  /** false while the camera is flying in, so the constellation stays out of the way */
  interactiveRef?: React.MutableRefObject<boolean>
  /** return true to skip a press (e.g. it landed on the 3D island) */
  ignoreRef?: React.MutableRefObject<(e: PointerEvent) => boolean>
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    const glow = makeGlowSprite()
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let w = 0
    let h = 0
    let dpr = 1
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
    }
    resize()
    window.addEventListener('resize', resize)

    // --- stars ---
    const count = Math.round(w * h * STAR_DENSITY)
    const stars: Star[] = Array.from({ length: count }, () => {
      const big = Math.random() < 0.04
      return {
        x: Math.random(),
        y: Math.random(),
        r: big ? 1.1 + Math.random() * 0.6 : 0.3 + Math.random() * 0.7,
        base: big ? 0.7 + Math.random() * 0.25 : 0.2 + Math.random() * 0.55,
        speed: 0.4 + Math.random() * 1.6,
        phase: Math.random() * Math.PI * 2,
        depth: 0.2 + Math.random() * 0.8,
        tint: TINTS[Math.floor(Math.random() * TINTS.length)],
      }
    })

    // --- pointer parallax (smoothed) ---
    let mx = 0.5
    let my = 0.5
    let sx = 0.5
    let sy = 0.5
    let held: Burst | null = null // the constellation currently attached to the pointer
    const onMove = (e: PointerEvent) => {
      mx = e.clientX / w
      my = e.clientY / h
      if (held) {
        held.cx = e.clientX
        held.cy = e.clientY
      }
    }
    window.addEventListener('pointermove', onMove)

    // --- constellation bursts ---
    const bursts: Burst[] = []
    const starPos = (s: Star, t: number) => {
      const drift = reduceMotion ? 0 : t * 0.004 * s.depth
      const x = (((s.x + drift) % 1) + 1) % 1
      return {
        x: x * w + (sx - 0.5) * -26 * s.depth,
        y: s.y * h + (sy - 0.5) * -16 * s.depth,
      }
    }

    const spawnBurst = (cx: number, cy: number, now: number) => {
      const t = now / 1000
      const maxDist = Math.min(w, h) * MAX_DIST_FRAC
      const buckets: number[][] = Array.from({ length: SECTORS }, () => [])
      stars.forEach((s, i) => {
        if (s.r < 0.55) return // favour the brighter stars
        const p = starPos(s, t)
        const dx = p.x - cx
        const dy = p.y - cy
        const d = Math.hypot(dx, dy)
        if (d < MIN_DIST || d > maxDist) return
        const a = (Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2)
        buckets[Math.min(SECTORS - 1, Math.floor(a * SECTORS))].push(i)
      })
      const lines: Line[] = []
      buckets.forEach((b) => {
        if (!b.length) return
        lines.push({ star: b[Math.floor(Math.random() * b.length)], delay: Math.random() * STAGGER_MS })
      })
      const burst: Burst = { t0: now, cx, cy, lines, releasedAt: null }
      bursts.push(burst)
      if (bursts.length > 6) bursts.shift()
      return burst
    }

    const release = () => {
      if (held) {
        held.releasedAt = performance.now()
      }
      held = null
    }
    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest('a, button')) return
      if (interactiveRef && !interactiveRef.current) return
      if (ignoreRef?.current(e)) return
      release()
      held = spawnBurst(e.clientX, e.clientY, performance.now())
      unlock()
      sfx.pull()
    }
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', release)
    window.addEventListener('blur', release)

    // --- shooting stars ---
    let meteor: { x: number; y: number; vx: number; vy: number; t0: number; life: number } | null = null
    let nextMeteorAt = 0

    // --- render loop ---
    let raf = 0
    const frame = (now: number) => {
      const t = now / 1000
      sx += (mx - sx) * 0.04
      sy += (my - sy) * 0.04

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)

      // which stars are currently "lit" by a constellation
      const lit = new Map<number, number>()

      for (let bi = bursts.length - 1; bi >= 0; bi--) {
        const b = bursts[bi]
        const age = now - b.t0
        // lines stay fully lit while held; fading starts after release
        const fadeStart =
          b.releasedAt === null ? Infinity : Math.max(b.releasedAt, b.t0 + GROW_MS + STAGGER_MS + MIN_SHOW_MS)
        if (now - fadeStart > FADE_MS) {
          bursts.splice(bi, 1)
          continue
        }
        const fade = now < fadeStart ? 1 : Math.max(0, 1 - (now - fadeStart) / FADE_MS)
        let arrived = 0
        const all = [
          ...b.lines.map((l) => ({ ...starPos(stars[l.star], t), delay: l.delay, star: l.star })),
          ...links.map((l) => ({ x: l.x * w, y: l.y * h, delay: STAGGER_MS * 0.5, star: -1 })),
        ]
        for (const l of all) {
          const p = easeOut(Math.min(1, Math.max(0, (age - l.delay) / GROW_MS)))
          if (p <= 0) continue
          if (p >= 1) arrived++
          const hx = l.x + (b.cx - l.x) * p
          const hy = l.y + (b.cy - l.y) * p
          const g = ctx.createLinearGradient(l.x, l.y, hx, hy)
          g.addColorStop(0, `rgba(210,220,255,${LINE_ALPHA_FAR * fade})`)
          g.addColorStop(1, `rgba(210,220,255,${LINE_ALPHA_NEAR * fade})`)
          ctx.strokeStyle = g
          ctx.lineWidth = 1
          ctx.beginPath()
          ctx.moveTo(l.x, l.y)
          ctx.lineTo(hx, hy)
          ctx.stroke()
          if (l.star >= 0) lit.set(l.star, Math.max(lit.get(l.star) ?? 0, fade * p))
          else {
            // link stars flare while a line is attached
            ctx.globalAlpha = 0.5 * GLOW_STRENGTH * fade * p
            ctx.drawImage(glow, l.x - 34, l.y - 34, 68, 68)
            ctx.globalAlpha = 1
          }
        }
        // a soft flash where the lines meet the cursor
        const meet = Math.min(1, arrived / Math.max(1, all.length))
        if (meet > 0) {
          const pulse = 1 + 0.1 * Math.sin(age / 140)
          ctx.globalAlpha = Math.min(1, 0.7 * GLOW_STRENGTH * fade * meet)
          const size = (8 + 8 * meet) * pulse
          ctx.drawImage(glow, b.cx - size, b.cy - size, size * 2, size * 2)
          ctx.globalAlpha = 1
        }
      }

      // regular stars
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i]
        const p = starPos(s, t)
        const tw = reduceMotion ? 1 : 0.65 + 0.35 * Math.sin(t * s.speed + s.phase)
        const boost = lit.get(i) ?? 0
        const alpha = Math.min(1, s.base * tw + boost * 0.6 * GLOW_STRENGTH)
        ctx.fillStyle = `rgba(${s.tint},${alpha})`
        ctx.beginPath()
        ctx.arc(p.x, p.y, s.r + boost * 0.9 * GLOW_STRENGTH, 0, Math.PI * 2)
        ctx.fill()
        if (s.r > 1.1 || boost > 0.05) {
          const gs = (s.r + boost * 1.6 * GLOW_STRENGTH) * 7
          ctx.globalAlpha = alpha * (0.2 + boost * 0.35 * GLOW_STRENGTH)
          ctx.drawImage(glow, p.x - gs, p.y - gs, gs * 2, gs * 2)
          ctx.globalAlpha = 1
        }
      }

      // an occasional shooting star
      if (!reduceMotion) {
        if (nextMeteorAt === 0) nextMeteorAt = now + 3500
        if (!meteor && now > nextMeteorAt) {
          const dirX = Math.random() < 0.5 ? 1 : -1
          const ang = (14 + Math.random() * 22) * (Math.PI / 180)
          const speed = 650 + Math.random() * 350
          meteor = {
            x: w * (dirX > 0 ? Math.random() * 0.55 : 0.45 + Math.random() * 0.55),
            y: h * (0.04 + Math.random() * 0.5),
            vx: Math.cos(ang) * speed * dirX,
            vy: Math.sin(ang) * speed,
            t0: now,
            life: 700 + Math.random() * 500,
          }
          sfx.meteor()
        }
        if (meteor) {
          const age = now - meteor.t0
          if (age > meteor.life) {
            meteor = null
            nextMeteorAt = now + 7000 + Math.random() * 10000
          } else {
            const k = age / meteor.life
            const env = Math.sin(Math.PI * k) // fade in and out
            const hx = meteor.x + (meteor.vx * age) / 1000
            const hy = meteor.y + (meteor.vy * age) / 1000
            const tail = 0.16 // seconds of trail
            const tx = hx - meteor.vx * tail
            const ty = hy - meteor.vy * tail
            const g = ctx.createLinearGradient(tx, ty, hx, hy)
            g.addColorStop(0, 'rgba(210,222,255,0)')
            g.addColorStop(1, `rgba(235,242,255,${0.85 * env})`)
            ctx.strokeStyle = g
            ctx.lineWidth = 1.4
            ctx.lineCap = 'round'
            ctx.beginPath()
            ctx.moveTo(tx, ty)
            ctx.lineTo(hx, hy)
            ctx.stroke()
            ctx.globalAlpha = 0.7 * env
            ctx.drawImage(glow, hx - 9, hy - 9, 18, 18)
            ctx.globalAlpha = 1
          }
        }
      }

      // link stars: bigger, brighter, gently pulsing
      for (const l of links) {
        const x = l.x * w
        const y = l.y * h
        const hovered = hoveredRef.current === l.id
        const pulse = reduceMotion ? 1 : 0.8 + 0.2 * Math.sin(t * 1.6 + l.x * 10)
        // soft halo behind the logo (the logo itself is a DOM icon, see Sky.tsx)
        const gs = hovered ? 60 : 44 * pulse
        ctx.globalAlpha = hovered ? 0.85 : 0.4 * pulse
        ctx.drawImage(glow, x - gs, y - gs, gs * 2, gs * 2)
        ctx.globalAlpha = 1
      }

      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', release)
      window.removeEventListener('pointercancel', release)
      window.removeEventListener('blur', release)
    }
  }, [links, hoveredRef, interactiveRef, ignoreRef])

  return <canvas ref={canvasRef} className="starfield" />
}

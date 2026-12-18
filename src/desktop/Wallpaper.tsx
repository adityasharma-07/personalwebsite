import { useEffect, useRef } from 'react'
import { DESK } from './types'

// A dark starry-night wallpaper, drawn once with a seeded generator so it never changes.
export default function Wallpaper() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const c = ref.current!
    const k = 2 // draw at 2x so it stays crisp when the desktop is scaled up
    c.width = DESK.W * k
    c.height = DESK.H * k
    const g = c.getContext('2d')!
    g.scale(k, k)

    const bg = g.createLinearGradient(0, 0, 0, DESK.H)
    bg.addColorStop(0, '#02030a')
    bg.addColorStop(1, '#0b1030')
    g.fillStyle = bg
    g.fillRect(0, 0, DESK.W, DESK.H)

    const glow = g.createRadialGradient(DESK.W * 0.7, DESK.H * 1.05, 10, DESK.W * 0.7, DESK.H * 1.05, 380)
    glow.addColorStop(0, 'rgba(60,70,140,0.35)')
    glow.addColorStop(1, 'rgba(60,70,140,0)')
    g.fillStyle = glow
    g.fillRect(0, 0, DESK.W, DESK.H)

    let seed = 7
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
    for (let i = 0; i < 170; i++) {
      const x = rnd() * DESK.W
      const y = rnd() * DESK.H
      const r = rnd() < 0.08 ? 1.3 : 0.5 + rnd() * 0.6
      g.fillStyle = `rgba(235,240,255,${0.25 + rnd() * 0.65})`
      g.beginPath()
      g.arc(x, y, r, 0, Math.PI * 2)
      g.fill()
    }
  }, [])

  return <canvas ref={ref} className="wallpaper" />
}

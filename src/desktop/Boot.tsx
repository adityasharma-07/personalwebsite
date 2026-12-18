import { useEffect, useState } from 'react'
import { AppIcon } from './icons'

const BIOS_TICKS = 36
const SPLASH_TICKS = 40
const LINES = [
  'ADI-BIOS v9.8  (C) 2026',
  '',
  'CPU  : Imagination 450 MHz',
  'Memory Test :',
  'Detecting drives ........ OK',
  'Detecting stars .......... OK',
  '',
  'Starting AdiOS 98...',
]

// Original boot sequence: a BIOS-style text screen, then a splash with a progress bar.
export default function Boot({ onDone }: { onDone: () => void }) {
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 50)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    if (tick >= BIOS_TICKS + SPLASH_TICKS) onDone()
  }, [tick, onDone])

  useEffect(() => {
    const skip = () => onDone()
    window.addEventListener('keydown', skip)
    return () => window.removeEventListener('keydown', skip)
  }, [onDone])

  if (tick < BIOS_TICKS) {
    const shown = Math.min(LINES.length, Math.floor(tick / 4) + 1)
    const mem = Math.min(65536, tick * 2400)
    return (
      <div className="boot boot-bios" onClick={onDone}>
        {LINES.slice(0, shown).map((l, i) => (
          <div key={i}>
            {l}
            {i === 3 && ` ${mem}K${mem >= 65536 ? ' OK' : ''}`}
          </div>
        ))}
        <div className="boot-skip">click or press any key to skip</div>
      </div>
    )
  }

  const blocks = Math.min(16, Math.floor((tick - BIOS_TICKS) / 2.4))
  return (
    <div className="boot boot-splash" onClick={onDone}>
      <div className="boot-logo">
        <AppIcon app="start" size={56} />
        <div>
          <div className="boot-name">Adi<span>OS</span></div>
          <div className="boot-ver">98</div>
        </div>
      </div>
      <div className="boot-bar sunken">
        {Array.from({ length: blocks }, (_, i) => (
          <i key={i} />
        ))}
      </div>
      <div className="boot-msg">Starting up...</div>
    </div>
  )
}

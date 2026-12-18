import { useEffect, useRef, useState } from 'react'

const COLORS = [
  '#000000', '#808080', '#800000', '#808000', '#008000', '#008080', '#000080', '#800080',
  '#ffffff', '#c0c0c0', '#ff0000', '#ffff00', '#00ff00', '#00ffff', '#0000ff', '#ff00ff',
]
const SIZES = [1, 3, 6]
const CW = 380
const CH = 250

export default function Paint() {
  const ref = useRef<HTMLCanvasElement>(null)
  const last = useRef<{ x: number; y: number } | null>(null)
  const [color, setColor] = useState(COLORS[0])
  const [tool, setTool] = useState<'pencil' | 'eraser'>('pencil')
  const [size, setSize] = useState(3)

  const clear = () => {
    const c = ref.current!.getContext('2d')!
    c.fillStyle = '#fff'
    c.fillRect(0, 0, CW, CH)
  }
  useEffect(clear, [])

  // Map the pointer into canvas pixels. Using the bounding rect keeps this
  // correct even though the whole desktop is CSS-scaled.
  const pt = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    return { x: ((e.clientX - r.left) * CW) / r.width, y: ((e.clientY - r.top) * CH) / r.height }
  }

  const stroke = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const c = ref.current!.getContext('2d')!
    c.strokeStyle = tool === 'eraser' ? '#fff' : color
    c.lineWidth = tool === 'eraser' ? size * 3 : size
    c.lineCap = 'round'
    c.beginPath()
    c.moveTo(a.x, a.y)
    c.lineTo(b.x + 0.01, b.y)
    c.stroke()
  }

  return (
    <div className="paint">
      <div className="paint-main">
        <div className="paint-tools">
          <button className={`raised-btn ${tool === 'pencil' ? 'on' : ''}`} onClick={() => setTool('pencil')} title="Pencil">✎</button>
          <button className={`raised-btn ${tool === 'eraser' ? 'on' : ''}`} onClick={() => setTool('eraser')} title="Eraser">▱</button>
          {SIZES.map((s) => (
            <button key={s} className={`raised-btn ${size === s ? 'on' : ''}`} onClick={() => setSize(s)} title={`Size ${s}`}>
              <i style={{ width: s + 1, height: s + 1 }} />
            </button>
          ))}
          <button className="raised-btn" onClick={clear} title="Clear image">✕</button>
        </div>
        <div className="paint-wrap sunken">
          <canvas
            ref={ref}
            width={CW}
            height={CH}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              const p = pt(e)
              last.current = p
              stroke(p, p)
            }}
            onPointerMove={(e) => {
              if (!last.current) return
              const p = pt(e)
              stroke(last.current, p)
              last.current = p
            }}
            onPointerUp={() => (last.current = null)}
            onPointerCancel={() => (last.current = null)}
          />
        </div>
      </div>
      <div className="paint-palette">
        <span className="paint-current sunken" style={{ background: color }} />
        <div className="paint-swatches">
          {COLORS.map((c) => (
            <button
              key={c}
              className="swatch"
              style={{ background: c }}
              onClick={() => {
                setColor(c)
                setTool('pencil')
              }}
              aria-label={`Colour ${c}`}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

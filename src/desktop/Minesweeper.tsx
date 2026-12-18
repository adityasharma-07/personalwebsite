import { useEffect, useState } from 'react'

const ROWS = 9
const COLS = 9
const MINES = 10
const COLORS = ['', '#0000ff', '#008000', '#ff0000', '#000080', '#800000', '#008080', '#000000', '#808080']

type Cell = { mine: boolean; open: boolean; flag: boolean; n: number }
type Status = 'ready' | 'playing' | 'won' | 'lost'

const blank = (): Cell[] =>
  Array.from({ length: ROWS * COLS }, () => ({ mine: false, open: false, flag: false, n: 0 }))

function neighbors(i: number) {
  const r = Math.floor(i / COLS)
  const c = i % COLS
  const out: number[] = []
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue
      const rr = r + dr
      const cc = c + dc
      if (rr >= 0 && rr < ROWS && cc >= 0 && cc < COLS) out.push(rr * COLS + cc)
    }
  return out
}

/** Place mines after the first click so the first click is never a mine. */
function plant(safe: number): Cell[] {
  const cells = blank()
  const spots = cells.map((_, i) => i).filter((i) => i !== safe && !neighbors(safe).includes(i))
  for (let k = 0; k < MINES; k++) {
    const j = Math.floor(Math.random() * spots.length)
    cells[spots.splice(j, 1)[0]].mine = true
  }
  cells.forEach((c, i) => {
    c.n = neighbors(i).filter((j) => cells[j].mine).length
  })
  return cells
}

function reveal(cells: Cell[], start: number): Cell[] {
  const next = cells.map((c) => ({ ...c }))
  const stack = [start]
  while (stack.length) {
    const i = stack.pop()!
    const c = next[i]
    if (c.open || c.flag) continue
    c.open = true
    if (c.n === 0 && !c.mine) stack.push(...neighbors(i))
  }
  return next
}

const lcd = (n: number) => String(Math.max(-99, Math.min(999, n))).padStart(3, '0')

export default function Minesweeper() {
  const [cells, setCells] = useState<Cell[]>(blank)
  const [status, setStatus] = useState<Status>('ready')
  const [time, setTime] = useState(0)
  const [flagMode, setFlagMode] = useState(false)

  useEffect(() => {
    if (status !== 'playing') return
    const id = setInterval(() => setTime((t) => Math.min(999, t + 1)), 1000)
    return () => clearInterval(id)
  }, [status])

  const reset = () => {
    setCells(blank())
    setStatus('ready')
    setTime(0)
  }

  const toggleFlag = (i: number) => {
    if (status === 'won' || status === 'lost' || cells[i].open) return
    setCells((cs) => cs.map((c, j) => (j === i ? { ...c, flag: !c.flag } : c)))
  }

  const open = (i: number) => {
    if (status === 'won' || status === 'lost') return
    if (flagMode) return toggleFlag(i)
    if (cells[i].flag || cells[i].open) return
    let board = cells
    if (status === 'ready') {
      board = plant(i)
      setStatus('playing')
    }
    if (board[i].mine) {
      setCells(board.map((c) => (c.mine ? { ...c, open: true } : c)))
      setStatus('lost')
      return
    }
    board = reveal(board, i)
    if (board.every((c) => c.mine || c.open)) {
      board = board.map((c) => (c.mine ? { ...c, flag: true } : c))
      setStatus('won')
    }
    setCells(board)
  }

  const flags = cells.filter((c) => c.flag).length

  return (
    <div className="ms">
      <div className="ms-head sunken">
        <span className="ms-lcd">{lcd(MINES - flags)}</span>
        <button className="ms-face raised-btn" onClick={reset} aria-label="New game">
          {status === 'won' ? '😎' : status === 'lost' ? '😵' : '🙂'}
        </button>
        <span className="ms-lcd">{lcd(time)}</span>
      </div>
      <div className="ms-grid sunken" onContextMenu={(e) => e.preventDefault()}>
        {cells.map((c, i) => (
          <button
            key={i}
            className={`ms-cell ${c.open ? 'open' : 'raised-btn'}`}
            onClick={() => open(i)}
            onContextMenu={(e) => {
              e.preventDefault()
              toggleFlag(i)
            }}
            style={c.open && c.n ? { color: COLORS[c.n] } : undefined}
            aria-label={c.open ? (c.mine ? 'mine' : `${c.n}`) : c.flag ? 'flag' : 'hidden'}
          >
            {c.open ? (c.mine ? '✹' : c.n || '') : c.flag ? '⚑' : ''}
          </button>
        ))}
      </div>
      <label className="ms-flagmode">
        <input type="checkbox" checked={flagMode} onChange={(e) => setFlagMode(e.target.checked)} /> flag mode
        (right-click also flags)
      </label>
    </div>
  )
}

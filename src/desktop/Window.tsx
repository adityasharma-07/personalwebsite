import type { Dispatch, ReactNode, RefObject } from 'react'
import { AppIcon } from './icons'
import { DESK, type AppId } from './types'
import type { Action, Win } from './state'

type Props = {
  win: Win
  title: string
  resizable: boolean
  active: boolean
  scaleRef: RefObject<number>
  dispatch: Dispatch<Action>
  children: ReactNode
}

type Dir = 'e' | 's' | 'se'

export default function Window({ win, title, resizable, active, scaleRef, dispatch, children }: Props) {
  const id: AppId = win.id

  const startDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button') || win.max) return
    const el = e.currentTarget
    const sx = e.clientX
    const sy = e.clientY
    const ox = win.x
    const oy = win.y
    el.setPointerCapture(e.pointerId)
    const move = (ev: PointerEvent) => {
      const s = scaleRef.current
      dispatch({ type: 'move', id, x: ox + (ev.clientX - sx) / s, y: oy + (ev.clientY - sy) / s })
    }
    const up = () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
  }

  const startResize = (dir: Dir) => (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation()
    const el = e.currentTarget
    const sx = e.clientX
    const sy = e.clientY
    const ow = win.w
    const oh = win.h
    el.setPointerCapture(e.pointerId)
    const move = (ev: PointerEvent) => {
      const s = scaleRef.current
      dispatch({
        type: 'resize',
        id,
        w: dir === 's' ? ow : ow + (ev.clientX - sx) / s,
        h: dir === 'e' ? oh : oh + (ev.clientY - sy) / s,
      })
    }
    const up = () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
  }

  const style: React.CSSProperties = {
    zIndex: win.z,
    display: win.min ? 'none' : undefined,
    ...(win.max
      ? { left: 0, top: 0, width: DESK.W, height: DESK.H - DESK.TASKBAR }
      : { left: win.x, top: win.y, width: win.w, height: win.h }),
  }

  return (
    <div
      className={`win ${active ? 'active' : ''}`}
      style={style}
      role="dialog"
      aria-label={title}
      onPointerDown={() => !active && dispatch({ type: 'focus', id })}
    >
      <div
        className="win-title"
        onPointerDown={startDrag}
        onDoubleClick={() => resizable && dispatch({ type: 'toggleMax', id })}
      >
        <AppIcon app={id} size={16} />
        <span className="win-title-text">{title}</span>
        <div className="win-btns">
          <button className="raised-btn" onClick={() => dispatch({ type: 'minimize', id })} aria-label="Minimize">
            <svg width="8" height="8" viewBox="0 0 8 8"><rect x="0" y="6" width="6" height="2" fill="#000" /></svg>
          </button>
          {resizable && (
            <button className="raised-btn" onClick={() => dispatch({ type: 'toggleMax', id })} aria-label="Maximize">
              {win.max ? (
                <svg width="8" height="8" viewBox="0 0 8 8" fill="none" stroke="#000">
                  <rect x="2.5" y="0.5" width="5" height="5" /><rect x="0.5" y="2.5" width="5" height="5" fill="#c0c0c0" />
                </svg>
              ) : (
                <svg width="8" height="8" viewBox="0 0 8 8" fill="none" stroke="#000" strokeWidth="1">
                  <rect x="0.5" y="0.5" width="7" height="7" /><path d="M0.5 1.5h7" strokeWidth="2" />
                </svg>
              )}
            </button>
          )}
          <button className="raised-btn close" onClick={() => dispatch({ type: 'close', id })} aria-label="Close">
            <svg width="8" height="8" viewBox="0 0 8 8"><path d="M0.5 0.5l7 7M7.5 0.5l-7 7" stroke="#000" strokeWidth="1.6" /></svg>
          </button>
        </div>
      </div>
      <div className="win-body">{children}</div>
      {resizable && !win.max && (
        <>
          <div className="rz rz-e" onPointerDown={startResize('e')} />
          <div className="rz rz-s" onPointerDown={startResize('s')} />
          <div className="rz rz-se" onPointerDown={startResize('se')} />
        </>
      )}
    </div>
  )
}

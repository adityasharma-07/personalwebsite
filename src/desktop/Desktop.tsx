import { useCallback, useEffect, useReducer, useRef, useState, useSyncExternalStore } from 'react'
import Boot from './Boot'
import Wallpaper from './Wallpaper'
import Window from './Window'
import { APPS, APP_MAP } from './apps'
import { AppIcon } from './icons'
import { initialState, reducer } from './state'
import { getMuted, setMuted, sfx, subscribeMute, unlock } from './sound'
import { DESK, type AppId } from './types'
import './desktop.css'

const coarse = () => window.matchMedia('(pointer: coarse)').matches

function useClock() {
  const fmt = () => new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  const [t, setT] = useState(fmt)
  useEffect(() => {
    const id = setInterval(() => setT(fmt()), 10000)
    return () => clearInterval(id)
  }, [])
  return t
}

/**
 * A self-contained retro desktop at a fixed 800x600 that scales to fit its container.
 * `onExit` is called when the visitor chooses Shut Down (defaults to going back to the sky).
 */
export type OpenRequest = { app: AppId; entry?: string; n: number }

type Props = { onExit?: () => void; embedded?: boolean; request?: OpenRequest | null }

export default function Desktop({ onExit, embedded = false, request }: Props) {
  const [booted, setBooted] = useState(false)
  const [state, dispatch] = useReducer(reducer, initialState)
  const [scale, setScale] = useState(1)
  const scaleRef = useRef(1)
  const stageRef = useRef<HTMLDivElement>(null)
  const [selected, setSelected] = useState<AppId | null>(null)
  const [startOpen, setStartOpen] = useState(false)
  const [shutdown, setShutdown] = useState(false)
  const muted = useSyncExternalStore(subscribeMute, getMuted)
  const clock = useClock()

  // Fit the 800x600 desktop inside whatever box it is given.
  useEffect(() => {
    const el = stageRef.current!
    const ro = new ResizeObserver(() => {
      const s = Math.min(el.clientWidth / DESK.W, el.clientHeight / DESK.H) || 1
      scaleRef.current = s
      setScale(s)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // When mapped onto a 3D screen, CSS scale is decided by the camera. Measure how many
  // screen pixels one desktop pixel covers so dragging and painting stay accurate.
  const dtRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!embedded) return
    let raf = 0
    const measure = () => {
      const r = dtRef.current?.getBoundingClientRect()
      if (r && r.width > 0) scaleRef.current = r.width / DESK.W
      raf = requestAnimationFrame(measure)
    }
    raf = requestAnimationFrame(measure)
    return () => cancelAnimationFrame(raf)
  }, [embedded])

  // Browsers only allow audio after a gesture, so unlock on the first one.
  useEffect(() => {
    const go = () => unlock()
    window.addEventListener('pointerdown', go, { once: true })
    window.addEventListener('keydown', go, { once: true })
    return () => {
      window.removeEventListener('pointerdown', go)
      window.removeEventListener('keydown', go)
    }
  }, [])

  const finishBoot = useCallback(() => setBooted(true), [])
  useEffect(() => {
    if (!booted) return
    sfx.startup()
    dispatch({ type: 'open', app: 'about', w: APP_MAP.about.w, h: APP_MAP.about.h })
  }, [booted])

  // something outside the screen (a desk card) asked for a window
  useEffect(() => {
    if (!booted || !request) return
    const def = APP_MAP[request.app]
    dispatch({ type: 'open', app: request.app, w: def.w, h: def.h })
    setSelected(request.app)
    const { entry } = request
    if (!entry) return
    const id = window.setTimeout(() => {
      const el = dtRef.current?.querySelector<HTMLElement>(`[data-entry="${entry}"]`)
      const doc = el?.parentElement
      const first = doc?.firstElementChild as HTMLElement | null | undefined
      if (el && doc && first) doc.scrollTop = el.offsetTop - first.offsetTop
    }, 60)
    return () => window.clearTimeout(id)
  }, [booted, request])

  const openApp = (app: AppId) => {
    const def = APP_MAP[app]
    if (!state.wins.some((w) => w.id === app)) sfx.open()
    dispatch({ type: 'open', app, w: def.w, h: def.h })
    setSelected(app)
    setStartOpen(false)
  }

  const exit = () => (onExit ? onExit() : window.location.assign('/'))

  return (
    <div className={`dt-stage ${embedded ? 'embedded' : ''}`} ref={stageRef}>
      <div className="dt-frame" style={{ width: DESK.W * scale, height: DESK.H * scale }}>
        <div
          className="dt"
          ref={dtRef}
          style={{ transform: `scale(${scale})` }}
          onPointerDownCapture={(e) => {
            if (!(e.target as HTMLElement).closest('.start-menu, .start-btn')) setStartOpen(false)
          }}
        >
          {!booted ? (
            <Boot onDone={finishBoot} />
          ) : (
            <>
              <Wallpaper />
              <div
                className="dt-desktop"
                onPointerDown={(e) => {
                  if (e.target === e.currentTarget) setSelected(null)
                }}
              >
                <div className="dt-icons">
                  {APPS.map((a) => (
                    <button
                      key={a.id}
                      className={`dt-icon ${selected === a.id ? 'sel' : ''}`}
                      onClick={(e) => {
                        if (e.detail === 0 || e.detail >= 2 || coarse()) openApp(a.id)
                        else {
                          sfx.click()
                          setSelected(a.id)
                        }
                      }}
                    >
                      <AppIcon app={a.id} size={32} />
                      <span>{a.label}</span>
                    </button>
                  ))}
                </div>

                {state.wins.map((w) => (
                  <Window
                    key={w.id}
                    win={w}
                    title={APP_MAP[w.id].title}
                    resizable={APP_MAP[w.id].resizable !== false}
                    active={state.active === w.id}
                    scaleRef={scaleRef}
                    dispatch={(a) => {
                      if (a.type === 'close') sfx.close()
                      dispatch(a)
                    }}
                  >
                    {APP_MAP[w.id].body()}
                  </Window>
                ))}
              </div>

              <div className="taskbar">
                <button className={`start-btn raised-btn ${startOpen ? 'on' : ''}`} onClick={() => { sfx.click(); setStartOpen((o) => !o) }}>
                  <AppIcon app="start" size={16} />
                  <b>Start</b>
                </button>
                <div className="tb-sep" />
                <div className="tb-tasks">
                  {state.wins.map((w) => (
                    <button
                      key={w.id}
                      className={`tb-task ${state.active === w.id && !w.min ? 'on' : 'raised-btn'}`}
                      onClick={() => {
                        sfx.click()
                        dispatch(state.active === w.id && !w.min ? { type: 'minimize', id: w.id } : { type: 'focus', id: w.id })
                      }}
                    >
                      <AppIcon app={w.id} size={16} />
                      <span>{APP_MAP[w.id].label}</span>
                    </button>
                  ))}
                </div>
                <div className="tray sunken">
                  <button
                    className="tray-vol"
                    onClick={() => { setMuted(!muted); unlock() }}
                    aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
                    title={muted ? 'Sound off' : 'Sound on'}
                  >
                    <svg width="14" height="14" viewBox="0 0 14 14" shapeRendering="crispEdges">
                      <path d="M1 5h3l3-3v10L4 9H1z" fill="#000" />
                      {muted ? <path d="M9 4l4 6M13 4l-4 6" stroke="#c00" strokeWidth="1.5" /> : <path d="M9 4c1.5 1.5 1.5 4.500 0 6M11 2c3 3 3 7 0 10" fill="none" stroke="#000" />}
                    </svg>
                  </button>
                  <span>{clock}</span>
                </div>
              </div>

              {startOpen && (
                <div className="start-menu raised">
                  <div className="start-strip"><span>Adi<b>OS</b> 98</span></div>
                  <div className="start-items">
                    {APPS.filter((a) => !['minesweeper', 'paint'].includes(a.id)).map((a) => (
                      <button key={a.id} onClick={() => openApp(a.id)}>
                        <AppIcon app={a.id} size={24} />
                        {a.label}
                      </button>
                    ))}
                    <hr />
                    {APPS.filter((a) => ['minesweeper', 'paint'].includes(a.id)).map((a) => (
                      <button key={a.id} onClick={() => openApp(a.id)}>
                        <AppIcon app={a.id} size={24} />
                        {a.label}
                      </button>
                    ))}
                    <hr />
                    <button onClick={() => { setStartOpen(false); setShutdown(true); sfx.error() }}>
                      <svg width="24" height="24" viewBox="0 0 24 24" shapeRendering="crispEdges"><circle cx="12" cy="13" r="7" fill="none" stroke="#000" strokeWidth="2" /><path d="M12 4v8" stroke="#c00" strokeWidth="3" /></svg>
                      Shut Down...
                    </button>
                  </div>
                </div>
              )}

              {shutdown && (
                <div className="dlg-overlay">
                  <div className="win active dlg" role="alertdialog" aria-label="Shut Down AdiOS">
                    <div className="win-title">
                      <span className="win-title-text">Shut Down AdiOS</span>
                    </div>
                    <div className="dlg-body">
                      <AppIcon app="start" size={32} />
                      <p>Return to the stars?</p>
                    </div>
                    <div className="dlg-btns">
                      <button className="raised-btn" onClick={exit}>Yes</button>
                      <button className="raised-btn" onClick={() => setShutdown(false)}>No</button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

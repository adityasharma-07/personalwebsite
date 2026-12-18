import { lazy, Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import '@fontsource-variable/nunito'
import { getMuted, setMuted, sfx, subscribeMute, unlock } from '../audio'
import Starfield, { type StarLink } from '../components/Starfield'
import LinkIcon from '../components/LinkIcon'
import type { WorldApi } from '../scene/World'
import { profile } from '../resume'
import './Sky.css'

// Three.js and the models are big, so the 3D scene loads in the background after the sky appears.
const World = lazy(() => import('../scene/World'))

// The "bright stars" a recruiter can click. Positions are viewport fractions.
const LINKS: StarLink[] = [
  { id: 'github', label: 'GitHub', href: profile.links[0].href, x: 0.2, y: 0.3, external: true },
  { id: 'linkedin', label: 'LinkedIn', href: profile.links[1].href, x: 0.79, y: 0.24, external: true },
  { id: 'resume', label: 'Resume', href: '/resume', x: 0.72, y: 0.7 },
  { id: 'email', label: 'Email', href: `mailto:${profile.email}`, x: 0.27, y: 0.72 },
]

export default function Sky() {
  const hoveredRef = useRef<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const interactiveRef = useRef(true)
  const ignoreRef = useRef<(e: PointerEvent) => boolean>(() => false)
  const apiRef = useRef<WorldApi>({ back: () => {}, forward: () => {} })
  const muted = useSyncExternalStore(subscribeMute, getMuted)
  const [ready, setReady] = useState(false)
  const onReady = useCallback(() => setReady(true), [])

  // Browsers only allow audio after a gesture: wake the sound up on the first one.
  useEffect(() => {
    const events = ['pointerdown', 'pointerup', 'keydown', 'touchend'] as const
    events.forEach((e) => window.addEventListener(e, unlock, { capture: true }))
    return () => events.forEach((e) => window.removeEventListener(e, unlock, { capture: true }))
  }, [])

  return (
    <div className="sky" ref={rootRef}>
      <Starfield links={LINKS} hoveredRef={hoveredRef} interactiveRef={interactiveRef} ignoreRef={ignoreRef} />
      <Suspense fallback={null}>
        <World rootRef={rootRef} interactiveRef={interactiveRef} ignoreRef={ignoreRef} apiRef={apiRef} onReady={onReady} />
      </Suspense>

      <div className="loading-screen" data-done={ready || undefined} aria-hidden={ready}>
        <span className="loading-firefly" />
        <p>waking up the island…</p>
      </div>

      <div className="sky-ui">
        <div className="sky-title">
          <h1>{profile.name}</h1>
          <p>CS · Machine Learning · UMD</p>
        </div>

        {LINKS.map((l) => (
          <a
            key={l.id}
            className="star-link"
            style={{ left: `${l.x * 100}%`, top: `${l.y * 100}%` }}
            href={l.href}
            {...(l.external ? { target: '_blank', rel: 'noreferrer' } : {})}
            onPointerEnter={() => {
              hoveredRef.current = l.id
              sfx.hover()
            }}
            onClick={() => sfx.linkClick()}
            onPointerLeave={() => (hoveredRef.current = null)}
            onFocus={() => (hoveredRef.current = l.id)}
            onBlur={() => (hoveredRef.current = null)}
            aria-label={l.label}
          >
            <LinkIcon id={l.id} />
            <span>{l.label}</span>
          </a>
        ))}

        <p className="sky-hint">scroll or click the island to fly to the desk &nbsp;·&nbsp; press and hold the sky</p>
        <a className="sky-skip" href="/resume">Skip to plain resume →</a>
      </div>

      <button
        className="mute-btn"
        onClick={() => {
          unlock()
          setMuted(!muted)
        }}
        aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
        title={muted ? 'Sound off' : 'Sound on'}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z" fill="currentColor" stroke="none" />
          {muted ? <path d="M16 9.5l5 5M21 9.5l-5 5" /> : <path d="M15.5 9a4 4 0 010 6M18 6.5a8 8 0 010 11" />}
        </svg>
      </button>

      <div className="stage-ui">
        <button className="stage-back" onClick={() => apiRef.current.back()}>← Back</button>
        <p className="stage-hint" data-for="1">click things on the desk &nbsp;·&nbsp; click the computer to sit down &nbsp;·&nbsp; scroll up or Esc to go back</p>
        <p className="stage-hint" data-for="2">Esc or Start → Shut Down to step back</p>
      </div>
    </div>
  )
}

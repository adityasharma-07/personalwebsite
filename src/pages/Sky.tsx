import { useRef } from 'react'
import Starfield, { type StarLink } from '../components/Starfield'
import LinkIcon from '../components/LinkIcon'
import { profile } from '../resume'
import './Sky.css'

// The "bright stars" a recruiter can click. Positions are viewport fractions.
const LINKS: StarLink[] = [
  { id: 'github', label: 'GitHub', href: profile.links[0].href, x: 0.2, y: 0.3, external: true },
  { id: 'linkedin', label: 'LinkedIn', href: profile.links[1].href, x: 0.79, y: 0.24, external: true },
  { id: 'resume', label: 'Resume', href: '/resume', x: 0.72, y: 0.7 },
  { id: 'email', label: 'Email', href: `mailto:${profile.email}`, x: 0.27, y: 0.72 },
]

export default function Sky() {
  const hoveredRef = useRef<string | null>(null)

  return (
    <div className="sky">
      <Starfield links={LINKS} hoveredRef={hoveredRef} />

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
          onPointerEnter={() => (hoveredRef.current = l.id)}
          onPointerLeave={() => (hoveredRef.current = null)}
          onFocus={() => (hoveredRef.current = l.id)}
          onBlur={() => (hoveredRef.current = null)}
          aria-label={l.label}
        >
          <LinkIcon id={l.id} />
          <span>{l.label}</span>
        </a>
      ))}

      <p className="sky-hint">press and hold anywhere &nbsp;·&nbsp; the glowing icons are links</p>
      <a className="sky-skip" href="/resume">Skip to plain resume →</a>
    </div>
  )
}

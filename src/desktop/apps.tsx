import type { ReactNode } from 'react'
import { profile, education, experience, projects, leadership, skills, type Entry } from '../resume'
import Minesweeper from './Minesweeper'
import Paint from './Paint'
import type { AppId } from './types'

export type AppDef = {
  id: AppId
  label: string // desktop icon + start menu label
  title: string // window title bar text
  w: number
  h: number
  resizable?: boolean // default true
  body: () => ReactNode
}

function EntryView({ e }: { e: Entry }) {
  const links = e.links?.filter((l) => l.href !== '#') ?? []
  return (
    <div className="doc-entry" data-entry={e.title}>
      <div className="doc-row">
        <b>{e.title}</b>
        <span className="doc-dates">{e.dates}</span>
      </div>
      <div className="doc-org">
        {e.org}
        {e.place ? ` — ${e.place}` : ''}
      </div>
      <ul>
        {e.bullets.map((b) => (
          <li key={b}>{b}</li>
        ))}
      </ul>
      {links.length > 0 && (
        <div className="doc-links">
          {links.map((l) => (
            <a key={l.label} href={l.href} target="_blank" rel="noreferrer">
              {l.label}
            </a>
          ))}
        </div>
      )}
    </div>
  )
}

const ABOUT = `Hi, I'm Aditya Sharma.

I'm a Computer Science (Machine Learning) student at the University of Maryland, College Park, on a Presidential Scholarship.

I like building AI tools and full-stack apps, especially ones that work with real data. Most recently that was an LLM assistant for factory data at my Sentient internship, and Ascent, a photo-verified daily planner with an MCP server so AI assistants can plan your day.

On campus I run operations for the UMD ACM chapter and mentor first-years with Data Justice Scholars.

I play competitive badminton, I love hiking, I love music, and I have a soft spot for cool-looking lamps (check the desk).

Tip: double-click the icons on the left to open my resume. There's a game and a paint pad in here too.`

export const APPS: AppDef[] = [
  {
    id: 'about',
    label: 'About Me',
    title: 'About Me - Notepad',
    w: 480,
    h: 428,
    body: () => (
      <div className="notepad">
        <div className="menubar">
          <span>File</span>
          <span>Edit</span>
          <span>Search</span>
          <span>Help</span>
        </div>
        <pre className="notepad-text sunken">{ABOUT}</pre>
      </div>
    ),
  },
  {
    id: 'experience',
    label: 'Experience',
    title: 'Experience',
    w: 520,
    h: 360,
    body: () => (
      <div className="doc sunken">
        {experience.map((e) => (
          <EntryView key={e.org} e={e} />
        ))}
      </div>
    ),
  },
  {
    id: 'projects',
    label: 'Projects',
    title: 'Projects',
    w: 520,
    h: 360,
    body: () => (
      <div className="doc sunken">
        {projects.map((e) => (
          <EntryView key={e.title} e={e} />
        ))}
      </div>
    ),
  },
  {
    id: 'leadership',
    label: 'Leadership',
    title: 'Leadership',
    w: 520,
    h: 360,
    body: () => (
      <div className="doc sunken">
        {leadership.map((e) => (
          <EntryView key={e.org} e={e} />
        ))}
      </div>
    ),
  },
  {
    id: 'skills',
    label: 'Skills',
    title: 'Technical Skills',
    w: 470,
    h: 330,
    body: () => (
      <div className="doc sunken">
        {skills.map((s) => (
          <fieldset key={s.group} className="group">
            <legend>{s.group}</legend>
            <p>{s.items.join('  ·  ')}</p>
          </fieldset>
        ))}
      </div>
    ),
  },
  {
    id: 'education',
    label: 'Education',
    title: 'Education',
    w: 470,
    h: 270,
    body: () => (
      <div className="doc sunken">
        <div className="doc-entry">
          <div className="doc-row">
            <b>{education.school}</b>
            <span className="doc-dates">{education.dates}</span>
          </div>
          <div className="doc-org">
            {education.degree} · {education.minors}
          </div>
          <ul>
            {education.highlights.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        </div>
      </div>
    ),
  },
  {
    id: 'contact',
    label: 'Contact',
    title: 'Contact',
    w: 380,
    h: 250,
    body: () => (
      <div className="doc sunken">
        <fieldset className="group">
          <legend>Get in touch</legend>
          <p>
            Email: <a href={`mailto:${profile.email}`}>{profile.email}</a>
          </p>
          {profile.links.map((l) => (
            <p key={l.label}>
              {l.label}:{' '}
              <a href={l.href} target="_blank" rel="noreferrer">
                {l.href.replace('https://', '')}
              </a>
            </p>
          ))}
          <p>Based in {profile.location}</p>
        </fieldset>
      </div>
    ),
  },
  {
    id: 'minesweeper',
    label: 'Minesweeper',
    title: 'Minesweeper',
    w: 214,
    h: 322,
    resizable: false,
    body: () => <Minesweeper />,
  },
  {
    id: 'paint',
    label: 'Paint',
    title: 'untitled - Paint',
    w: 450,
    h: 340,
    body: () => <Paint />,
  },
]

export const APP_MAP = Object.fromEntries(APPS.map((a) => [a.id, a])) as Record<AppId, AppDef>

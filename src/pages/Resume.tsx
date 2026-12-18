import './Resume.css'
import { profile, education, experience, projects, leadership, skills, type Entry } from '../resume'

function EntryCard({ e }: { e: Entry }) {
  return (
    <article className="entry">
      <header>
        <div>
          <h3>{e.title}</h3>
          <p className="org">
            {e.org}
            {e.place ? ` · ${e.place}` : ''}
          </p>
        </div>
        <span className="dates">{e.dates}</span>
      </header>
      <ul>
        {e.bullets.map((b) => (
          <li key={b}>{b}</li>
        ))}
      </ul>
      {e.links && (
        <p className="entry-links">
          {e.links.map((l) => (
            <a key={l.label} href={l.href} target="_blank" rel="noreferrer">
              {l.label} ↗
            </a>
          ))}
        </p>
      )}
    </article>
  )
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id}>
      <h2>{title}</h2>
      {children}
    </section>
  )
}

export default function Resume() {
  return (
    <div className="resume">
      <nav className="nav">
        <a href="/" className="brand">← AS</a>
        <div>
          <a href="#experience">Experience</a>
          <a href="#projects">Projects</a>
          <a href="#leadership">Leadership</a>
          <a href="#skills">Skills</a>
        </div>
      </nav>

      <main>
        <section id="top" className="hero">
          <p className="eyebrow">{profile.location}</p>
          <h1>{profile.name}</h1>
          <p className="tagline">{profile.tagline}</p>
          <p className="hero-links">
            <a className="btn" href={`mailto:${profile.email}`}>Email me</a>
            {profile.links.map((l) => (
              <a key={l.label} className="btn ghost" href={l.href} target="_blank" rel="noreferrer">
                {l.label} ↗
              </a>
            ))}
          </p>
        </section>

        <Section id="education" title="Education">
          <article className="entry">
            <header>
              <div>
                <h3>{education.school}</h3>
                <p className="org">{education.degree} · {education.minors}</p>
              </div>
              <span className="dates">{education.dates}</span>
            </header>
            <ul>
              {education.highlights.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
          </article>
        </Section>

        <Section id="experience" title="Experience">
          {experience.map((e) => <EntryCard key={e.org} e={e} />)}
        </Section>

        <Section id="projects" title="Projects">
          {projects.map((e) => <EntryCard key={e.title} e={e} />)}
        </Section>

        <Section id="leadership" title="Leadership">
          {leadership.map((e) => <EntryCard key={e.org} e={e} />)}
        </Section>

        <Section id="skills" title="Technical skills">
          <div className="skills">
            {skills.map((s) => (
              <div key={s.group}>
                <h3>{s.group}</h3>
                <p>
                  {s.items.map((i) => (
                    <span key={i} className="chip">{i}</span>
                  ))}
                </p>
              </div>
            ))}
          </div>
        </Section>
      </main>

      <footer>© {new Date().getFullYear()} {profile.name}</footer>
    </div>
  )
}

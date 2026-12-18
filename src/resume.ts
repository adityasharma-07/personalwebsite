export const profile = {
  name: 'Aditya Sharma',
  tagline: 'CS (Machine Learning) student at UMD building AI tools and full-stack apps.',
  location: 'Ashburn, VA',
  email: 'aditya.sharm07@gmail.com',
  links: [
    { label: 'GitHub', href: 'https://github.com/adityasharma-07' },
    { label: 'LinkedIn', href: 'https://linkedin.com/in/adityasharm' },
  ],
}

export const education = {
  school: 'University of Maryland, College Park',
  degree: 'B.S. Computer Science (Machine Learning)',
  minors: 'Minors: Mathematics, General Business',
  dates: 'Aug 2025 – May 2028',
  highlights: [
    'GPA: 3.5 · Presidential Scholarship, Dean’s List, Data Justice Scholar',
    'Coursework: OOP II (Java, Data Structures), Intro to Computer Systems (C, Linux/Unix), Discrete Structures, Probability & Statistics',
  ],
}

export type Entry = {
  title: string
  org: string
  place?: string
  dates: string
  bullets: string[]
  links?: { label: string; href: string }[]
}

export const experience: Entry[] = [
  {
    title: 'Software Engineer Intern',
    org: 'Sentient',
    place: 'Glen Allen, VA',
    dates: 'Jun 2026 – Nov 2026',
    bullets: [
      'Built Ask Sentient, an LLM assistant that answers questions about live factory data by calling backend query functions through the Gemini API (or local Ollama), now running for 2 clients on their own API keys.',
      'Rebuilt a 6-year-old semiconductor yield/defect dashboard in React, TypeScript, and C#/.NET 8 that 5 engineers now use every week, iterating on customer feedback through Agile sprints.',
      'Ported 4 of a consultant’s Python model prototypes into process quality dashboards with FastAPI backends and React frontends, and confirmed each returned the same results as its prototype.',
      'Cut release time from 2+ hours to 10 minutes with an Azure Pipelines CI/CD pipeline that packages every push to main and deploys it through QA, staging, and approval-gated production for 3 enterprise clients’ apps.',
    ],
  },
]

export const projects: Entry[] = [
  {
    title: 'Ascent',
    org: 'Photo-Verified Daily Planner',
    dates: 'Nov 2026 – Present',
    links: [
      { label: 'GitHub', href: 'https://github.com/adityasharma-07' },
      { label: 'Live site', href: '#' },
    ],
    bullets: [
      'Built an MCP server so AI assistants like Claude Code and Cursor can read and reschedule a user’s day through 11 tools, secured with per-user access tokens.',
      'Developed a photo-verified task planner (React, TypeScript, FastAPI, PostgreSQL) with secure session logins and private photo storage, containerized with Docker and deployed on Render and Supabase as a web app (PWA).',
    ],
  },
  {
    title: 'GlassBox Padel (Project LIFT)',
    org: 'Full-Stack Developer',
    dates: 'Aug 2026 – Present',
    bullets: [
      'Built a QR-code tracking platform with a 4-person team and weekly client check-ins so a local padel club can see which of its 15+ campus flyer locations bring in customers.',
      'Owned the flyer placement features end to end, building the FastAPI and PostgreSQL backend with unguessable tracking links and a React campus map with a filterable flyer table.',
    ],
  },
]

export const leadership: Entry[] = [
  {
    title: 'Director of Operations',
    org: 'Association for Computing Machinery (ACM), UMD Chapter',
    place: 'College Park, MD',
    dates: 'Sep 2025 – Present',
    bullets: [
      'Build and co-teach hands-on workshops on Git branching and merge conflicts, web scraping with BeautifulSoup, and adding web search and FAISS memory to a Gemini chatbot.',
      'Oversee operations for 10+ events a semester averaging 30+ attendees, and manage 8 officers on logistics.',
    ],
  },
  {
    title: 'Peer Mentor & AI Outreach Co-Lead',
    org: 'Data Justice Scholars',
    place: 'College Park, MD',
    dates: 'Jan 2026 – Present',
    bullets: [
      'Co-led a hands-on Ollama workshop for 40+ students on running AI locally, and co-wrote its setup guide.',
      'Mentor first-year students through regular 1:1s and serve as a team leader for Scholars Service Day.',
    ],
  },
]

export const skills: { group: string; items: string[] }[] = [
  { group: 'AI & Data', items: ['Claude Code', 'LLM tool calling', 'MCP', 'Prompt engineering', 'Ollama', 'Gemini', 'PostgreSQL', 'SciPy'] },
  { group: 'Languages', items: ['TypeScript', 'JavaScript', 'Python', 'SQL', 'Java', 'C', 'HTML/CSS', 'C#'] },
  { group: 'Frameworks', items: ['React', 'Vite', 'FastAPI', 'Pydantic', 'SQLAlchemy', 'pytest', '.NET 8', 'Plotly'] },
  { group: 'Tools & Practices', items: ['Git/GitHub', 'REST/JSON', 'Azure Pipelines', 'GitHub Actions', 'Docker', 'Linux/Unix', 'Agile'] },
]

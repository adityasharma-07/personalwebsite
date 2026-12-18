import type { AppId } from './types'

// Chunky pixel-ish icons, original artwork.
export function AppIcon({ app, size = 32 }: { app: AppId | 'start'; size?: number }) {
  const p = {
    width: size,
    height: size,
    viewBox: '0 0 32 32',
    'aria-hidden': true as const,
    shapeRendering: 'crispEdges' as const,
  }
  switch (app) {
    case 'about':
      return (
        <svg {...p}>
          <rect x="6.5" y="3.5" width="20" height="25" fill="#fff" stroke="#000" />
          <rect x="6.5" y="3.5" width="20" height="5" fill="#000080" stroke="#000" />
          <path d="M9 13.5h15M9 17.5h15M9 21.5h10" stroke="#808080" />
        </svg>
      )
    case 'experience':
      return (
        <svg {...p}>
          <path d="M12.5 11.5v-4h8v4" fill="none" stroke="#000" strokeWidth="2" />
          <rect x="3.5" y="11.5" width="25" height="16" fill="#a0612f" stroke="#000" />
          <path d="M3.5 18.5h25" stroke="#000" />
          <rect x="14.5" y="16.5" width="4" height="4" fill="#ffd23f" stroke="#000" />
        </svg>
      )
    case 'projects':
      return (
        <svg {...p}>
          <path d="M3.5 8.5h9l3 3h13v16h-25z" fill="#ffd23f" stroke="#000" />
          <path d="M4 14.5h24" stroke="#fff2a8" />
        </svg>
      )
    case 'leadership':
      return (
        <svg {...p}>
          <circle cx="16" cy="10" r="4.5" fill="#f5c9a0" stroke="#000" />
          <path d="M7.5 28.5c0-6.5 4-10 8.5-10s8.5 3.5 8.5 10z" fill="#3a6ea5" stroke="#000" />
          <path d="M16 20v4" stroke="#ffd23f" strokeWidth="2" />
        </svg>
      )
    case 'skills':
      return (
        <svg {...p}>
          <path
            d="M12 4v5M16 4v5M20 4v5M12 23v5M16 23v5M20 23v5M4 12h5M4 16h5M4 20h5M23 12h5M23 16h5M23 20h5"
            stroke="#808080"
            strokeWidth="2"
          />
          <rect x="8.5" y="8.5" width="15" height="15" fill="#404040" stroke="#000" />
          <rect x="13.5" y="13.5" width="5" height="5" fill="#2bd42b" stroke="#000" />
        </svg>
      )
    case 'education':
      return (
        <svg {...p}>
          <rect x="5.5" y="4.5" width="21" height="24" fill="#1a4fa0" stroke="#000" />
          <rect x="8.5" y="7.5" width="15" height="14" fill="#fff" stroke="#000" />
          <path d="M11 11.5h10M11 15.5h10M11 18.5h6" stroke="#808080" />
          <path d="M21 22.5v6l2-1.5 2 1.5v-6z" fill="#d42b2b" />
        </svg>
      )
    case 'contact':
      return (
        <svg {...p}>
          <rect x="3.5" y="7.5" width="25" height="17" fill="#fff" stroke="#000" />
          <path d="M3.5 7.5l12.5 10 12.5-10" fill="none" stroke="#000" />
          <rect x="21.5" y="3.5" width="6" height="5" fill="#d42b2b" stroke="#000" />
        </svg>
      )
    case 'minesweeper':
      return (
        <svg {...p}>
          <rect x="2.5" y="2.5" width="27" height="27" fill="#c0c0c0" stroke="#000" />
          <path d="M16 6v20M6 16h20M9 9l14 14M23 9L9 23" stroke="#000" strokeWidth="1.5" />
          <circle cx="16" cy="16" r="6.5" fill="#000" />
          <rect x="13" y="13" width="2" height="2" fill="#fff" />
        </svg>
      )
    case 'paint':
      return (
        <svg {...p}>
          <path
            d="M16 4c7 0 13 4.5 13 11 0 4-3 4.5-5.5 4.5-2.5 0-3 1.5-2 3 1 1.5 0 5-4.5 5C9 27.5 3 22.5 3 15.5 3 9 9 4 16 4z"
            fill="#e8d4a2"
            stroke="#000"
          />
          <circle cx="9.5" cy="14" r="2.2" fill="#d42b2b" stroke="#000" />
          <circle cx="14.5" cy="9.5" r="2.2" fill="#2b5fd4" stroke="#000" />
          <circle cx="21" cy="10.5" r="2.2" fill="#2bd42b" stroke="#000" />
          <circle cx="24" cy="16" r="2.2" fill="#ffd23f" stroke="#000" />
        </svg>
      )
    case 'start':
      return (
        <svg {...p}>
          <polygon
            points="16,3 19.5,12 29,12.5 21.5,18.5 24,28 16,22.5 8,28 10.5,18.5 3,12.5 12.5,12"
            fill="#ffd23f"
            stroke="#000"
          />
        </svg>
      )
  }
}

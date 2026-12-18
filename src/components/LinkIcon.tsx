// Simple white glyphs for the clickable "stars". Filled shapes so they read like
// glowing points of light; the glow itself comes from CSS in Sky.css.
const BG = '#02030a' // sky colour, used for the cut-out lines inside filled shapes

export default function LinkIcon({ id }: { id: string }) {
  switch (id) {
    case 'github':
      // GitHub mark (Octicons, MIT licensed)
      return (
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path
            fill="currentColor"
            d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"
          />
        </svg>
      )
    case 'linkedin':
      // an "in" glyph
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="5.6" cy="5.4" r="2.2" fill="currentColor" />
          <rect x="3.7" y="9.2" width="3.8" height="11.3" fill="currentColor" />
          <path
            fill="currentColor"
            d="M10.1 9.2h3.6v1.6c.6-1.1 1.9-1.9 3.6-1.9 3.4 0 4.2 2.2 4.2 5.2v6.4h-3.8v-5.6c0-1.4-.2-2.5-1.8-2.5-1.7 0-2 1.2-2 2.6v5.5h-3.8z"
          />
        </svg>
      )
    case 'resume':
      // document with a folded corner and text lines
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path fill="currentColor" d="M5 2h9l5 5v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z" />
          <path fill={BG} fillOpacity="0.45" d="M14 2l5 5h-4a1 1 0 0 1-1-1z" />
          <g stroke={BG} strokeWidth="1.5" strokeLinecap="round">
            <path d="M7.5 12h9M7.5 15.2h9M7.5 18.4h5.5" />
          </g>
        </svg>
      )
    case 'email':
      // envelope
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="2" y="4.5" width="20" height="15" rx="2" fill="currentColor" />
          <path d="M3 6.5l9 7 9-7" fill="none" stroke={BG} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
        </svg>
      )
    default:
      return null
  }
}

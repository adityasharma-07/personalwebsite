/** The white "information" disc with its green i, and the green tick once you've seen it before. */
export default function InfoBadge({ check }: { check?: boolean }) {
  return (
    <svg className="info-badge" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="48" fill="#fff" />
      <circle cx="50" cy="50" r="42" fill="#f6fbfa" stroke="#cfdedd" strokeWidth="3" />
      <g fill="#13783c" stroke="#13783c" strokeWidth="3" strokeLinejoin="round">
        <circle cx="51" cy="25" r="10" />
        <path d="M38 41 H60 V70 H66 V80 H36 V70 H42 V51 H38 Z" />
      </g>
      {check && (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 52 L43 72 L82 30" stroke="#fff" strokeWidth="23" />
          <path d="M22 52 L43 72 L82 30" stroke="#3fbf1f" strokeWidth="14" />
        </g>
      )}
    </svg>
  )
}

import { Link } from 'react-router-dom'

/** Original VELORIS monogram, carried over from the existing brand identity. */
export function VRMonogram({ size = 36, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
      <rect x="1" y="1" width="46" height="46" rx="8" stroke="currentColor" strokeWidth="2" />
      <path d="M8 12L17.5 36L27 12" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="miter" />
      <path
        d="M25 36V12H33.5C38 12 40 14.5 40 18.2C40 22 37.8 24.5 33.5 24.5H25"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinejoin="miter"
      />
      <path d="M31 24.5L40 36" stroke="currentColor" strokeWidth="2.6" />
    </svg>
  )
}

export default function Logo({
  size = 34,
  showWordmark = true,
  to = '/',
  compact = false,
}: {
  size?: number
  showWordmark?: boolean
  to?: string
  compact?: boolean
}) {
  return (
    <Link to={to} className="group flex items-center gap-3 text-white" aria-label="VELORIS MEET home">
      <VRMonogram size={size} className="transition-transform duration-500 ease-luxury group-hover:rotate-3" />
      {showWordmark && (
        <span className="flex flex-col leading-none">
          <span className="font-display text-[16px] font-bold tracking-[0.24em] sm:text-[18px]">VELORIS</span>
          {!compact && <span className="mt-1.5 font-display text-[8px] tracking-[0.42em] text-muted">MEET</span>}
        </span>
      )}
    </Link>
  )
}

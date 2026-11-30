import type { LucideIcon } from 'lucide-react'

export default function ControlButton({
  icon: Icon,
  label,
  active = true,
  danger = false,
  onClick,
  disabled = false,
}: {
  icon: LucideIcon
  label: string
  active?: boolean
  danger?: boolean
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={`flex min-w-[72px] flex-col items-center justify-center gap-2 rounded-2xl px-3 py-3 transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-40 ${
        danger
          ? 'bg-red-600/15 text-red-200 hover:bg-red-600/25'
          : active
            ? 'bg-surface text-white hover:bg-elevated'
            : 'bg-white text-ink hover:bg-white/85'
      }`}
    >
      <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${
        danger ? 'bg-red-500/20' : active ? 'border border-line bg-[#0f0f0f]' : 'bg-ink/10'
      }`}>
        <Icon size={18} strokeWidth={1.8} />
      </span>
      <span className="font-display text-[9px] uppercase tracking-wide2">{label}</span>
    </button>
  )
}

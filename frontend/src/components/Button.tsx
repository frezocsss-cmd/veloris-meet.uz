import { LoaderCircle } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
type Size = 'sm' | 'md' | 'icon'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
  children?: ReactNode
}

const variants: Record<Variant, string> = {
  primary: 'bg-white text-ink hover:bg-white/85',
  secondary: 'border border-line bg-surface text-white hover:border-white/40 hover:bg-elevated',
  ghost: 'text-muted hover:bg-white/5 hover:text-white',
  danger: 'bg-red-500 text-white hover:bg-red-400',
}

const sizes: Record<Size, string> = {
  sm: 'px-3.5 py-2 text-[10px]',
  md: 'px-5 py-3 text-[11px]',
  icon: 'h-10 w-10 p-0',
}

export default function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  className = '',
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-display font-semibold uppercase tracking-wide2 transition-all duration-300 ease-luxury disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${sizes[size]} ${className}`}
    >
      {loading && <LoaderCircle size={15} className="animate-spin" />}
      {children}
    </button>
  )
}

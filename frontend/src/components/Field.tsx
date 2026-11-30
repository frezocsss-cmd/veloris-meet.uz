import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react'

interface BaseProps {
  label: string
  error?: string | null
  hint?: ReactNode
}

export function InputField({
  label,
  error,
  hint,
  className = '',
  ...props
}: BaseProps & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={`block ${className}`}>
      <span className="veloris-label">{label}</span>
      <input
        {...props}
        className="veloris-input mt-2 aria-[invalid=true]:border-red-400/60"
        aria-invalid={Boolean(error)}
      />
      {hint && !error && <span className="mt-2 block text-xs text-muted">{hint}</span>}
      {error && <span className="mt-2 block text-xs text-red-300">{error}</span>}
    </label>
  )
}

export function TextareaField({
  label,
  error,
  hint,
  className = '',
  ...props
}: BaseProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <label className={`block ${className}`}>
      <span className="veloris-label">{label}</span>
      <textarea
        {...props}
        className="veloris-input mt-2 min-h-28 resize-y aria-[invalid=true]:border-red-400/60"
        aria-invalid={Boolean(error)}
      />
      {hint && !error && <span className="mt-2 block text-xs text-muted">{hint}</span>}
      {error && <span className="mt-2 block text-xs text-red-300">{error}</span>}
    </label>
  )
}

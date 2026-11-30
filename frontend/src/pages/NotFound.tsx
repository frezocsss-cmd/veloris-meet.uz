import { Link } from 'react-router-dom'
import Logo from '@/components/Logo'

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-ink px-5 text-center">
      <Logo />
      <p className="veloris-label mt-12">404</p>
      <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-4 max-w-md text-sm text-muted">The page you requested does not exist or has been moved.</p>
      <Link to="/" className="veloris-button-primary mt-8">Return home</Link>
    </div>
  )
}

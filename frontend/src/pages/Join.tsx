import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowRight, LoaderCircle } from 'lucide-react'
import Logo from '@/components/Logo'
import Button from '@/components/Button'
import { apiFetch, errorMessage } from '@/lib/api'
import { normalizeCode } from '@/lib/format'
import type { Meeting } from '@/types'

export default function Join() {
  const { code: rawCode } = useParams()
  const code = normalizeCode(rawCode ?? '')
  const navigate = useNavigate()
  const [meeting, setMeeting] = useState<Meeting | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!code) {
      setError('Meeting code is missing.')
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    apiFetch<{ meeting: Meeting }>(`/api/meetings/by-code/${code}`)
      .then((data) => {
        if (!cancelled) setMeeting(data.meeting)
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [code])

  return (
    <div className="flex min-h-screen items-center justify-center bg-ink px-5 py-16">
      <div className="w-full max-w-lg">
        <div className="mb-10 flex justify-center"><Logo /></div>
        <div className="veloris-panel p-8 sm:p-10">
          <p className="veloris-label">Join meeting</p>
          {loading ? (
            <div className="mt-8 flex items-center gap-3 text-sm text-muted">
              <LoaderCircle size={16} className="animate-spin" /> Looking up meeting…
            </div>
          ) : error ? (
            <>
              <h1 className="mt-4 font-display text-3xl font-semibold tracking-tight">Unable to join</h1>
              <p className="mt-4 text-sm leading-relaxed text-muted">{error}</p>
              <Button className="mt-8" variant="secondary" onClick={() => navigate('/dashboard')}>Go to dashboard</Button>
            </>
          ) : meeting ? (
            <>
              <h1 className="mt-4 font-display text-3xl font-semibold tracking-tight">{meeting.title}</h1>
              <p className="mt-3 text-sm text-muted">Meeting code: <span className="font-mono text-white">{meeting.code}</span></p>
              {meeting.locked && (
                <p className="mt-4 rounded-xl border border-line bg-surface px-4 py-3 text-sm text-muted">
                  This meeting is locked. The host must unlock it before new participants can join.
                </p>
              )}
              <div className="mt-8 flex flex-wrap gap-3">
                <Button onClick={() => navigate(`/meeting/${meeting.id}`)}>
                  Join meeting <ArrowRight size={15} />
                </Button>
                <Button variant="secondary" onClick={() => navigate('/dashboard')}>Dashboard</Button>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  )
}

import { useCallback, useEffect, useState } from 'react'
import { Clock3, Copy, History as HistoryIcon } from 'lucide-react'
import AppShell from '@/components/AppShell'
import Button from '@/components/Button'
import EmptyState from '@/components/EmptyState'
import { apiFetch, errorMessage } from '@/lib/api'
import { formatDateTime } from '@/lib/format'
import { useToast } from '@/hooks/useToast'
import type { ListMeetingsResponse, Meeting } from '@/types'

export default function History() {
  const { notify } = useToast()
  const [meetings, setMeetings] = useState<Meeting[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await apiFetch<ListMeetingsResponse>('/api/meetings')
      setMeetings(data.meetings.filter((m) => m.status !== 'scheduled'))
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setLoading(false)
    }
  }, [notify])

  useEffect(() => {
    void load()
  }, [load])

  const copyInvite = async (meeting: Meeting) => {
    await navigator.clipboard.writeText(`${window.location.origin}/join/${meeting.code}`)
    notify('Invitation link copied.', 'success')
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl">
        <p className="veloris-label">History</p>
        <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight">Past and live meetings</h1>
        <p className="mt-3 text-sm text-muted">Review previous rooms, statuses, and invitation codes.</p>

        <div className="mt-8 space-y-3">
          {loading ? (
            Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-20 animate-pulse rounded-2xl border border-line bg-card/50" />)
          ) : meetings.length ? (
            meetings
              .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
              .map((meeting) => (
                <article key={meeting.id} className="veloris-panel flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex items-center gap-3">
                      <h2 className="truncate font-display text-lg font-medium text-white">{meeting.title}</h2>
                      <span className={`rounded-full px-2.5 py-1 font-display text-[9px] uppercase tracking-wide2 ${
                        meeting.status === 'live' ? 'bg-white text-ink' : 'border border-line text-muted'
                      }`}>
                        {meeting.status}
                      </span>
                    </div>
                    <p className="mt-2 flex items-center gap-2 text-sm text-muted"><Clock3 size={14} /> {formatDateTime(meeting.created_at)}</p>
                    <p className="mt-1 font-mono text-xs text-muted">Code: {meeting.code}</p>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => copyInvite(meeting)}><Copy size={13} /> Copy link</Button>
                </article>
              ))
          ) : (
            <EmptyState icon={HistoryIcon} title="No meeting history yet" description="Meetings you create or join will appear here." />
          )}
        </div>
      </div>
    </AppShell>
  )
}

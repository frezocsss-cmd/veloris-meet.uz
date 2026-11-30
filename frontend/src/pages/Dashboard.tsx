import { FormEvent, useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarDays, Clock3, Copy, Link2, Plus, Search, Video } from 'lucide-react'
import AppShell from '@/components/AppShell'
import Button from '@/components/Button'
import EmptyState from '@/components/EmptyState'
import Modal from '@/components/Modal'
import { InputField, TextareaField } from '@/components/Field'
import { apiFetch, errorMessage } from '@/lib/api'
import { formatDateTime, normalizeCode } from '@/lib/format'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import type { CreateMeetingResponse, ListMeetingsResponse, Meeting } from '@/types'

export default function Dashboard() {
  const { profile } = useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()
  const [meetings, setMeetings] = useState<Meeting[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [joinCode, setJoinCode] = useState('')
  const [creating, setCreating] = useState(false)

  const [scheduleOpen, setScheduleOpen] = useState(false)
  const [scheduleTitle, setScheduleTitle] = useState('')
  const [scheduleAt, setScheduleAt] = useState('')
  const [scheduleDescription, setScheduleDescription] = useState('')
  const [scheduling, setScheduling] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await apiFetch<ListMeetingsResponse>('/api/meetings')
      setMeetings(data.meetings)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const now = Date.now()
  const upcoming = meetings
    .filter((meeting) => meeting.status === 'scheduled' && meeting.scheduled_at && new Date(meeting.scheduled_at).getTime() >= now - 3600000)
    .sort((a, b) => new Date(a.scheduled_at ?? 0).getTime() - new Date(b.scheduled_at ?? 0).getTime())
    .slice(0, 4)
  const recent = meetings
    .filter((meeting) => meeting.status !== 'scheduled')
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 5)

  const createInstant = async () => {
    setCreating(true)
    try {
      const data = await apiFetch<CreateMeetingResponse>('/api/meetings', {
        method: 'POST',
        body: { title: `${profile?.full_name?.split(' ')[0] ?? 'Veloris'} Meeting` },
      })
      notify('Meeting room created.', 'success')
      navigate(`/meeting/${data.meeting.id}`)
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setCreating(false)
    }
  }

  const joinByCode = (event: FormEvent) => {
    event.preventDefault()
    const code = normalizeCode(joinCode)
    if (code.length < 6) return notify('Enter a valid meeting code.', 'error')
    navigate(`/join/${code}`)
  }

  const scheduleMeeting = async (event: FormEvent) => {
    event.preventDefault()
    if (!scheduleTitle.trim()) return notify('Meeting title is required.', 'error')
    if (!scheduleAt) return notify('Select a date and time.', 'error')
    setScheduling(true)
    try {
      const data = await apiFetch<CreateMeetingResponse>('/api/meetings', {
        method: 'POST',
        body: {
          title: scheduleTitle.trim(),
          description: scheduleDescription.trim() || null,
          scheduled_at: new Date(scheduleAt).toISOString(),
        },
      })
      setMeetings((current) => [data.meeting, ...current])
      setScheduleOpen(false)
      setScheduleTitle('')
      setScheduleAt('')
      setScheduleDescription('')
      notify('Meeting scheduled.', 'success')
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setScheduling(false)
    }
  }

  const copyInvite = async (meeting: Meeting) => {
    const url = `${window.location.origin}/join/${meeting.code}`
    await navigator.clipboard.writeText(url)
    notify('Invitation link copied.', 'success')
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="veloris-label">Dashboard</p>
            <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight text-white sm:text-5xl">
              Welcome, {profile?.full_name?.split(' ')[0] ?? 'there'}.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
              Create a room, join with a code, or schedule your next conversation. Every meeting runs on real LiveKit connections.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => setScheduleOpen(true)} variant="secondary">
              <CalendarDays size={15} /> Schedule
            </Button>
            <Button onClick={createInstant} loading={creating}>
              <Plus size={15} /> New meeting
            </Button>
          </div>
        </div>

        <div className="mt-10 grid gap-4 lg:grid-cols-3">
          <button
            type="button"
            onClick={createInstant}
            className="veloris-panel group p-6 text-left transition-all duration-300 hover:border-white/25 hover:bg-card"
          >
            <span className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-ink">
              <Video size={20} />
            </span>
            <h2 className="font-display text-xl font-medium text-white">Start instant meeting</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">Create a live room and share the invitation link immediately.</p>
          </button>

          <form onSubmit={joinByCode} className="veloris-panel p-6">
            <span className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-surface text-white">
              <Search size={20} strokeWidth={1.6} />
            </span>
            <h2 className="font-display text-xl font-medium text-white">Join with code</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">Enter a meeting code or invitation code to join.</p>
            <div className="mt-5 flex gap-2">
              <input
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="ABCD-EFGH"
                className="veloris-input"
                aria-label="Meeting code"
              />
              <Button type="submit" variant="secondary" className="shrink-0 px-4">Join</Button>
            </div>
          </form>

          <button
            type="button"
            onClick={() => setScheduleOpen(true)}
            className="veloris-panel group p-6 text-left transition-all duration-300 hover:border-white/25 hover:bg-card"
          >
            <span className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-surface text-white">
              <CalendarDays size={20} strokeWidth={1.6} />
            </span>
            <h2 className="font-display text-xl font-medium text-white">Schedule meeting</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">Plan ahead with a title, time, description, and invitation link.</p>
          </button>
        </div>

        {error && <div className="mt-8 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">{error}</div>}

        <div className="mt-10 grid gap-8 xl:grid-cols-[1.15fr_0.85fr]">
          <section>
            <div className="mb-5 flex items-center justify-between">
              <div>
                <p className="veloris-label">Upcoming</p>
                <h2 className="mt-2 font-display text-2xl font-medium">Scheduled meetings</h2>
              </div>
            </div>
            <div className="space-y-3">
              {loading ? (
                Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-24 animate-pulse rounded-2xl border border-line bg-card/50" />)
              ) : upcoming.length ? (
                upcoming.map((meeting) => (
                  <article key={meeting.id} className="veloris-panel flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <h3 className="truncate font-display text-lg font-medium text-white">{meeting.title}</h3>
                      <p className="mt-1 flex items-center gap-2 text-sm text-muted">
                        <Clock3 size={14} /> {formatDateTime(meeting.scheduled_at)}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <Button variant="secondary" size="sm" onClick={() => copyInvite(meeting)}><Copy size={13} /> Copy</Button>
                      <Button size="sm" onClick={() => navigate(`/meeting/${meeting.id}`)}>Join</Button>
                    </div>
                  </article>
                ))
              ) : (
                <EmptyState icon={CalendarDays} title="No upcoming meetings" description="Schedule a meeting to see it here with an invitation link." />
              )}
            </div>
          </section>

          <section>
            <div className="mb-5">
              <p className="veloris-label">Recent</p>
              <h2 className="mt-2 font-display text-2xl font-medium">Meeting history</h2>
            </div>
            <div className="veloris-panel divide-y divide-line overflow-hidden">
              {loading ? (
                <div className="p-6 text-sm text-muted">Loading meetings…</div>
              ) : recent.length ? (
                recent.map((meeting) => (
                  <div key={meeting.id} className="flex items-center gap-4 p-4 sm:p-5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-white">{meeting.title}</p>
                      <p className="mt-1 text-xs text-muted">
                        {formatDateTime(meeting.created_at)} · <span className="uppercase tracking-wide2">{meeting.status}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyInvite(meeting)}
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-muted hover:bg-white/5 hover:text-white"
                      aria-label="Copy invitation link"
                    >
                      <Link2 size={15} />
                    </button>
                  </div>
                ))
              ) : (
                <div className="p-6 text-sm text-muted">Your recent meetings will appear here.</div>
              )}
            </div>
          </section>
        </div>
      </div>

      <Modal open={scheduleOpen} onClose={() => setScheduleOpen(false)} title="Schedule meeting" description="Create a meeting with a unique invitation link.">
        <form className="space-y-5" onSubmit={scheduleMeeting}>
          <InputField label="Title" value={scheduleTitle} onChange={(e) => setScheduleTitle(e.target.value)} placeholder="Product review" required />
          <InputField label="Date and time" type="datetime-local" value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} required />
          <TextareaField label="Description" value={scheduleDescription} onChange={(e) => setScheduleDescription(e.target.value)} placeholder="Optional agenda or notes" />
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={() => setScheduleOpen(false)}>Cancel</Button>
            <Button type="submit" loading={scheduling}>Schedule meeting</Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  )
}

import { FormEvent, useCallback, useEffect, useState } from 'react'
import { CalendarDays, Copy, Pencil } from 'lucide-react'
import AppShell from '@/components/AppShell'
import Button from '@/components/Button'
import EmptyState from '@/components/EmptyState'
import Modal from '@/components/Modal'
import { InputField, TextareaField } from '@/components/Field'
import { apiFetch, errorMessage } from '@/lib/api'
import { formatDateTime, toLocalInputValue } from '@/lib/format'
import { useToast } from '@/hooks/useToast'
import type { CreateMeetingResponse, ListMeetingsResponse, Meeting } from '@/types'

export default function Schedule() {
  const { notify } = useToast()
  const [meetings, setMeetings] = useState<Meeting[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Meeting | null>(null)
  const [title, setTitle] = useState('')
  const [scheduledAt, setScheduledAt] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await apiFetch<ListMeetingsResponse>('/api/meetings')
      setMeetings(data.meetings.filter((m) => m.status === 'scheduled'))
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setLoading(false)
    }
  }, [notify])

  useEffect(() => {
    void load()
  }, [load])

  const openCreate = () => {
    setEditing(null)
    setTitle('')
    setScheduledAt('')
    setDescription('')
    setOpen(true)
  }

  const openEdit = (meeting: Meeting) => {
    setEditing(meeting)
    setTitle(meeting.title)
    setScheduledAt(meeting.scheduled_at ? toLocalInputValue(new Date(meeting.scheduled_at)) : '')
    setDescription(meeting.description ?? '')
    setOpen(true)
  }

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (!title.trim() || !scheduledAt) return notify('Title and date/time are required.', 'error')
    setSaving(true)
    try {
      if (editing) {
        const data = await apiFetch<{ meeting: Meeting }>(`/api/meetings/${editing.id}`, {
          method: 'PATCH',
          body: { title: title.trim(), description: description.trim() || null, scheduled_at: new Date(scheduledAt).toISOString() },
        })
        setMeetings((current) => current.map((m) => (m.id === editing.id ? data.meeting : m)))
        notify('Meeting updated.', 'success')
      } else {
        const data = await apiFetch<CreateMeetingResponse>('/api/meetings', {
          method: 'POST',
          body: { title: title.trim(), description: description.trim() || null, scheduled_at: new Date(scheduledAt).toISOString() },
        })
        setMeetings((current) => [data.meeting, ...current])
        notify('Meeting scheduled.', 'success')
      }
      setOpen(false)
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  const copyInvite = async (meeting: Meeting) => {
    await navigator.clipboard.writeText(`${window.location.origin}/join/${meeting.code}`)
    notify('Invitation link copied.', 'success')
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="veloris-label">Schedule</p>
            <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight">Upcoming meetings</h1>
            <p className="mt-3 text-sm text-muted">Plan meetings, share invitation links, and keep your team aligned.</p>
          </div>
          <Button onClick={openCreate}><CalendarDays size={15} /> Schedule meeting</Button>
        </div>

        <div className="mt-8 space-y-3">
          {loading ? (
            Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-24 animate-pulse rounded-2xl border border-line bg-card/50" />)
          ) : meetings.length ? (
            meetings
              .sort((a, b) => new Date(a.scheduled_at ?? 0).getTime() - new Date(b.scheduled_at ?? 0).getTime())
              .map((meeting) => (
                <article key={meeting.id} className="veloris-panel flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between">
                  <div className="min-w-0">
                    <p className="font-display text-lg font-medium text-white">{meeting.title}</p>
                    <p className="mt-1 text-sm text-muted">{formatDateTime(meeting.scheduled_at)}</p>
                    {meeting.description && <p className="mt-2 text-sm text-muted/80">{meeting.description}</p>}
                    <p className="mt-3 font-mono text-xs text-muted">Code: {meeting.code}</p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <Button variant="secondary" size="sm" onClick={() => copyInvite(meeting)}><Copy size={13} /> Copy link</Button>
                    <Button variant="secondary" size="sm" onClick={() => openEdit(meeting)}><Pencil size={13} /> Edit</Button>
                  </div>
                </article>
              ))
          ) : (
            <EmptyState icon={CalendarDays} title="No scheduled meetings" description="Create a meeting with a date, time, and invitation link." action={<Button onClick={openCreate}>Schedule meeting</Button>} />
          )}
        </div>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit meeting' : 'Schedule meeting'} description="VELORIS MEET stores scheduled meetings in Supabase.">
        <form className="space-y-5" onSubmit={save}>
          <InputField label="Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          <InputField label="Date and time" type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} required />
          <TextareaField label="Description" value={description} onChange={(e) => setDescription(e.target.value)} />
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>{editing ? 'Save changes' : 'Schedule meeting'}</Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  )
}

import { FormEvent, useMemo, useRef, useState } from 'react'
import { Send } from 'lucide-react'
import type { ChatMessage } from '@/types'
import { formatTime } from '@/lib/format'

export default function ChatPanel({
  messages,
  sending,
  onSend,
}: {
  messages: ChatMessage[]
  sending: boolean
  onSend: (body: string) => Promise<void>
}) {
  const [draft, setDraft] = useState('')
  const listRef = useRef<HTMLDivElement>(null)

  const sorted = useMemo(
    () => [...messages].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()),
    [messages],
  )

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const body = draft.trim()
    if (!body) return
    setDraft('')
    await onSend(body)
    window.requestAnimationFrame(() => {
      listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
    })
  }

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-line px-4 py-4">
        <p className="veloris-label">Chat</p>
        <p className="mt-1 text-sm text-muted">Messages are visible to participants in this session.</p>
      </div>
      <div ref={listRef} className="no-scrollbar flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {!sorted.length && <p className="text-sm text-muted">No messages yet. Start the conversation.</p>}
        {sorted.map((message) => (
          <div key={message.id} className="rounded-2xl border border-line/70 bg-surface/70 px-4 py-3">
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <p className="truncate text-xs font-medium text-white">{message.sender_name}</p>
              <p className="shrink-0 text-[10px] text-muted">{formatTime(message.created_at)}</p>
            </div>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-white/85">{message.body}</p>
          </div>
        ))}
      </div>
      <form onSubmit={submit} className="border-t border-line p-4">
        <div className="flex gap-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={2000}
            placeholder="Write a message"
            className="veloris-input flex-1"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            aria-label="Send message"
            className="veloris-button-primary px-4"
          >
            <Send size={15} />
          </button>
        </div>
      </form>
    </div>
  )
}

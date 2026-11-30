import { Crown, UserX, VolumeX } from 'lucide-react'
import Avatar from '@/components/Avatar'
import type { MeetingParticipant } from '@/types'

export default function ParticipantsPanel({
  participants,
  hostId,
  localIdentity,
  isHost,
  onMute,
  onRemove,
}: {
  participants: MeetingParticipant[]
  hostId: string | undefined
  localIdentity: string | null
  isHost: boolean
  onMute: (identity: string) => Promise<void>
  onRemove: (identity: string) => Promise<void>
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-line px-4 py-4">
        <p className="veloris-label">Participants</p>
        <p className="mt-1 text-sm text-muted">{participants.length} in this meeting</p>
      </div>
      <div className="no-scrollbar flex-1 space-y-2 overflow-y-auto px-4 py-4">
        {participants.map((participant) => {
          const identity = participant.user_id
          const isParticipantHost = identity === hostId
          return (
            <div key={participant.id} className="flex items-center gap-3 rounded-2xl border border-line/70 bg-surface/60 p-3">
              <Avatar name={participant.display_name} src={participant.profile?.avatar_url} size={38} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-white">
                  {participant.display_name}
                  {identity === localIdentity && <span className="text-muted"> (You)</span>}
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-[10px] uppercase tracking-wide2 text-muted">
                  {isParticipantHost && <><Crown size={10} /> Host</>} {participant.status}
                </p>
              </div>
              {isHost && !isParticipantHost && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void onMute(identity)}
                    aria-label={`Mute ${participant.display_name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-white/5 hover:text-white"
                  >
                    <VolumeX size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void onRemove(identity)}
                    aria-label={`Remove ${participant.display_name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-red-300/80 hover:bg-red-500/10 hover:text-red-200"
                  >
                    <UserX size={15} />
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

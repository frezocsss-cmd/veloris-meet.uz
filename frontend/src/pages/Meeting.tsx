import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ConnectionState,
  ParticipantEvent,
  Room,
  RoomEvent,
  Track,
  type LocalAudioTrack,
  type LocalTrackPublication,
  type LocalVideoTrack,
  type Participant,
  type RemoteTrackPublication,
} from 'livekit-client'
import {
  Copy,
  Link2,
  LoaderCircle,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Settings2,
  Shield,
  Unlock,
  Users,
  Video,
  VideoOff,
  WifiOff,
} from 'lucide-react'
import ControlButton from '@/components/meeting/ControlButton'
import ChatPanel from '@/components/meeting/ChatPanel'
import ParticipantsPanel from '@/components/meeting/ParticipantsPanel'
import DeviceSettings from '@/components/meeting/DeviceSettings'
import Modal from '@/components/Modal'
import Button from '@/components/Button'
import Logo from '@/components/Logo'
import Avatar from '@/components/Avatar'
import { apiFetch, ApiError, errorMessage } from '@/lib/api'
import { formatClock } from '@/lib/format'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import type { ChatDataPayload, ChatMessage, JoinMeetingResponse, Meeting as MeetingRecord, MeetingParticipant } from '@/types'

type SidePanel = 'chat' | 'participants' | null

interface TileData {
  participant: Participant
  isLocal: boolean
}

function participantName(participant: Participant): string {
  return participant.name || participant.identity.slice(0, 8)
}


function VideoSurface({ participant, mirror }: { participant: Participant; mirror: boolean }) {
  const ref = useRef<HTMLVideoElement>(null)
  const [hasVideo, setHasVideo] = useState(false)

  useEffect(() => {
    const publication = participant.getTrackPublication(Track.Source.Camera) as RemoteTrackPublication | LocalTrackPublication | undefined
    const track = publication?.track
    const element = ref.current

    const sync = () => {
      const currentPub = participant.getTrackPublication(Track.Source.Camera)
      const currentTrack = currentPub?.track
      const visible = Boolean(currentTrack && !currentPub?.isMuted)
      setHasVideo(visible)
      if (element && currentTrack) {
        currentTrack.attach(element)
      } else if (element) {
        element.srcObject = null
      }
    }

    sync()
    participant.on(ParticipantEvent.TrackSubscribed, sync)
    participant.on(ParticipantEvent.TrackUnsubscribed, sync)
    participant.on(ParticipantEvent.TrackMuted, sync)
    participant.on(ParticipantEvent.TrackUnmuted, sync)
    participant.on(ParticipantEvent.LocalTrackPublished, sync)

    return () => {
      participant.off(ParticipantEvent.TrackSubscribed, sync)
      participant.off(ParticipantEvent.TrackUnsubscribed, sync)
      participant.off(ParticipantEvent.TrackMuted, sync)
      participant.off(ParticipantEvent.TrackUnmuted, sync)
      participant.off(ParticipantEvent.LocalTrackPublished, sync)
      if (track && element) track.detach(element)
    }
  }, [participant])

  return (
    <div className="relative h-full w-full overflow-hidden rounded-2xl border border-line bg-[#141414]">
      <video
        ref={ref}
        autoPlay
        playsInline
        muted={participant.isLocal}
        className={`h-full w-full object-cover ${hasVideo ? 'opacity-100' : 'opacity-0'} ${mirror ? '-scale-x-100' : ''}`}
      />
      {!hasVideo && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.08),transparent_55%),linear-gradient(180deg,#202020,#121212)]">
          <Avatar name={participantName(participant)} size={72} />
          <p className="font-display text-sm uppercase tracking-wide2 text-white/80">{participantName(participant)}</p>
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/70 to-transparent" />
      <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-lg border border-white/10 bg-black/45 px-2.5 py-1.5 backdrop-blur-md">
        {participant.isMicrophoneEnabled ? <Mic size={12} className="text-white/80" /> : <MicOff size={12} className="text-red-300" />}
        <span className="max-w-[180px] truncate font-display text-[10px] uppercase tracking-wide2 text-white">
          {participantName(participant)}{participant.isLocal ? ' (You)' : ''}
        </span>
      </div>
    </div>
  )
}

export default function Meeting() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { notify } = useToast()
  const { user, profile } = useAuth()

  const [meeting, setMeeting] = useState<MeetingRecord | null>(null)
  const [joinInfo, setJoinInfo] = useState<JoinMeetingResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [connectionState, setConnectionState] = useState<ConnectionState>(ConnectionState.Disconnected)
  const [room] = useState(() => new Room({ adaptiveStream: true, dynacast: true }))
  const [participants, setParticipants] = useState<Participant[]>([])
  const [activeSpeakerId, setActiveSpeakerId] = useState<string | null>(null)
  const [micEnabled, setMicEnabled] = useState(true)
  const [camEnabled, setCamEnabled] = useState(true)
  const [screenSharing, setScreenSharing] = useState(false)
  const [panel, setPanel] = useState<SidePanel>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [dbParticipants, setDbParticipants] = useState<MeetingParticipant[]>([])
  const [deviceOpen, setDeviceOpen] = useState(false)
  const [endConfirmOpen, setEndConfirmOpen] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [ending, setEnding] = useState(false)
  const [locked, setLocked] = useState(false)
  // Bumping this re-runs the join effect (used by the Reconnect button).
  const [retryKey, setRetryKey] = useState(0)

  const joinedAt = useRef<number>(Date.now())
  const seenMessages = useRef<Set<string>>(new Set())

  // The display name is only needed when joining. Reading it from a ref keeps
  // the join effect from reconnecting whenever the profile finishes loading.
  const displayNameRef = useRef(profile?.full_name ?? user?.email ?? 'Member')
  useEffect(() => {
    displayNameRef.current = profile?.full_name ?? user?.email ?? 'Member'
  }, [profile?.full_name, user?.email])

  const isHost = Boolean(joinInfo?.isHost || (meeting && user && meeting.host_id === user.id))

  const refreshParticipants = useCallback((r: Room) => {
    const remotes = Array.from(r.remoteParticipants.values())
    setParticipants([r.localParticipant, ...remotes])
  }, [])

  const loadDbParticipants = useCallback(async (meetingId: string) => {
    try {
      const data = await apiFetch<{ participants: MeetingParticipant[] }>(`/api/meetings/${meetingId}/participants`)
      setDbParticipants(data.participants)
    } catch {
      // Non-fatal; live participant tiles remain authoritative.
    }
  }, [])

  const loadMessages = useCallback(async (meetingId: string) => {
    try {
      const data = await apiFetch<{ messages: ChatMessage[] }>(`/api/meetings/${meetingId}/messages`)
      setMessages((current) => {
        const next = [...current]
        for (const message of data.messages) {
          if (!seenMessages.current.has(message.id)) {
            seenMessages.current.add(message.id)
            next.push(message)
          }
        }
        return next.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
      })
    } catch {
      // Chat history is best-effort during active meeting.
    }
  }, [])

  useEffect(() => {
    if (!id) return
    let cancelled = false
    const run = async () => {
      setLoading(true)
      setError(null)
      joinedAt.current = Date.now()
      try {
        const joined = await apiFetch<JoinMeetingResponse>(`/api/meetings/${id}/join`, {
          method: 'POST',
          body: { display_name: displayNameRef.current },
        })
        if (cancelled) return
        setMeeting(joined.meeting)
        setJoinInfo(joined)
        setLocked(joined.meeting.locked)

        const token = joined.token
        const url = joined.url
        if (!token || !url) throw new Error('The server did not return a LiveKit token. Check backend LiveKit configuration.')

        room.on(RoomEvent.ConnectionStateChanged, (state: ConnectionState) => setConnectionState(state))
        room.on(RoomEvent.ParticipantConnected, () => refreshParticipants(room))
        room.on(RoomEvent.ParticipantDisconnected, () => {
          refreshParticipants(room)
          void loadDbParticipants(id)
        })
        room.on(RoomEvent.TrackSubscribed, () => refreshParticipants(room))
        room.on(RoomEvent.TrackUnsubscribed, () => refreshParticipants(room))
        room.on(RoomEvent.TrackMuted, () => refreshParticipants(room))
        room.on(RoomEvent.TrackUnmuted, () => refreshParticipants(room))
        room.on(RoomEvent.LocalTrackPublished, () => refreshParticipants(room))
        room.on(RoomEvent.LocalTrackUnpublished, () => refreshParticipants(room))
        room.on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
          setActiveSpeakerId(speakers[0]?.identity ?? null)
        })
        room.on(RoomEvent.DataReceived, (payload) => {
          try {
            const text = new TextDecoder().decode(payload)
            const data = JSON.parse(text) as ChatDataPayload | { kind: string }
            if (data.kind === 'chat') {
              const chat = data as ChatDataPayload
              if (seenMessages.current.has(chat.id)) return
              seenMessages.current.add(chat.id)
              setMessages((current) => [...current, {
                id: chat.id,
                meeting_id: id,
                sender_id: chat.senderId,
                sender_name: chat.senderName,
                body: chat.body,
                created_at: chat.createdAt,
              }])
            }
            if (data.kind === 'meeting-ended') {
              notify('The host ended the meeting.', 'info')
              navigate('/dashboard')
            }
          } catch {
            // Ignore malformed data payloads.
          }
        })
        room.on(RoomEvent.Disconnected, (reason) => {
          if (reason) notify(`Disconnected: ${String(reason)}`, 'error')
        })

        await room.connect(url, token, { autoSubscribe: true })
        await room.localParticipant.setMicrophoneEnabled(true).catch(() => setMicEnabled(false))
        await room.localParticipant.setCameraEnabled(true).catch(() => setCamEnabled(false))
        setMicEnabled(room.localParticipant.isMicrophoneEnabled)
        setCamEnabled(room.localParticipant.isCameraEnabled)
        refreshParticipants(room)
        void loadMessages(id)
        void loadDbParticipants(id)
      } catch (err) {
        if (cancelled) return
        if (err instanceof ApiError) {
          if (err.code === 'MEETING_LOCKED') setError('This meeting is locked by the host.')
          else if (err.status === 401) setError('Your session expired. Please sign in again and rejoin.')
          else if (err.status === 403) setError('You do not have permission to join this meeting.')
          else if (err.status === 404) setError('This meeting was not found or has already ended.')
          else setError(errorMessage(err))
        } else {
          setError(errorMessage(err))
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void run()

    return () => {
      cancelled = true
      room.removeAllListeners()
      room.disconnect()
    }
  }, [id, loadDbParticipants, loadMessages, navigate, notify, refreshParticipants, retryKey, room])

  useEffect(() => {
    const timer = window.setInterval(() => setElapsed(Math.floor((Date.now() - joinedAt.current) / 1000)), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!id) return
    const timer = window.setInterval(() => void loadDbParticipants(id), 15000)
    return () => window.clearInterval(timer)
  }, [id, loadDbParticipants])

  const tiles: TileData[] = useMemo(() => participants.map((participant) => ({ participant, isLocal: participant.isLocal })), [participants])

  const connectionLabel = useMemo(() => {
    switch (connectionState) {
      case ConnectionState.Connected:
        return 'Connected'
      case ConnectionState.Reconnecting:
      case ConnectionState.SignalReconnecting:
        return 'Reconnecting…'
      case ConnectionState.Connecting:
        return 'Connecting…'
      case ConnectionState.Disconnected:
        return 'Disconnected'
      default:
        return 'Connecting…'
    }
  }, [connectionState])

  const reconnect = useCallback(() => setRetryKey((key) => key + 1), [])

  const toggleMic = async () => {
    try {
      const next = !room.localParticipant.isMicrophoneEnabled
      await room.localParticipant.setMicrophoneEnabled(next)
      setMicEnabled(next)
    } catch (err) {
      notify(errorMessage(err), 'error')
    }
  }

  const toggleCam = async () => {
    try {
      const next = !room.localParticipant.isCameraEnabled
      await room.localParticipant.setCameraEnabled(next)
      setCamEnabled(next)
    } catch (err) {
      notify(errorMessage(err), 'error')
    }
  }

  const toggleScreen = async () => {
    try {
      const next = !room.localParticipant.isScreenShareEnabled
      await room.localParticipant.setScreenShareEnabled(next, { audio: false })
      setScreenSharing(next)
    } catch (err) {
      notify(errorMessage(err), 'error')
    }
  }

  const sendChat = async (body: string) => {
    if (!id || !user) return
    const message: ChatMessage = {
      id: crypto.randomUUID(),
      meeting_id: id,
      sender_id: user.id,
      sender_name: profile?.full_name || user.email || 'Member',
      body,
      created_at: new Date().toISOString(),
    }
    seenMessages.current.add(message.id)
    setMessages((current) => [...current, message])

    const payload: ChatDataPayload = {
      kind: 'chat',
      id: message.id,
      body: message.body,
      senderId: message.sender_id,
      senderName: message.sender_name,
      createdAt: message.created_at,
    }
    try {
      await room.localParticipant.publishData(new TextEncoder().encode(JSON.stringify(payload)), { reliable: true })
    } catch {
      // REST persistence still happens below.
    }
    try {
      await apiFetch(`/api/meetings/${id}/messages`, { method: 'POST', body: { id: message.id, body: message.body } })
    } catch (err) {
      notify(`Message sent live, but not saved: ${errorMessage(err)}`, 'error')
    }
  }

  const copyInvite = async () => {
    if (!meeting) return
    await navigator.clipboard.writeText(`${window.location.origin}/join/${meeting.code}`)
    notify('Invitation link copied.', 'success')
  }

  const leaveMeeting = async () => {
    room.disconnect()
    navigate('/dashboard')
  }

  const endMeeting = async () => {
    if (!id) return
    setEnding(true)
    try {
      await apiFetch(`/api/meetings/${id}/end`, { method: 'POST' })
      const payload = JSON.stringify({ kind: 'meeting-ended', meetingId: id })
      await room.localParticipant.publishData(new TextEncoder().encode(payload), { reliable: true }).catch(() => undefined)
      room.disconnect()
      notify('Meeting ended for everyone.', 'success')
      navigate('/dashboard')
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setEnding(false)
      setEndConfirmOpen(false)
    }
  }

  const muteParticipant = async (identity: string) => {
    if (!id) return
    try {
      await apiFetch(`/api/meetings/${id}/participants/${encodeURIComponent(identity)}`, {
        method: 'PATCH',
        body: { muted: true },
      })
      notify('Participant muted.', 'success')
    } catch (err) {
      notify(errorMessage(err), 'error')
    }
  }

  const removeParticipant = async (identity: string) => {
    if (!id) return
    if (!window.confirm('Remove this participant from the meeting?')) return
    try {
      await apiFetch(`/api/meetings/${id}/participants/${encodeURIComponent(identity)}`, { method: 'DELETE' })
      notify('Participant removed.', 'success')
      void loadDbParticipants(id)
    } catch (err) {
      notify(errorMessage(err), 'error')
    }
  }

  const toggleLock = async () => {
    if (!id) return
    try {
      const data = await apiFetch<{ meeting: MeetingRecord }>(`/api/meetings/${id}`, {
        method: 'PATCH',
        body: { locked: !locked },
      })
      setLocked(data.meeting.locked)
      notify(data.meeting.locked ? 'Meeting locked.' : 'Meeting unlocked.', 'success')
    } catch (err) {
      notify(errorMessage(err), 'error')
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-ink text-white">
        <Logo />
        <div className="flex items-center gap-3 text-sm text-muted"><LoaderCircle size={16} className="animate-spin" /> Connecting to meeting…</div>
      </div>
    )
  }

  if (error || !meeting) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink px-5">
        <div className="veloris-panel w-full max-w-lg p-8 text-center">
          <p className="veloris-label">Meeting unavailable</p>
          <h1 className="mt-4 font-display text-3xl font-semibold">Unable to join</h1>
          <p className="mt-4 text-sm text-muted">{error ?? 'Meeting not found.'}</p>
          <Button className="mt-8" onClick={() => navigate('/dashboard')}>Back to dashboard</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-[100svh] flex-col bg-[#050505] text-white">
      <header className="flex items-center justify-between gap-4 border-b border-line/70 bg-ink/85 px-4 py-3 backdrop-blur-xl sm:px-6">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <Logo size={28} showWordmark={false} to="/dashboard" />
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-medium sm:text-base">{meeting.title}</p>
              <p className="text-[11px] text-muted">{formatClock(elapsed)} · {connectionLabel}</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {connectionState === ConnectionState.Reconnecting && (
            <span className="hidden items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200 sm:flex">
              <WifiOff size={14} /> Reconnecting
            </span>
          )}
          <button type="button" onClick={copyInvite} className="veloris-button-secondary hidden px-4 py-2.5 sm:inline-flex">
            <Copy size={14} /> Copy invite
          </button>
          {isHost && (
            <button type="button" onClick={toggleLock} className="veloris-button-secondary hidden px-4 py-2.5 md:inline-flex">
              {locked ? <Lock size={14} /> : <Unlock size={14} />} {locked ? 'Locked' : 'Lock'}
            </button>
          )}
        </div>
      </header>

      {connectionState === ConnectionState.Disconnected && (
        <div className="flex flex-wrap items-center justify-center gap-3 border-b border-red-500/30 bg-red-500/10 px-4 py-2 text-xs text-red-200">
          <span className="flex items-center gap-2"><WifiOff size={14} /> Disconnected from the meeting.</span>
          <button
            type="button"
            onClick={reconnect}
            className="rounded-md border border-red-400/40 px-2.5 py-1 font-medium text-red-100 transition hover:bg-red-500/20"
          >
            Reconnect
          </button>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        <main className="min-h-0 flex-1 p-3 sm:p-4">
          <div className={`grid h-full min-h-0 gap-3 ${tiles.length <= 1 ? 'grid-cols-1' : tiles.length === 2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'}`}>
            {tiles.map(({ participant }) => (
              <div key={participant.identity} className={`min-h-[180px] ${activeSpeakerId === participant.identity ? 'veloris-speaking rounded-2xl' : ''}`}>
                <VideoSurface participant={participant} mirror={participant.isLocal} />
              </div>
            ))}
          </div>
        </main>

        {panel && (
          <aside className="hidden w-[360px] shrink-0 border-l border-line bg-[#0d0d0d] lg:flex lg:flex-col">
            {panel === 'chat' ? (
              <ChatPanel messages={messages} sending={false} onSend={sendChat} />
            ) : (
              <ParticipantsPanel
                participants={dbParticipants.length ? dbParticipants : participants.map((p) => ({
                  id: p.identity,
                  meeting_id: meeting.id,
                  user_id: p.identity,
                  display_name: participantName(p),
                  status: 'joined',
                  joined_at: null,
                  left_at: null,
                  created_at: new Date().toISOString(),
                }))}
                hostId={meeting.host_id}
                localIdentity={user?.id ?? null}
                isHost={isHost}
                onMute={muteParticipant}
                onRemove={removeParticipant}
              />
            )}
          </aside>
        )}
      </div>

      {/* Mobile panel sheet */}
      {panel && (
        <div className="border-t border-line bg-[#0d0d0d] lg:hidden" style={{ height: 'min(45svh, 420px)' }}>
          {panel === 'chat' ? (
            <ChatPanel messages={messages} sending={false} onSend={sendChat} />
          ) : (
            <ParticipantsPanel
              participants={dbParticipants.length ? dbParticipants : participants.map((p) => ({
                id: p.identity, meeting_id: meeting.id, user_id: p.identity, display_name: participantName(p),
                status: 'joined', joined_at: null, left_at: null, created_at: new Date().toISOString(),
              }))}
              hostId={meeting.host_id}
              localIdentity={user?.id ?? null}
              isHost={isHost}
              onMute={muteParticipant}
              onRemove={removeParticipant}
            />
          )}
        </div>
      )}

      <footer className="border-t border-line/70 bg-ink/90 px-3 py-3 backdrop-blur-xl sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-2 sm:gap-3">
          <ControlButton icon={micEnabled ? Mic : MicOff} label={micEnabled ? 'Mute' : 'Unmute'} active={micEnabled} onClick={() => void toggleMic()} />
          <ControlButton icon={camEnabled ? Video : VideoOff} label={camEnabled ? 'Camera' : 'Camera on'} active={camEnabled} onClick={() => void toggleCam()} />
          <ControlButton icon={MonitorUp} label={screenSharing ? 'Stop share' : 'Share'} active={!screenSharing} onClick={() => void toggleScreen()} />
          <ControlButton icon={MessageSquare} label="Chat" active={panel !== 'chat'} onClick={() => setPanel((p) => (p === 'chat' ? null : 'chat'))} />
          <ControlButton icon={Users} label="People" active={panel !== 'participants'} onClick={() => setPanel((p) => (p === 'participants' ? null : 'participants'))} />
          <ControlButton icon={Link2} label="Invite" onClick={() => void copyInvite()} />
          <ControlButton icon={Settings2} label="Devices" onClick={() => setDeviceOpen(true)} />
          {isHost && <ControlButton icon={Shield} label="End all" danger onClick={() => setEndConfirmOpen(true)} />}
          <ControlButton icon={PhoneOff} label="Leave" danger onClick={() => void leaveMeeting()} />
        </div>
      </footer>

      <Modal open={deviceOpen} onClose={() => setDeviceOpen(false)} title="Device settings" description="Choose the microphone and camera used for this meeting.">
        <DeviceSettings
          audioTrack={(room.localParticipant.getTrackPublication(Track.Source.Microphone)?.track as LocalAudioTrack | undefined) ?? null}
          videoTrack={(room.localParticipant.getTrackPublication(Track.Source.Camera)?.track as LocalVideoTrack | undefined) ?? null}
          onClose={() => setDeviceOpen(false)}
        />
      </Modal>

      <Modal open={endConfirmOpen} onClose={() => setEndConfirmOpen(false)} title="End meeting for everyone?" description="This disconnects all participants and marks the meeting as ended.">
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setEndConfirmOpen(false)}>Cancel</Button>
          <Button variant="danger" loading={ending} onClick={() => void endMeeting()}>End meeting</Button>
        </div>
      </Modal>
    </div>
  )
}

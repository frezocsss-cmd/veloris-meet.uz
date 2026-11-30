/**
 * Server-side mirror of `shared/types/index.ts`.
 *
 * The frontend and backend share these contracts; the definitions are copied
 * here (rather than imported across package roots) so the backend remains a
 * self-contained deployable unit while staying wire-compatible.
 */

export type MeetingStatus = 'scheduled' | 'live' | 'ended'
export type ParticipantStatus = 'waiting' | 'joined' | 'left'

export interface Profile {
  id: string
  email: string
  full_name: string
  avatar_url: string | null
  created_at: string
  updated_at: string
}

export interface Meeting {
  id: string
  code: string
  title: string
  description: string | null
  host_id: string
  scheduled_at: string | null
  starts_at: string | null
  ends_at: string | null
  status: MeetingStatus
  locked: boolean
  created_at: string
  updated_at: string
  host?: Profile | null
  participant_count?: number
}

export interface MeetingParticipant {
  id: string
  meeting_id: string
  user_id: string
  display_name: string
  status: ParticipantStatus
  joined_at: string | null
  left_at: string | null
  created_at: string
  profile?: Profile | null
}

export interface ChatMessage {
  id: string
  meeting_id: string
  sender_id: string
  sender_name: string
  body: string
  created_at: string
}

export interface ApiErrorBody {
  error: {
    code: string
    message: string
  }
}

/** Firebase ID token sent once to the backend in exchange for a Supabase session. */
export interface FirebaseAuthBody {
  idToken: string
}

/** Supabase session tokens returned after Firebase token verification. */
export interface FirebaseSessionResponse {
  access_token: string
  refresh_token: string
  expires_at: number
  expires_in: number
  token_type: string
}

export interface CreateMeetingBody {
  title?: string
  description?: string | null
  scheduled_at?: string | null
}

export interface JoinMeetingBody {
  display_name?: string
}

export interface TokenBody {
  meetingId?: string
  room?: string
  identity?: string
  name?: string
}

export interface TokenResponse {
  token: string
  url: string
  identity: string
  room: string
  isHost: boolean
}

export interface JoinMeetingResponse {
  meeting: Meeting
  isHost: boolean
  isLocked: boolean
  token?: string
  url?: string
  identity?: string
}

export interface CreateMeetingResponse {
  meeting: Meeting
}

export interface ListMeetingsResponse {
  meetings: Meeting[]
}

export interface GetMeetingResponse {
  meeting: Meeting
  participants: MeetingParticipant[]
}

export interface ListMessagesResponse {
  messages: ChatMessage[]
}

export interface UpdateMeetingBody {
  title?: string
  description?: string | null
  scheduled_at?: string | null
  locked?: boolean
}

export interface UpdateParticipantBody {
  muted?: boolean
  videoMuted?: boolean
}

/** Live data-channel payload for meeting chat. */
export interface ChatDataPayload {
  kind: 'chat'
  id: string
  body: string
  senderId: string
  senderName: string
  createdAt: string
}

/** Live data-channel payload for host actions such as ending a meeting. */
export interface ControlDataPayload {
  kind: 'meeting-ended' | 'meeting-locked' | 'meeting-unlocked' | 'participant-removed'
  meetingId: string
  identity?: string
}

/** Authenticated principal attached to `req.user` by the auth middleware. */
export interface AuthUser {
  id: string
  email: string
  fullName: string
  avatarUrl: string | null
}

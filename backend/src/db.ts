import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { env, requireEnv } from './config.js'
import type { ChatMessage, Meeting, MeetingParticipant, Profile } from './types/contracts.js'
import type { Database } from './types/database.js'

export type Db = SupabaseClient<Database>

const SUPABASE_ENV = ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'] as const

let client: Db | null = null

/**
 * Service-role client. RLS is bypassed here on purpose: every route performs
 * explicit authorization checks after loading the relevant rows.
 */
export function getDb(): Db {
  requireEnv(SUPABASE_ENV)
  if (!client) {
    client = createClient<Database>(env.SUPABASE_URL as string, env.SUPABASE_SERVICE_ROLE_KEY as string, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    })
  }
  return client
}

interface QueryResult<T> {
  data: T | null
  error: { message: string } | null
}

function unwrap<T>(result: QueryResult<T>): T | null {
  if (result.error) throw new Error(`Database query failed: ${result.error.message}`)
  return result.data
}

export async function getProfile(userId: string): Promise<Profile | null> {
  return unwrap(await getDb().from('profiles').select('*').eq('id', userId).maybeSingle())
}

export async function getProfilesByIds(ids: readonly string[]): Promise<Map<string, Profile>> {
  const map = new Map<string, Profile>()
  if (ids.length === 0) return map
  const rows = unwrap(await getDb().from('profiles').select('*').in('id', [...ids]))
  for (const row of rows ?? []) map.set(row.id, row)
  return map
}

export async function getMeetingById(id: string): Promise<Meeting | null> {
  return unwrap(await getDb().from('meetings').select('*').eq('id', id).maybeSingle())
}

export async function getMeetingByCode(code: string): Promise<Meeting | null> {
  return unwrap(
    await getDb().from('meetings').select('*').eq('code', code.toUpperCase()).maybeSingle(),
  )
}

export async function codeExists(code: string): Promise<boolean> {
  const row = unwrap(await getDb().from('meetings').select('id').eq('code', code).maybeSingle())
  return row !== null
}

export async function insertMeeting(values: Database['public']['Tables']['meetings']['Insert']): Promise<Meeting> {
  const row = unwrap(await getDb().from('meetings').insert(values).select('*').single())
  if (!row) throw new Error('Meeting insert returned no row.')
  return row
}

export async function updateMeeting(
  id: string,
  values: Database['public']['Tables']['meetings']['Update'],
): Promise<Meeting> {
  const row = unwrap(await getDb().from('meetings').update(values).eq('id', id).select('*').single())
  if (!row) throw new Error('Meeting update returned no row.')
  return row
}

export interface MeetingContext {
  meeting: Meeting
  isHost: boolean
  participant: MeetingParticipant | null
  isMember: boolean
}

/** Loads a meeting and resolves the caller's relationship to it. */
export async function getMeetingContext(
  meetingId: string,
  userId: string,
): Promise<MeetingContext | null> {
  const meeting = await getMeetingById(meetingId)
  if (!meeting) return null
  const participant = await getParticipant(meetingId, userId)
  const isHost = meeting.host_id === userId
  return { meeting, isHost, participant, isMember: isHost || participant !== null }
}

export async function getParticipant(
  meetingId: string,
  userId: string,
): Promise<MeetingParticipant | null> {
  return unwrap(
    await getDb()
      .from('meeting_participants')
      .select('*')
      .eq('meeting_id', meetingId)
      .eq('user_id', userId)
      .maybeSingle(),
  )
}

export async function getParticipants(meetingId: string): Promise<MeetingParticipant[]> {
  const rows = unwrap(
    await getDb()
      .from('meeting_participants')
      .select('*')
      .eq('meeting_id', meetingId)
      .order('created_at', { ascending: true }),
  )
  const profiles = await getProfilesByIds((rows ?? []).map((row) => row.user_id))
  return (rows ?? []).map((row) => ({ ...row, profile: profiles.get(row.user_id) ?? null }))
}

export async function upsertParticipant(
  meetingId: string,
  userId: string,
  displayName: string,
): Promise<MeetingParticipant> {
  const now = new Date().toISOString()
  const existing = await getParticipant(meetingId, userId)
  if (existing) {
    const row = unwrap(
      await getDb()
        .from('meeting_participants')
        .update({
          display_name: displayName,
          status: 'joined',
          joined_at: now,
          left_at: null,
        })
        .eq('id', existing.id)
        .select('*')
        .single(),
    )
    if (!row) throw new Error('Participant update returned no row.')
    return row
  }
  const row = unwrap(
    await getDb()
      .from('meeting_participants')
      .insert({
        meeting_id: meetingId,
        user_id: userId,
        display_name: displayName,
        status: 'joined',
        joined_at: now,
        left_at: null,
      })
      .select('*')
      .single(),
  )
  if (!row) throw new Error('Participant insert returned no row.')
  return row
}

export async function markParticipantLeft(meetingId: string, userId: string): Promise<void> {
  const participant = await getParticipant(meetingId, userId)
  if (!participant) return
  unwrap(
    await getDb()
      .from('meeting_participants')
      .update({ status: 'left', left_at: new Date().toISOString() })
      .eq('id', participant.id),
  )
}

/** Meetings where the user is the host or has a participant row (deduped). */
export async function listMeetingsForUser(userId: string): Promise<Meeting[]> {
  const db = getDb()
  const [hostRows, participantRows] = await Promise.all([
    db.from('meetings').select('*').eq('host_id', userId).then(unwrap),
    db.from('meeting_participants').select('meeting_id').eq('user_id', userId).then(unwrap),
  ])

  const byId = new Map<string, Meeting>()
  for (const row of hostRows ?? []) byId.set(row.id, row)

  const ids = [...new Set((participantRows ?? []).map((row) => row.meeting_id))]
  const missingIds = ids.filter((id) => !byId.has(id))
  if (missingIds.length > 0) {
    const shared = unwrap(await db.from('meetings').select('*').in('id', missingIds))
    for (const row of shared ?? []) byId.set(row.id, row)
  }

  const meetings = [...byId.values()].sort((a, b) => b.created_at.localeCompare(a.created_at))
  const profiles = await getProfilesByIds(meetings.map((meeting) => meeting.host_id))

  const counts = new Map<string, number>()
  if (meetings.length > 0) {
    const participantCounts = unwrap(
      await db
        .from('meeting_participants')
        .select('meeting_id, status')
        .in(
          'meeting_id',
          meetings.map((meeting) => meeting.id),
        ),
    )
    for (const row of participantCounts ?? []) {
      if (row.status === 'joined') counts.set(row.meeting_id, (counts.get(row.meeting_id) ?? 0) + 1)
    }
  }

  return meetings.map((meeting) => ({
    ...meeting,
    host: profiles.get(meeting.host_id) ?? null,
    participant_count: counts.get(meeting.id) ?? 0,
  }))
}

export async function getMeetingWithRelations(
  meetingId: string,
): Promise<{ meeting: Meeting; participants: MeetingParticipant[] } | null> {
  const meeting = await getMeetingById(meetingId)
  if (!meeting) return null
  const [host, participants] = await Promise.all([
    getProfile(meeting.host_id),
    getParticipants(meetingId),
  ])
  return { meeting: { ...meeting, host: host ?? null }, participants }
}

export async function getMessages(meetingId: string): Promise<ChatMessage[]> {
  const rows = unwrap(
    await getDb()
      .from('meeting_messages')
      .select('*')
      .eq('meeting_id', meetingId)
      .order('created_at', { ascending: false })
      .limit(100),
  )
  return (rows ?? []).reverse()
}

export async function insertMessage(
  values: Database['public']['Tables']['meeting_messages']['Insert'],
): Promise<ChatMessage> {
  const row = unwrap(await getDb().from('meeting_messages').insert(values).select('*').single())
  if (!row) throw new Error('Message insert returned no row.')
  return row
}

export async function getMessageById(id: string): Promise<ChatMessage | null> {
  return unwrap(await getDb().from('meeting_messages').select('*').eq('id', id).maybeSingle())
}

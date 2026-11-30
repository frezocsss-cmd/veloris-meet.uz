import { AccessToken, RoomServiceClient, TrackSource } from 'livekit-server-sdk'
import { env, requireEnv } from './config.js'
import { ApiError } from './errors.js'

const LIVEKIT_ENV = ['LIVEKIT_URL', 'LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET'] as const
const TOKEN_TTL_SECONDS = 2 * 60 * 60

let roomService: RoomServiceClient | null = null

function liveKitConfig(): { url: string; apiKey: string; apiSecret: string } {
  const values = requireEnv(LIVEKIT_ENV)
  return {
    url: values.LIVEKIT_URL as string,
    apiKey: values.LIVEKIT_API_KEY as string,
    apiSecret: values.LIVEKIT_API_SECRET as string,
  }
}

function getRoomService(): RoomServiceClient {
  const config = liveKitConfig()
  if (!roomService) {
    roomService = new RoomServiceClient(config.url, config.apiKey, config.apiSecret)
  }
  return roomService
}

export interface IssueTokenInput {
  room: string
  identity: string
  name: string
  avatarUrl: string | null
  isHost: boolean
}

export interface IssuedToken {
  token: string
  url: string
  identity: string
}

/** Issues a short-lived LiveKit token with explicitly scoped grants. */
export async function issueAccessToken(input: IssueTokenInput): Promise<IssuedToken> {
  const config = liveKitConfig()
  const token = new AccessToken(config.apiKey, config.apiSecret, {
    identity: input.identity,
    name: input.name,
    metadata: JSON.stringify({ userId: input.identity, avatarUrl: input.avatarUrl }),
    ttl: TOKEN_TTL_SECONDS,
  })
  token.addGrant({
    roomJoin: true,
    room: input.room,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
    roomAdmin: input.isHost,
  })
  return { token: await token.toJwt(), url: config.url, identity: input.identity }
}

export function isLiveKitConfigured(): boolean {
  return LIVEKIT_ENV.every((key) => {
    const value = env[key]
    return typeof value === 'string' && value.trim().length > 0
  })
}

function isNotFoundError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false
  const candidate = error as { code?: number | string; status?: number; message?: string }
  const message = candidate.message?.toLowerCase() ?? ''
  return (
    candidate.code === 5 ||
    candidate.status === 404 ||
    message.includes('not found') ||
    message.includes('unknown room')
  )
}

function liveKitError(action: string, error: unknown): ApiError {
  console.error(`[livekit] failed to ${action}:`, error instanceof Error ? error.message : 'unknown')
  return new ApiError(502, 'LIVEKIT_ERROR', `Failed to ${action}.`)
}

/** Removes a LiveKit room after a meeting ends; not-found is success. */
export async function deleteRoom(room: string): Promise<void> {
  if (!isLiveKitConfigured()) return
  try {
    await getRoomService().deleteRoom(room)
  } catch (error) {
    if (!isNotFoundError(error)) throw liveKitError('end the room', error)
  }
}

/** Forces mute/unmute of published audio and/or video tracks. */
export async function setParticipantMedia(
  room: string,
  identity: string,
  media: { muted?: boolean; videoMuted?: boolean },
): Promise<void> {
  const service = getRoomService()
  try {
    const participants = await service.listParticipants(room)
    const participant = participants.find((entry) => entry.identity === identity)
    if (!participant) throw ApiError.notFound('Participant is not in the room.', 'PARTICIPANT_NOT_FOUND')

    const targets: Array<{ sid: string; muted: boolean }> = []
    for (const track of participant.tracks ?? []) {
      if (media.muted !== undefined && track.source === TrackSource.MICROPHONE) {
        targets.push({ sid: track.sid, muted: media.muted })
      }
      if (
        media.videoMuted !== undefined &&
        (track.source === TrackSource.CAMERA || track.source === TrackSource.SCREEN_SHARE)
      ) {
        targets.push({ sid: track.sid, muted: media.videoMuted })
      }
    }
    for (const target of targets) {
      await service.mutePublishedTrack(room, identity, target.sid, target.muted)
    }
  } catch (error) {
    if (error instanceof ApiError) throw error
    if (isNotFoundError(error)) {
      throw ApiError.notFound('Participant is not in the room.', 'PARTICIPANT_NOT_FOUND')
    }
    throw liveKitError('update participant media', error)
  }
}

export async function removeParticipant(room: string, identity: string): Promise<void> {
  const service = getRoomService()
  try {
    await service.removeParticipant(room, identity)
  } catch (error) {
    if (isNotFoundError(error)) return // already gone from the room
    throw liveKitError('remove participant', error)
  }
}

import { Router } from 'express'
import {
  codeExists,
  getMeetingByCode,
  getMeetingContext,
  getMeetingWithRelations,
  getMessageById,
  getMessages,
  getParticipant,
  getParticipants,
  getProfile,
  insertMeeting,
  insertMessage,
  listMeetingsForUser,
  markParticipantLeft,
  updateMeeting,
  upsertParticipant,
  type MeetingContext,
} from '../db.js'
import { ApiError } from '../errors.js'
import { deleteRoom, isLiveKitConfigured, issueAccessToken, removeParticipant, setParticipantMedia } from '../livekit.js'
import { currentUser, requireAuth } from '../middleware/auth.js'
import { tokenLimiter } from '../middleware/security.js'
import { validateBody, validateParams } from '../middleware/validate.js'
import type {
  ChatMessage,
  CreateMeetingBody,
  JoinMeetingBody,
  Meeting,
  UpdateMeetingBody,
  UpdateParticipantBody,
} from '../types/contracts.js'
import { asyncHandler } from '../utils/async.js'
import { generateUniqueMeetingCode } from '../utils/meeting-code.js'
import {
  createMeetingSchema,
  idParamSchema,
  joinMeetingSchema,
  meetingCodeParamSchema,
  messageSchema,
  participantParamSchema,
  updateMeetingSchema,
  updateParticipantSchema,
} from '../utils/schemas.js'

export const meetingsRouter = Router()

function requireMember(context: MeetingContext): void {
  if (!context.isMember) throw ApiError.forbidden('You are not a member of this meeting.')
}

function requireHost(context: MeetingContext): void {
  if (!context.isHost) throw ApiError.forbidden('Only the host can perform this action.')
}

async function meetingForUser(id: string, userId: string): Promise<MeetingContext> {
  const context = await getMeetingContext(id, userId)
  if (!context) throw ApiError.notFound('Meeting not found.', 'MEETING_NOT_FOUND')
  return context
}

function isUniqueViolation(error: unknown): boolean {
  if (!(error instanceof Error)) return false
  return error.message.includes('23505') || error.message.toLowerCase().includes('duplicate key')
}

/** Create a meeting; caller becomes host. */
meetingsRouter.post(
  '/',
  requireAuth,
  validateBody(createMeetingSchema),
  asyncHandler(async (req, res) => {
    const user = currentUser(req)
    const body = req.body as CreateMeetingBody
    const scheduledAt = body.scheduled_at ? new Date(body.scheduled_at).toISOString() : null
    const code = await generateUniqueMeetingCode(codeExists)

    const meeting = await insertMeeting({
      code,
      host_id: user.id,
      title: body.title?.trim() || 'Untitled Meeting',
      description: body.description?.trim() || null,
      scheduled_at: scheduledAt,
      starts_at: scheduledAt ? null : new Date().toISOString(),
      ends_at: null,
      status: scheduledAt ? 'scheduled' : 'live',
      locked: false,
    })
    const profile = await getProfile(user.id).catch(() => null)
    res.status(201).json({ meeting: { ...meeting, host: profile ?? null } })
  }),
)

/** Meetings where the caller is host or participant. */
meetingsRouter.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = currentUser(req)
    const meetings = await listMeetingsForUser(user.id)
    res.status(200).json({ meetings })
  }),
)

/** Join-by-code lookup: membership is intentionally not required. */
meetingsRouter.get(
  '/by-code/:code',
  requireAuth,
  validateParams(meetingCodeParamSchema),
  asyncHandler(async (req, res) => {
    const code = String(req.params.code).toUpperCase()
    const meeting = await getMeetingByCode(code)
    if (!meeting) throw ApiError.notFound('Meeting not found.', 'MEETING_NOT_FOUND')
    res.status(200).json({ meeting })
  }),
)

/** Join a meeting and receive a scoped LiveKit token. */
meetingsRouter.post(
  '/:id/join',
  tokenLimiter,
  requireAuth,
  validateParams(idParamSchema),
  validateBody(joinMeetingSchema),
  asyncHandler(async (req, res) => {
    const user = currentUser(req)
    const body = req.body as JoinMeetingBody
    const id = String(req.params.id)
    const context = await meetingForUser(id, user.id)

    if (context.meeting.status === 'ended') {
      throw ApiError.conflict('MEETING_ENDED', 'This meeting has ended.')
    }
    if (context.meeting.locked && !context.isHost) {
      throw new ApiError(423, 'MEETING_LOCKED', 'This meeting is locked.')
    }

    const displayName = body.display_name?.trim() || user.fullName
    await upsertParticipant(id, user.id, displayName)

    let meeting: Meeting = context.meeting
    if (meeting.status === 'scheduled') {
      meeting = await updateMeeting(id, { status: 'live', starts_at: new Date().toISOString() })
    }

    const issued = await issueAccessToken({
      room: id,
      identity: user.id,
      name: displayName,
      avatarUrl: user.avatarUrl,
      isHost: context.isHost,
    })

    res.status(200).json({
      meeting,
      isHost: context.isHost,
      isLocked: meeting.locked,
      token: issued.token,
      url: issued.url,
      identity: issued.identity,
    })
  }),
)

/** Ends a meeting (host only) and removes the LiveKit room. */
meetingsRouter.post(
  '/:id/end',
  requireAuth,
  validateParams(idParamSchema),
  asyncHandler(async (req, res) => {
    const user = currentUser(req)
    const id = String(req.params.id)
    const context = await meetingForUser(id, user.id)
    requireHost(context)

    await updateMeeting(id, { status: 'ended', ends_at: new Date().toISOString() })
    await deleteRoom(id)
    res.status(200).json({ ok: true })
  }),
)

/** Update meeting details or lock state (host only). */
meetingsRouter.patch(
  '/:id',
  requireAuth,
  validateParams(idParamSchema),
  validateBody(updateMeetingSchema),
  asyncHandler(async (req, res) => {
    const user = currentUser(req)
    const body = req.body as UpdateMeetingBody
    const id = String(req.params.id)
    const context = await meetingForUser(id, user.id)
    requireHost(context)
    if (context.meeting.status === 'ended') {
      throw ApiError.conflict('MEETING_ENDED', 'An ended meeting cannot be updated.')
    }

    const changes: Partial<Meeting> = {}
    if (body.title !== undefined) changes.title = body.title.trim()
    if (body.description !== undefined) changes.description = body.description?.trim() || null
    if (body.locked !== undefined) changes.locked = body.locked
    if (body.scheduled_at !== undefined) {
      if (body.scheduled_at === null) {
        changes.scheduled_at = null
        if (context.meeting.status === 'scheduled') {
          changes.status = 'live'
          changes.starts_at = new Date().toISOString()
        }
      } else {
        changes.scheduled_at = new Date(body.scheduled_at).toISOString()
        changes.status = 'scheduled'
        changes.starts_at = null
      }
    }

    const meeting = await updateMeeting(id, changes)
    res.status(200).json({ meeting })
  }),
)

/** Meeting detail with participants (members only). */
meetingsRouter.get(
  '/:id',
  requireAuth,
  validateParams(idParamSchema),
  asyncHandler(async (req, res) => {
    const user = currentUser(req)
    const id = String(req.params.id)
    const context = await meetingForUser(id, user.id)
    requireMember(context)
    const result = await getMeetingWithRelations(id)
    if (!result) throw ApiError.notFound('Meeting not found.', 'MEETING_NOT_FOUND')
    res.status(200).json(result)
  }),
)

meetingsRouter.get(
  '/:id/participants',
  requireAuth,
  validateParams(idParamSchema),
  asyncHandler(async (req, res) => {
    const user = currentUser(req)
    const id = String(req.params.id)
    const context = await meetingForUser(id, user.id)
    requireMember(context)
    res.status(200).json({ participants: await getParticipants(id) })
  }),
)

/** Host force-mute / force-unmute of a LiveKit participant. */
meetingsRouter.patch(
  '/:id/participants/:identity',
  requireAuth,
  validateParams(participantParamSchema),
  validateBody(updateParticipantSchema),
  asyncHandler(async (req, res) => {
    const user = currentUser(req)
    const { id, identity } = req.params as { id: string; identity: string }
    const context = await meetingForUser(id, user.id)
    requireHost(context)
    const participant = await getParticipant(id, identity)
    if (!participant) {
      throw ApiError.notFound('Participant not found.', 'PARTICIPANT_NOT_FOUND')
    }
    await setParticipantMedia(id, identity, req.body as UpdateParticipantBody)
    res.status(200).json({ ok: true })
  }),
)

/** Host removal of a participant from the room and the roster. */
meetingsRouter.delete(
  '/:id/participants/:identity',
  requireAuth,
  validateParams(participantParamSchema),
  asyncHandler(async (req, res) => {
    const user = currentUser(req)
    const { id, identity } = req.params as { id: string; identity: string }
    const context = await meetingForUser(id, user.id)
    requireHost(context)
    const participant = await getParticipant(id, identity)
    if (!participant) {
      throw ApiError.notFound('Participant not found.', 'PARTICIPANT_NOT_FOUND')
    }
    if (isLiveKitConfigured()) await removeParticipant(id, identity)
    await markParticipantLeft(id, identity)
    res.status(200).json({ ok: true })
  }),
)

/** Last 100 chat messages, oldest first. */
meetingsRouter.get(
  '/:id/messages',
  requireAuth,
  validateParams(idParamSchema),
  asyncHandler(async (req, res) => {
    const user = currentUser(req)
    const id = String(req.params.id)
    const context = await meetingForUser(id, user.id)
    requireMember(context)
    const messages: ChatMessage[] = await getMessages(id)
    res.status(200).json({ messages })
  }),
)

meetingsRouter.post(
  '/:id/messages',
  requireAuth,
  validateParams(idParamSchema),
  validateBody(messageSchema),
  asyncHandler(async (req, res) => {
    const user = currentUser(req)
    const id = String(req.params.id)
    const { id: messageId, body } = req.body as { id: string; body: string }
    const context = await meetingForUser(id, user.id)
    requireMember(context)

    let message: ChatMessage
    try {
      message = await insertMessage({
        id: messageId,
        meeting_id: id,
        sender_id: user.id,
        sender_name: user.fullName,
        body,
      })
    } catch (error) {
      // Client-supplied UUID makes POSTs idempotent under retries.
      if (isUniqueViolation(error)) {
        const existing = await getMessageById(messageId)
        if (
          existing &&
          existing.meeting_id === id &&
          existing.sender_id === user.id &&
          existing.body === body
        ) {
          res.status(200).json({ message: existing })
          return
        }
      }
      throw error
    }
    res.status(201).json({ message })
  }),
)

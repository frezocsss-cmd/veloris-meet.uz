import { Router } from 'express'
import { currentUser, requireAuth } from '../middleware/auth.js'
import { tokenLimiter } from '../middleware/security.js'
import { validateBody } from '../middleware/validate.js'
import { getMeetingContext } from '../db.js'
import { ApiError } from '../errors.js'
import { issueAccessToken } from '../livekit.js'
import type { TokenBody, TokenResponse } from '../types/contracts.js'
import { asyncHandler } from '../utils/async.js'
import { tokenSchema } from '../utils/schemas.js'

export const livekitRouter = Router()

/** Refreshes a LiveKit token for an already-authorized meeting participant. */
livekitRouter.post(
  '/token',
  tokenLimiter,
  requireAuth,
  validateBody(tokenSchema),
  asyncHandler(async (req, res) => {
    const user = currentUser(req)
    const body = req.body as TokenBody
    const room = body.meetingId ?? body.room
    if (!room) throw new ApiError(400, 'VALIDATION_ERROR', 'Provide either meetingId or room.')

    const context = await getMeetingContext(room, user.id)
    if (!context) throw ApiError.notFound('Meeting not found.', 'MEETING_NOT_FOUND')
    if (context.meeting.status === 'ended') {
      throw ApiError.conflict('MEETING_ENDED', 'This meeting has ended.')
    }
    if (context.meeting.locked && !context.isHost) {
      throw new ApiError(423, 'MEETING_LOCKED', 'This meeting is locked.')
    }

    const issued = await issueAccessToken({
      room,
      identity: user.id,
      name: user.fullName,
      avatarUrl: user.avatarUrl,
      isHost: context.isHost,
    })
    const response: TokenResponse = {
      token: issued.token,
      url: issued.url,
      identity: issued.identity,
      room,
      isHost: context.isHost,
    }
    res.status(200).json(response)
  }),
)

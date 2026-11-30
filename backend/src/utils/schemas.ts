import { z } from 'zod'

const uuid = z.string().uuid()

const scheduledAt = z.string().datetime({ offset: true }).nullable()

const title = z.string().trim().min(1).max(120)
const description = z.string().trim().max(2000).nullable()
const displayName = z.string().trim().min(1).max(100)

export const firebaseAuthSchema = z
  .object({
    idToken: z.string().trim().min(20).max(20000),
  })
  .strict()

export const createMeetingSchema = z
  .object({
    title: title.optional(),
    description: description.optional(),
    scheduled_at: scheduledAt.optional(),
  })
  .strict()

export const joinMeetingSchema = z
  .object({
    display_name: displayName.optional(),
  })
  .strict()

export const tokenSchema = z
  .object({
    meetingId: uuid.optional(),
    room: uuid.optional(),
    identity: z.string().max(200).optional(),
    name: z.string().max(200).optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if (!value.meetingId && !value.room) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Provide either meetingId or room.',
        path: ['meetingId'],
      })
    }
    if (value.meetingId && value.room && value.meetingId !== value.room) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'meetingId and room must refer to the same meeting.',
        path: ['room'],
      })
    }
  })

export const updateMeetingSchema = z
  .object({
    title: title.optional(),
    description: description.optional(),
    scheduled_at: scheduledAt.optional(),
    locked: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one field must be provided.',
  })

export const updateParticipantSchema = z
  .object({
    muted: z.boolean().optional(),
    videoMuted: z.boolean().optional(),
  })
  .strict()
  .refine((value) => value.muted !== undefined || value.videoMuted !== undefined, {
    message: 'At least one field must be provided.',
  })

export const messageSchema = z
  .object({
    id: uuid,
    body: z.string().trim().min(1).max(2000),
  })
  .strict()

export const idParamSchema = z.object({ id: uuid })

export const meetingCodeParamSchema = z.object({
  code: z
    .string()
    .trim()
    .min(4)
    .max(16)
    .regex(/^[a-zA-Z0-9]+$/, 'Invalid meeting code.')
    .transform((value) => value.toUpperCase()),
})

export const participantParamSchema = z.object({ id: uuid, identity: uuid })

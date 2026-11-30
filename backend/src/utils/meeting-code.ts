import { randomBytes } from 'node:crypto'

// Ambiguous characters (I, O, 0, 1) are omitted for readability when sharing codes.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function generateMeetingCode(length = 8): string {
  const bytes = randomBytes(length)
  let code = ''
  for (let index = 0; index < length; index += 1) {
    code += ALPHABET[(bytes[index] ?? 0) % ALPHABET.length]
  }
  return code
}

/** Generates a code and retries on database collision. */
export async function generateUniqueMeetingCode(
  exists: (code: string) => Promise<boolean>,
  attempts = 8,
): Promise<string> {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const code = generateMeetingCode()
    if (!(await exists(code))) return code
  }
  throw new Error('Unable to generate a unique meeting code.')
}

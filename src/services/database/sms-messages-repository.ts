import { SMS_MATCH_STATUS, smsMessages, type SmsMatchStatus } from '@/db/schema'
import { encryptText, tryDecryptText } from '@/utils/crypto/secure-text'
import { murmurHash32 } from '@/utils/hash/murmur32'
import { eq, inArray } from 'drizzle-orm'
import { getDrizzleDb } from './db'

export interface SmsInput {
  sender: string
  body: string
  date: number
}

export interface QueuedSms {
  id: number
  sender: string
  body: string
  date: number
}

export function computeSmsHash(input: SmsInput): string {
  return murmurHash32(`${input.sender}|${input.date}|${input.body}`)
}

/**
 * Add transaction-relevant SMS to the residual queue. Content-hash conflicts are
 * ignored, so re-scanning an overlapping time window is a no-op.
 */
export async function enqueueUnmatchedSms(inputs: SmsInput[]): Promise<void> {
  if (inputs.length === 0) return
  const db = getDrizzleDb()

  const rows = inputs.map((input) => ({
    sender: encryptText(input.sender),
    body: encryptText(input.body),
    dateTime: new Date(input.date),
    smsHash: computeSmsHash(input),
    matchStatus: SMS_MATCH_STATUS.Unmatched,
  }))

  await db.insert(smsMessages).values(rows).onConflictDoNothing({ target: smsMessages.smsHash })
}

/**
 * The residual queue: SMS awaiting a pattern or user confirmation, decrypted. A row whose
 * sender or body cannot be decrypted is left out (and left as it is in the database).
 */
export async function getUnmatchedSms(): Promise<QueuedSms[]> {
  const db = getDrizzleDb()
  const rows = await db.select().from(smsMessages).where(eq(smsMessages.matchStatus, SMS_MATCH_STATUS.Unmatched))

  const queue: QueuedSms[] = []
  const unreadableIds: number[] = []
  for (const row of rows) {
    const sender = tryDecryptText(row.sender)
    const body = tryDecryptText(row.body)
    if (sender === null || body === null) {
      unreadableIds.push(row.id)
      continue
    }
    queue.push({ id: row.id, sender, body, date: row.dateTime.getTime() })
  }

  if (unreadableIds.length > 0) {
    console.warn(
      `sms-queue: left out ${unreadableIds.length} SMS that could not be decrypted (ids ${unreadableIds.join(', ')})`
    )
  }
  return queue
}

export async function updateSmsMatchStatusByIds(ids: number[], status: SmsMatchStatus): Promise<void> {
  if (ids.length === 0) return
  const db = getDrizzleDb()
  await db.update(smsMessages).set({ matchStatus: status }).where(inArray(smsMessages.id, ids))
}

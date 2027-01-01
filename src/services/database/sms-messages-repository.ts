import {
  patternSmsGroup,
  SMS_MATCH_STATUS,
  smsMessages,
  transactions,
  type SmsMatchStatus,
  type SmsMessage,
} from '@/db/schema'
import { encryptText, tryDecryptText } from '@/utils/crypto/secure-text'
import { murmurHash32 } from '@/utils/hash/murmur32'
import { and, eq, getTableColumns, inArray, isNotNull, isNull, ne, or } from 'drizzle-orm'
import type { AppDb } from './app-db'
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
  matchStatus: SmsMatchStatus
  /** The user took its expense back, or brought it back from the skipped ones: it is theirs to decide about. */
  takenBack: boolean
}

export function computeSmsHash(input: SmsInput): string {
  return murmurHash32(`${input.sender}|${input.date}|${input.body}`)
}

/**
 * Store new SMS: unmatched ones join the residual queue. Content-hash conflicts are
 * ignored, so re-scanning an overlapping time window is a no-op.
 */
export async function storeSms(inputs: SmsInput[], status: SmsMatchStatus): Promise<void> {
  if (inputs.length === 0) return
  const db = getDrizzleDb()

  const rows = inputs.map((input) => ({
    sender: encryptText(input.sender),
    body: encryptText(input.body),
    dateTime: new Date(input.date),
    smsHash: computeSmsHash(input),
    matchStatus: status,
  }))

  await db.insert(smsMessages).values(rows).onConflictDoNothing({ target: smsMessages.smsHash })
}

/** For each SMS, whether it is stored already, whatever became of it: reviewed, skipped, or still waiting. */
export async function areSmsStored(inputs: SmsInput[]): Promise<boolean[]> {
  if (inputs.length === 0) return []
  const db = getDrizzleDb()
  const hashes = inputs.map(computeSmsHash)
  const stored = await db
    .select({ hash: smsMessages.smsHash })
    .from(smsMessages)
    .where(inArray(smsMessages.smsHash, hashes))
  // Version 1.2.4 and older stored no hash. The date in a row has no milliseconds.
  const unhashed = await db
    .select()
    .from(smsMessages)
    .where(
      and(
        isNull(smsMessages.smsHash),
        inArray(
          smsMessages.dateTime,
          inputs.map(({ date }) => new Date(date))
        )
      )
    )

  const known = new Set(stored.map(({ hash }) => hash))
  const knownTexts = new Set(decryptRows(unhashed).map(textKey))
  return inputs.map((input, index) => known.has(hashes[index]) || knownTexts.has(textKey(input)))
}

function textKey({ sender, date, body }: SmsInput): string {
  return `${sender}|${Math.floor(date / 1000)}|${body}`
}

/** The rows, decrypted. One whose sender or body cannot be decrypted is left out (and as it is in the database). */
function decryptRows(rows: SmsMessage[]): QueuedSms[] {
  const queue: QueuedSms[] = []
  const unreadableIds: number[] = []
  for (const row of rows) {
    const sender = tryDecryptText(row.sender)
    const body = tryDecryptText(row.body)
    if (sender === null || body === null) {
      unreadableIds.push(row.id)
      continue
    }
    const { id, dateTime, matchStatus, takenBack } = row
    queue.push({ id, sender, body, date: dateTime.getTime(), matchStatus, takenBack })
  }

  if (unreadableIds.length > 0) {
    console.warn(
      `sms-queue: left out ${unreadableIds.length} SMS that could not be decrypted (ids ${unreadableIds.join(', ')})`
    )
  }
  return queue
}

/** The residual queue: SMS awaiting a pattern or user confirmation, decrypted. */
export async function getUnmatchedSms(): Promise<QueuedSms[]> {
  const db = getDrizzleDb()
  return decryptRows(await db.select().from(smsMessages).where(eq(smsMessages.matchStatus, SMS_MATCH_STATUS.Unmatched)))
}

/** The SMS held back with an ignored format (`format-ignored`), decrypted. */
export async function getHeldBackSms(): Promise<QueuedSms[]> {
  const db = getDrizzleDb()
  return decryptRows(
    await db.select().from(smsMessages).where(eq(smsMessages.matchStatus, SMS_MATCH_STATUS.FormatIgnored))
  )
}

/** The SMS the user skipped in the review, decrypted. */
export async function getSkippedSms(): Promise<QueuedSms[]> {
  const db = getDrizzleDb()
  return decryptRows(await db.select().from(smsMessages).where(eq(smsMessages.matchStatus, SMS_MATCH_STATUS.Skipped)))
}

/** Stored SMS that belong to no pattern yet, decrypted. */
export async function getUnlinkedSms(): Promise<QueuedSms[]> {
  const db = getDrizzleDb()
  return decryptRows(
    await db
      .select(getTableColumns(smsMessages))
      .from(smsMessages)
      .leftJoin(patternSmsGroup, eq(patternSmsGroup.smsId, smsMessages.id))
      .where(isNull(patternSmsGroup.id))
  )
}

export async function updateSmsMatchStatusByIds(ids: number[], status: SmsMatchStatus): Promise<void> {
  if (ids.length === 0) return
  const db = getDrizzleDb()
  await db.update(smsMessages).set({ matchStatus: status }).where(inArray(smsMessages.id, ids))
}

/**
 * Gives messages held back with an ignored format back to the queue, to wait for the user: they can be months old, so a
 * scan never adds them itself (`taken_back`, #279).
 */
export async function freeHeldBackSms(ids: number[]): Promise<void> {
  if (ids.length === 0) return
  await getDrizzleDb()
    .update(smsMessages)
    .set({ matchStatus: SMS_MATCH_STATUS.Unmatched, takenBack: true })
    .where(inArray(smsMessages.id, ids))
}

/**
 * Puts SMS whose expense the user took back, or that they had skipped, in the queue again, for the user to decide: a
 * scan never adds them itself. Not an async function: Expo's driver has written it, or thrown, when this returns, so
 * that it can be one with another write (takeBackSpends).
 */
export function returnSmsToReview(db: AppDb, ids: number[]): unknown {
  return db
    .update(smsMessages)
    .set({ matchStatus: SMS_MATCH_STATUS.Unmatched, takenBack: true })
    .where(inArray(smsMessages.id, ids))
    .run()
}

/**
 * The SMS the user has decided about themselves, and that are no expense: those they skipped, and those whose expense
 * they took back or that they brought back from the skipped ones. Another message that may be about the same payment
 * is theirs to decide about too.
 */
export async function getSmsLeftToUser(db: AppDb): Promise<QueuedSms[]> {
  return decryptRows(
    await db
      .select()
      .from(smsMessages)
      .where(
        and(
          ne(smsMessages.matchStatus, SMS_MATCH_STATUS.Matched),
          or(eq(smsMessages.takenBack, true), eq(smsMessages.matchStatus, SMS_MATCH_STATUS.Skipped))
        )
      )
  )
}

/**
 * Takes SMS that have their transaction already out of the queue: the app was closed between saving the one and marking
 * the other. One whose expense was taken back is left, since there the taking back was cut short.
 */
export async function markSavedSmsMatched(db: AppDb): Promise<void> {
  await db
    .update(smsMessages)
    .set({ matchStatus: SMS_MATCH_STATUS.Matched })
    .where(
      and(
        eq(smsMessages.matchStatus, SMS_MATCH_STATUS.Unmatched),
        eq(smsMessages.takenBack, false),
        inArray(
          smsMessages.id,
          db.select({ smsId: transactions.smsId }).from(transactions).where(isNotNull(transactions.smsId))
        )
      )
    )
}

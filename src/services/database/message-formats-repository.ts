import {
  PATTERN_STATUS,
  patterns,
  patternSmsGroup,
  SMS_MATCH_STATUS,
  smsMessages,
  TRANSACTION_TYPE,
  type PatternStatus,
} from '@/db/schema'
import type { FormatMessage, MessageFormat, MessageFormatDetail } from '@/types/message-format'
import { tryDecryptText } from '@/utils/crypto/secure-text'
import { sortFormats } from '@/utils/message-format/format-filter'
import { extractWithTemplate } from '@/utils/pattern/extract-with-template'
import { countDistinct, desc, eq, max, min, ne } from 'drizzle-orm'
import { getDrizzleDb } from './db'
import { forgetHeldBackCheck, releaseHeldBack } from './held-back-repository'
import { updatePatternStatusById } from './patterns-repository'

/** How many messages the derived view shows (18). */
const LATEST_MESSAGES = 3

function formatRows() {
  return getDrizzleDb()
    .select({
      id: patterns.id,
      name: patterns.name,
      status: patterns.status,
      template: patterns.extractionPattern,
      messages: countDistinct(patternSmsGroup.smsId),
      from: min(smsMessages.dateTime),
      to: max(smsMessages.dateTime),
    })
    .from(patterns)
    .leftJoin(patternSmsGroup, eq(patternSmsGroup.patternId, patterns.id))
    .leftJoin(smsMessages, eq(smsMessages.id, patternSmsGroup.smsId))
    .groupBy(patterns.id)
    .orderBy(patterns.id)
    .$dynamic()
}

/**
 * Every message format of spends, in the order of the list (sortFormats). A format of money in stays in the database,
 * and is not offered (#270): not in the list, its counts, Settings or the review.
 */
export async function fetchMessageFormats(): Promise<MessageFormat[]> {
  const rows = await formatRows().where(ne(patterns.type, TRANSACTION_TYPE.Credit))
  // With a single max(), SQLite takes the other columns from the row that has it: the latest message.
  const latest = await getDrizzleDb()
    .select({
      patternId: patternSmsGroup.patternId,
      sender: smsMessages.sender,
      body: smsMessages.body,
      date: max(smsMessages.dateTime),
    })
    .from(patternSmsGroup)
    .innerJoin(smsMessages, eq(smsMessages.id, patternSmsGroup.smsId))
    .groupBy(patternSmsGroup.patternId)
  const latestById = new Map(latest.map((message) => [message.patternId, message]))

  return sortFormats(rows).map(({ id, status, template, messages, from, to }) => {
    const message = latestById.get(id)
    return {
      id,
      status,
      template,
      messages,
      from: from ?? undefined,
      to: to ?? undefined,
      sender: message ? (tryDecryptText(message.sender) ?? undefined) : undefined,
      example: message ? (tryDecryptText(message.body) ?? undefined) : undefined,
    }
  })
}

/** One message format with its latest messages, or null when it does not exist. */
export async function fetchMessageFormat(id: number): Promise<MessageFormatDetail | null> {
  const [format] = await formatRows().where(eq(patterns.id, id))
  if (!format) return null

  const rows = await getDrizzleDb()
    .selectDistinct({
      id: smsMessages.id,
      sender: smsMessages.sender,
      body: smsMessages.body,
      date: smsMessages.dateTime,
    })
    .from(patternSmsGroup)
    .innerJoin(smsMessages, eq(smsMessages.id, patternSmsGroup.smsId))
    .where(eq(patternSmsGroup.patternId, id))
    .orderBy(desc(smsMessages.dateTime), desc(smsMessages.id))
    .limit(LATEST_MESSAGES)

  const latest = rows.flatMap((row): FormatMessage[] => {
    const sender = tryDecryptText(row.sender)
    const body = tryDecryptText(row.body)
    if (sender === null || body === null) return []
    const read = extractWithTemplate(format.template, body)
    return [{ id: row.id, sender, body, date: row.date, amount: read?.amount, merchant: read?.merchantRaw }]
  })

  return {
    ...format,
    from: format.from ?? undefined,
    to: format.to ?? undefined,
    sender: latest[0]?.sender,
    example: latest[0]?.body,
    latest,
  }
}

/**
 * Changes a format's status. One that leaves Ignored gets back the messages held back with it that no other ignored
 * format holds back (releaseHeldBack, #279). Resolves to when the format was reviewed before: Undo passes it back as
 * `reviewedAt`, so a change that was taken back is no review.
 */
export async function setMessageFormatStatus(
  id: number,
  status: PatternStatus,
  reviewedAt?: Date
): Promise<Date | undefined> {
  const [before] = await getDrizzleDb()
    .select({ at: patterns.updatedAt, status: patterns.status })
    .from(patterns)
    .where(eq(patterns.id, id))

  forgetHeldBackCheck()
  await updatePatternStatusById(id, status, reviewedAt)
  // After the change, so the format no longer counts as ignored. A stop in between leaves them held back until the
  // next scan gives them back: releaseHeldBack() runs at each one while the formats have changed.
  if (before?.status === PATTERN_STATUS.Rejected && status !== PATTERN_STATUS.Rejected) {
    await releaseHeldBack(getDrizzleDb())
  }
  return before?.at
}

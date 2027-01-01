import {
  FORMAT_DECIDER,
  PATTERN_STATUS,
  patterns,
  patternSmsGroup,
  smsMessages,
  TRANSACTION_TYPE,
  type FormatDecider,
  type PatternStatus,
} from '@/db/schema'
import type { FormatMessage, MessageFormat, MessageFormatDetail } from '@/types/message-format'
import { tryDecryptText } from '@/utils/crypto/secure-text'
import { sortFormats } from '@/utils/message-format/format-filter'
import { extractWithTemplate } from '@/utils/pattern/extract-with-template'
import { hasStoppedReading, UNREAD_IN_A_ROW } from '@/utils/pattern/stopped-reading'
import { toMatchCandidates } from '@/utils/pattern/triage-sms'
import { countDistinct, desc, eq, inArray, max, min, ne } from 'drizzle-orm'
import { getDrizzleDb } from './db'
import { forgetHeldBackCheck, releaseHeldBack } from './held-back-repository'
import { getPatterns, updatePatternStatusById } from './patterns-repository'

/** How many messages the derived view shows (18). */
const LATEST_MESSAGES = 3

function formatRows() {
  return getDrizzleDb()
    .select({
      id: patterns.id,
      name: patterns.name,
      status: patterns.status,
      decidedBy: patterns.decidedBy,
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
 * The approved formats of spends that stopped reading (#283): the three newest messages of each, worked out from the
 * stored messages each time. Nothing is stored, so it goes away by itself once the format reads them. With ids, only
 * those formats are looked at.
 */
export async function fetchStoppedFormats(ids?: readonly number[]): Promise<Set<number>> {
  const { active, rejected } = await getPatterns()
  const approved = active.filter(
    ({ id, status, type }) =>
      status === PATTERN_STATUS.Approved && type !== TRANSACTION_TYPE.Credit && (!ids || ids.includes(id))
  )
  if (approved.length === 0) return new Set()

  const links = await getDrizzleDb()
    .selectDistinct({ patternId: patternSmsGroup.patternId, smsId: smsMessages.id, date: smsMessages.dateTime })
    .from(patternSmsGroup)
    .innerJoin(smsMessages, eq(smsMessages.id, patternSmsGroup.smsId))
    .where(
      inArray(
        patternSmsGroup.patternId,
        approved.map(({ id }) => id)
      )
    )
    .orderBy(desc(smsMessages.dateTime), desc(smsMessages.id))
  const newestIds = new Map<number, number[]>()
  for (const { patternId, smsId } of links) {
    const newest = newestIds.get(patternId) ?? []
    if (newest.length < UNREAD_IN_A_ROW) newestIds.set(patternId, [...newest, smsId])
  }
  const smsIds = [...newestIds.values()].flat()
  if (smsIds.length === 0) return new Set()
  const bodies = await getDrizzleDb()
    .select({ id: smsMessages.id, body: smsMessages.body })
    .from(smsMessages)
    .where(inArray(smsMessages.id, smsIds))
  const bodyOf = new Map(bodies.map(({ id, body }) => [id, tryDecryptText(body)]))

  const context = { activeCandidates: toMatchCandidates(active), rejectedCandidates: toMatchCandidates(rejected) }
  const stopped = new Set<number>()
  for (const [patternId, newest] of newestIds) {
    const texts = newest.map((id) => bodyOf.get(id))
    // A message that can't be read proves nothing.
    if (texts.some((text) => text === null || text === undefined)) continue
    if (hasStoppedReading(texts as string[], context)) stopped.add(patternId)
  }
  return stopped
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

  const stopped = await fetchStoppedFormats()

  return sortFormats(rows.map((row) => ({ ...row, stoppedReading: stopped.has(row.id) }))).map((row) => {
    const { id, status, decidedBy, stoppedReading, template, messages, from, to } = row
    const message = latestById.get(id)
    return {
      id,
      status,
      decidedBy,
      stoppedReading,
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
    stoppedReading: (await fetchStoppedFormats([id])).has(id),
    from: format.from ?? undefined,
    to: format.to ?? undefined,
    sender: latest[0]?.sender,
    example: latest[0]?.body,
    latest,
  }
}

/** A format's review as it was before a change: Undo puts it back. */
export interface FormatReview {
  /** When it was reviewed: getting started counts reviews by it. */
  at?: Date
  decidedBy: FormatDecider | null
}

/**
 * Changes a format's status, as the user's decision. One that leaves Ignored gets back the messages held back with it
 * that no other ignored format holds back (releaseHeldBack, #279). Resolves to the review before: Undo passes it back as
 * `before`, so a change that was taken back is no review, and a format Rose approved is Rose's again.
 */
export async function setMessageFormatStatus(
  id: number,
  status: PatternStatus,
  before?: FormatReview
): Promise<FormatReview> {
  const [was] = await getDrizzleDb()
    .select({ at: patterns.updatedAt, decidedBy: patterns.decidedBy, status: patterns.status })
    .from(patterns)
    .where(eq(patterns.id, id))

  forgetHeldBackCheck()
  await updatePatternStatusById(id, status, before?.at, before ? before.decidedBy : FORMAT_DECIDER.User)
  // After the change, so the format no longer counts as ignored. A stop in between leaves them held back until the
  // next scan gives them back: releaseHeldBack() runs at each one while the formats have changed.
  if (was?.status === PATTERN_STATUS.Rejected && status !== PATTERN_STATUS.Rejected) {
    await releaseHeldBack(getDrizzleDb())
  }
  return { at: was?.at, decidedBy: was?.decidedBy ?? null }
}

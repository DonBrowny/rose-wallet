import {
  FORMAT_DECIDER,
  merchantAliases,
  merchants,
  PATTERN_STATUS,
  patterns,
  patternSmsGroup,
  smsMessages,
  TRANSACTION_SOURCE,
  TRANSACTION_TYPE,
  transactions,
  type FormatDecider,
  type PatternStatus,
} from '@/db/schema'
import type { AppDb } from '@/services/database/app-db'
import { getDrizzleDb } from '@/services/database/db'
import { releaseHeldBack } from '@/services/database/held-back-repository'
import { tryDecryptText } from '@/utils/crypto/secure-text'
import { approvesItself, type AddOfFormat } from '@/utils/pattern/approves-itself'
import { SMSDataExtractor } from './sms-data-extractor-service'
import { and, eq, inArray, isNull, ne, or } from 'drizzle-orm'

interface OpenFormat {
  id: number
  template: string
  status: PatternStatus
  decidedBy: FormatDecider | null
}

/** Formats of spends that the user never decided about: drafts, and those Rose approved. With ids, only those. */
async function openFormats(db: AppDb, ids?: readonly number[]): Promise<OpenFormat[]> {
  return db
    .select({
      id: patterns.id,
      template: patterns.extractionPattern,
      status: patterns.status,
      decidedBy: patterns.decidedBy,
    })
    .from(patterns)
    .where(
      and(
        ne(patterns.type, TRANSACTION_TYPE.Credit),
        ne(patterns.status, PATTERN_STATUS.Rejected),
        or(isNull(patterns.decidedBy), eq(patterns.decidedBy, FORMAT_DECIDER.Rose)),
        ids ? inArray(patterns.id, [...ids]) : undefined
      )
    )
}

/**
 * The Adds of these formats, by format: expenses the user added in the review as new ones, from the format's messages.
 * Not what a scan added, not a message that joined an expense that was there (that keeps its own source), and not a
 * deleted one. Adds from before #282 count: the rows are the same.
 */
async function addsOf(db: AppDb, formatIds: readonly number[]): Promise<Map<number, AddOfFormat[]>> {
  const rows = await db
    .selectDistinct({
      patternId: patternSmsGroup.patternId,
      smsId: smsMessages.id,
      body: smsMessages.body,
      amount: transactions.amount,
      merchantId: transactions.merchantId,
      merchantName: merchants.name,
    })
    .from(patternSmsGroup)
    .innerJoin(smsMessages, eq(smsMessages.id, patternSmsGroup.smsId))
    .innerJoin(
      transactions,
      and(
        eq(transactions.smsId, smsMessages.id),
        eq(transactions.source, TRANSACTION_SOURCE.Sms),
        eq(transactions.sourceId, smsMessages.id),
        eq(transactions.type, TRANSACTION_TYPE.Debit),
        isNull(transactions.addedByScanAt),
        isNull(transactions.deletedAt)
      )
    )
    .leftJoin(merchants, eq(merchants.id, transactions.merchantId))
    .where(inArray(patternSmsGroup.patternId, [...formatIds]))

  const merchantIds = [...new Set(rows.flatMap(({ merchantId }) => (merchantId === null ? [] : merchantId)))]
  const aliases =
    merchantIds.length === 0
      ? []
      : await db
          .select({ merchantId: merchantAliases.merchantId, key: merchantAliases.aliasKey })
          .from(merchantAliases)
          .where(inArray(merchantAliases.merchantId, merchantIds))
  const keysOf = new Map<number, string[]>()
  for (const { merchantId, key } of aliases) keysOf.set(merchantId, [...(keysOf.get(merchantId) ?? []), key])

  const adds = new Map<number, AddOfFormat[]>()
  const seen = new Set<string>()
  for (const row of rows) {
    const once = `${row.patternId}:${row.smsId}`
    if (seen.has(once)) continue
    seen.add(once)
    const body = tryDecryptText(row.body)
    if (body === null) continue
    const merchant =
      row.merchantId === null || row.merchantName === null
        ? null
        : { name: row.merchantName, aliasKeys: keysOf.get(row.merchantId) ?? [] }
    const firstMerchant = SMSDataExtractor.extract(body, 'expense').merchant ?? null
    adds.set(row.patternId, [...(adds.get(row.patternId) ?? []), { body, amount: row.amount, merchant, firstMerchant }])
  }
  return adds
}

/**
 * Approves each format that approves itself (approvesItself), and takes Rose's approval back from one that no longer
 * does: after Undo of the Add that approved it, or an edit that shows that it read wrong. Only formats the user never
 * decided about: not one they approved, ignored, brought back or asked about again. Its template stays as it is.
 *
 * It changes only the status: a spend of it is added by itself only through the checks of addableSpends(), as with a
 * format the user approved. Each run works it out again from the data, so one cut short is finished by the next.
 * Resolves to the ids of the formats whose status changed. With ids, only those formats are looked at.
 */
export async function settleFormatsByAdds(db: AppDb, ids?: readonly number[]): Promise<number[]> {
  const formats = await openFormats(db, ids)
  if (formats.length === 0) return []
  const adds = await addsOf(
    db,
    formats.map(({ id }) => id)
  )

  const changed: number[] = []
  for (const format of formats) {
    const isApproved = approvesItself(format.template, adds.get(format.id) ?? [])
    // Only Rose's own approval is taken back: an approved format without a decider is left as it is.
    const wasApproved = format.status === PATTERN_STATUS.Approved
    if (isApproved === wasApproved) continue
    if (wasApproved && format.decidedBy !== FORMAT_DECIDER.Rose) continue
    const updated = await db
      .update(patterns)
      .set(
        isApproved
          ? { status: PATTERN_STATUS.Approved, decidedBy: FORMAT_DECIDER.Rose, updatedAt: new Date() }
          : { status: PATTERN_STATUS.NeedsReview, decidedBy: null, updatedAt: new Date() }
      )
      // Nothing the user decided meanwhile is overwritten.
      .where(
        and(
          eq(patterns.id, format.id),
          eq(patterns.status, format.status),
          format.decidedBy === null ? isNull(patterns.decidedBy) : eq(patterns.decidedBy, format.decidedBy)
        )
      )
      .returning({ id: patterns.id })
    // Only a row that changed: a review in between leaves it, and then nothing needs reading again.
    if (updated.length > 0) changed.push(format.id)
  }
  return changed
}

/**
 * settleFormatsByAdds() on the app's database, for the review and the scan: when it fails, nothing changes and the Add
 * or the scan goes on. The formats are looked at again the next time. The log names the kind of error only.
 */
export async function settleFormats(ids?: readonly number[]): Promise<number[]> {
  try {
    const changed = await settleFormatsByAdds(getDrizzleDb(), ids)
    // An approved format can free messages an ignored one held back before #279: releaseHeldBack() is the one place
    // that gives them back, and it asks the formats as they are now.
    if (changed.length > 0) await releaseHeldBack(getDrizzleDb())
    return changed
  } catch (error) {
    console.warn('Looking at the formats Rose may approve failed:', error instanceof Error ? error.name : typeof error)
    return []
  }
}

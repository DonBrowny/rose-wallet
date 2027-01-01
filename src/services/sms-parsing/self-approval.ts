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
import { tryDecryptText } from '@/utils/crypto/secure-text'
import { merchantLookupKey } from '@/utils/merchant/merchant-lookup-key'
import { extractWithTemplate } from '@/utils/pattern/extract-with-template'
import { isCompletedSpend } from '@/utils/pattern/is-transaction-candidate'
import { MERCHANT_PLACEHOLDER } from '@/utils/pattern/placeholders'
import { isSameName } from '@/utils/pattern/same-name'
import { and, eq, inArray, isNull, ne, or } from 'drizzle-orm'

/** How many Adds that the format read right approve it (#282). */
export const RIGHT_ADDS_TO_APPROVE = 3

/** An expense the user added in the review from a message of the format, as it is now. */
export interface AddOfFormat {
  /** The message, decrypted. */
  body: string
  amount: number
  /** The expense's merchant: its own name, and the keys of its other names. None: the expense has no merchant. */
  merchant: { name: string; aliasKeys: readonly string[] } | null
}

/** How a format's template reads the message of an Add, against what the expense has now. */
export type AddReading = 'right' | 'wrong' | 'not counted'

/**
 * `right`: the template reads the expense's amount, to the paisa, and a merchant that is the expense's merchant by one
 * of its names. `wrong`: it reads another amount or another merchant, also a merchant when the expense has none: the
 * user corrected what Rose read, then or later. A message that is no completed spend, or that the template reads no
 * amount in, is not counted: the template may not be the one that read it (linking gives a message to the most alike).
 */
export function readAdd(template: string, { body, amount, merchant }: AddOfFormat): AddReading {
  const read = extractWithTemplate(template, body)
  if (!read?.amount || !isCompletedSpend(body, read.merchantRaw)) return 'not counted'
  if (Math.round(read.amount * 100) !== Math.round(amount * 100)) return 'wrong'
  const name = read.merchantRaw?.trim() ?? ''
  if (!merchant) return name ? 'wrong' : 'right'
  if (!name) return 'wrong'
  const key = merchantLookupKey(name)
  const isTheirs = isSameName(name, merchant.name) || (key !== null && merchant.aliasKeys.includes(key))
  return isTheirs ? 'right' : 'wrong'
}

/**
 * Whether a format approves itself: its template has a place for the merchant, at least three Adds read right, and none
 * read wrong. The caller checks that nobody but Rose decided about it.
 */
export function approvesItself(template: string, adds: readonly AddOfFormat[]): boolean {
  if (!template.includes(MERCHANT_PLACEHOLDER)) return false
  const readings = adds.map((add) => readAdd(template, add))
  if (readings.includes('wrong')) return false
  return readings.filter((reading) => reading === 'right').length >= RIGHT_ADDS_TO_APPROVE
}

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
    adds.set(row.patternId, [...(adds.get(row.patternId) ?? []), { body, amount: row.amount, merchant }])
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
    await db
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
    changed.push(format.id)
  }
  return changed
}

/**
 * settleFormatsByAdds() on the app's database, for the review and the scan: when it fails, nothing changes and the Add
 * or the scan goes on. The formats are looked at again the next time. The log names the kind of error only.
 */
export async function settleFormats(ids?: readonly number[]): Promise<number[]> {
  try {
    return await settleFormatsByAdds(getDrizzleDb(), ids)
  } catch (error) {
    console.warn('Looking at the formats Rose may approve failed:', error instanceof Error ? error.name : typeof error)
    return []
  }
}

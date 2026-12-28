import { scanLinks, SMS_MATCH_STATUS, smsMessages, transactions, type ScanLinkField } from '@/db/schema'
import { eq, inArray, type SQLWrapper } from 'drizzle-orm'
import type { AppDb } from './app-db'

/** A message of a payment Rose already had. */
export interface ScanLink {
  smsId: number
  transactionId: number
}

/** What a scan writes for one: `fill` has only fields that are blank on the transaction. */
export interface NewScanLink extends ScanLink {
  scanAt: Date
  fill: { smsId?: number; bank?: string; account?: string }
}

/**
 * The writes that link messages to transactions, without marking the messages. Not an async function: Expo's driver has
 * made them, or thrown, when this returns, so that they can be one with other writes (insertSmsTransactions).
 *
 * `updated_at` stays, because the transaction's category was not used: the review's chips are the ones used last.
 */
export function insertScanLinks(db: AppDb, links: readonly NewScanLink[]): unknown[] {
  return links.flatMap(({ smsId, transactionId, scanAt, fill }) => {
    const filled = Object.keys(fill) as ScanLinkField[]
    // A link can be left from before, when an import was undone and the app was killed meanwhile.
    const link = { transactionId, scanAt, filled }
    return [
      db
        .insert(scanLinks)
        .values({ smsId, ...link })
        .onConflictDoUpdate({ target: scanLinks.smsId, set: link })
        .run(),
      ...(filled.length > 0 ? [db.update(transactions).set(fill).where(eq(transactions.id, transactionId)).run()] : []),
    ]
  })
}

/** What removeScanLinks needs to know of these messages. */
export async function readScanLinks(db: AppDb, smsIds: readonly number[]) {
  return smsIds.length === 0
    ? []
    : db
        .select()
        .from(scanLinks)
        .where(inArray(scanLinks.smsId, [...smsIds]))
}

/** The messages that a scan linked to these transactions. */
export async function readScanLinksTo(db: AppDb, transactionIds: readonly number[]): Promise<number[]> {
  if (transactionIds.length === 0) return []
  const links = await db
    .select({ smsId: scanLinks.smsId })
    .from(scanLinks)
    .where(inArray(scanLinks.transactionId, [...transactionIds]))
  return links.map(({ smsId }) => smsId)
}

/**
 * returnLinkedSms and forgetScanLinks for messages that were read before, as one with the write that deletes their
 * transactions. Not an async function either (takeBackSpends).
 */
export function freeLinkedSms(db: AppDb, smsIds: readonly number[]): unknown[] {
  if (smsIds.length === 0) return []
  return [
    db
      .update(smsMessages)
      .set({ matchStatus: SMS_MATCH_STATUS.Unmatched })
      .where(inArray(smsMessages.id, [...smsIds]))
      .run(),
    db
      .delete(scanLinks)
      .where(inArray(scanLinks.smsId, [...smsIds]))
      .run(),
  ]
}

/** Undoes insertScanLinks: what it filled is blank again. Not an async function either (takeBackSpends). */
export function removeScanLinks(db: AppDb, links: readonly (typeof scanLinks.$inferSelect)[]): unknown[] {
  return links.flatMap(({ smsId, transactionId, filled }) => [
    db.delete(scanLinks).where(eq(scanLinks.smsId, smsId)).run(),
    ...(filled.length > 0
      ? [
          db
            .update(transactions)
            .set(Object.fromEntries(filled.map((field) => [field, null])))
            .where(eq(transactions.id, transactionId))
            .run(),
        ]
      : []),
  ])
}

/**
 * For before transactions are deleted for good: the messages that a scan linked to them wait for review again, as if no
 * scan had. The payment would be nowhere otherwise, and the user was never asked about it. A scan may link or add them
 * again. `transactionIds`: a query for them. Follow it with forgetScanLinks once the transactions are gone: until then
 * it can be done again.
 */
export async function returnLinkedSms(db: AppDb, transactionIds: SQLWrapper): Promise<number[]> {
  const linked = await db
    .select({ smsId: scanLinks.smsId })
    .from(scanLinks)
    .where(inArray(scanLinks.transactionId, transactionIds))
  const smsIds = linked.map(({ smsId }) => smsId)
  if (smsIds.length === 0) return []
  await db.update(smsMessages).set({ matchStatus: SMS_MATCH_STATUS.Unmatched }).where(inArray(smsMessages.id, smsIds))
  return smsIds
}

export async function forgetScanLinks(db: AppDb, smsIds: readonly number[]): Promise<void> {
  if (smsIds.length === 0) return
  await db.delete(scanLinks).where(inArray(scanLinks.smsId, [...smsIds]))
}

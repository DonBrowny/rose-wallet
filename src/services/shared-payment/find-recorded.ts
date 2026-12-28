import { categories, merchants, screenshots, TRANSACTION_TYPE, transactions } from '@/db/schema'
import type { AppDb } from '@/services/database/app-db'
import { findUnreadableFile } from '@/services/screenshots/screenshots'
import {
  loadByReference,
  loadExisting,
  prepareRow,
  type IngestRow,
} from '@/services/transaction-ingest/ingest-transactions'
import type { RecordedPayment, SharedPayment } from '@/types/shared-payment'
import { merchantLookupKey } from '@/utils/merchant/merchant-lookup-key'
import { DEFAULT_REVIEW_WINDOW_DAYS, reconcileTransactions } from '@/utils/transaction-identity/reconcile-transactions'
import { eq } from 'drizzle-orm'

export function sharedPaymentRow(payment: SharedPayment): IngestRow {
  const { amount, occurredAt, merchantName, reference, bank, account } = payment
  return {
    amount,
    type: TRANSACTION_TYPE.Debit,
    occurredAt,
    narration: '',
    ref: reference,
    merchantName,
    bank,
    account,
  }
}

/**
 * The expense in Rose that a shared payment is, or may be, by the reconciler that messages and statements go through.
 * It is the `same` only with its reference, amount and direction. Every other match is for the user to say: one without
 * a shared reference, one with the reference and another amount, and one that the user deleted, which counts only when
 * no other one matches. A reference is looked up on any day: the date of the receipt may not have been read.
 */
export async function findRecorded(db: AppDb, payment: SharedPayment): Promise<RecordedPayment | null> {
  const row = prepareRow(sharedPaymentRow(payment))
  const near = await loadExisting(db, [row], DEFAULT_REVIEW_WINDOW_DAYS)
  const withReference = row.refNumber ? await loadByReference(db, row.refNumber) : []
  const expenses = [...new Map([...near, ...withReference].map((each) => [each.id, each])).values()].filter(
    ({ type }) => type === TRANSACTION_TYPE.Debit
  )

  for (const isDeleted of [false, true]) {
    const [decision] = reconcileTransactions(
      [row],
      expenses.filter(({ deletedAt }) => (deletedAt !== null) === isDeleted)
    )
    const isDuplicate = decision.kind === 'duplicate'
    if (isDuplicate && decision.confidence === 'ref') {
      return describe(db, decision.existingId, isDeleted ? 'maybe' : 'same')
    }
    // The reference says more than an amount and a day do.
    const other = decision.warnings.find(({ kind }) => kind === 'reference-mismatch')
    if (other) return describe(db, other.existingId, 'maybe')
    if (isDuplicate) return describe(db, decision.existingId, 'maybe')
  }
  return null
}

async function describe(db: AppDb, id: number, kind: RecordedPayment['kind']): Promise<RecordedPayment> {
  const [row] = await db
    .select({
      amount: transactions.amount,
      occurredAt: transactions.occurredAt,
      source: transactions.source,
      deletedAt: transactions.deletedAt,
      merchantName: merchants.name,
      category: { name: categories.name, icon: categories.icon, colorSlot: categories.colorSlot },
      screenshotId: screenshots.id,
    })
    .from(transactions)
    .leftJoin(merchants, eq(transactions.merchantId, merchants.id))
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .leftJoin(screenshots, eq(screenshots.transactionId, transactions.id))
    .where(eq(transactions.id, id))
  return {
    id,
    kind,
    isDeleted: row.deletedAt !== null,
    hasScreenshot: row.screenshotId !== null && (await findUnreadableFile(db, id)) === null,
    amount: row.amount,
    // Those without one are not looked at.
    occurredAt: row.occurredAt as Date,
    source: row.source,
    // The shared "Unknown" of older versions is no merchant.
    merchantName: merchantLookupKey(row.merchantName ?? '') ? row.merchantName : null,
    category: row.category,
  }
}

/** Whether two answers of findRecorded are about the same expense, as it was. */
export function isSameRecorded(a: RecordedPayment | null, b: RecordedPayment | null): boolean {
  if (!a || !b) return a === b
  return a.id === b.id && a.kind === b.kind && a.isDeleted === b.isDeleted && a.hasScreenshot === b.hasScreenshot
}

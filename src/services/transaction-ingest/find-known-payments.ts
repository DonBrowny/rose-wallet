import { merchants, transactions } from '@/db/schema'
import type { AppDb } from '@/services/database/app-db'
import type { NewScanLink } from '@/services/database/scan-links-repository'
import { merchantLookupKey } from '@/utils/merchant/merchant-lookup-key'
import { matchableReferenceNumber } from '@/utils/transaction-identity/matchable-reference-number'
import { DEFAULT_REVIEW_WINDOW_DAYS, reconcileTransactions } from '@/utils/transaction-identity/reconcile-transactions'
import { toLocalCalendarDate } from '@/utils/date/to-local-calendar-date'
import { referenceFromRow } from '@/utils/transaction-identity/reference-from-row'
import { eq, inArray } from 'drizzle-orm'
import { prepareRow, type PreparedRow } from './ingest-transactions'
import { toIngestRow, type SmsTransaction } from './save-sms-transaction'

export type KnownPayment = Omit<NewScanLink, 'scanAt'>

export interface KnownPaymentOptions {
  /** The messages the user took back or skipped: another one with the reference of one is theirs to decide about too. */
  leftToUser?: readonly Pick<SmsTransaction, 'body'>[]
  /** What this scan added does not count: it is a scan cut short that goes on. */
  exceptScan?: Date
}

/** Only what is on the transaction: whether it is the one is decided below. */
type Recorded = Awaited<ReturnType<typeof findByReference>>[number]

/**
 * The spends that are certainly payments in the ledger already, each with what its message fills there. Certain means
 * that nothing else could be meant:
 * - one transaction has the message's reference, in the whole ledger, and it is not deleted, a transfer or a part of
 *   another one;
 * - its amount, to the paisa, and its direction are the message's;
 * - it is at most as many days away as the review looks for a match, so that Add there would link the same one.
 *
 * One more is left to the review: a transaction with no merchant, when the message names one. Add gives it that merchant.
 *
 * Two messages can be of one payment: its bank's and a wallet's. The first fills the blanks.
 */
export async function findKnownPayments(
  db: AppDb,
  spends: readonly SmsTransaction[],
  { leftToUser = [], exceptScan }: KnownPaymentOptions = {}
): Promise<KnownPayment[]> {
  const left = new Set(leftToUser.map(({ body }) => matchableReferenceNumber(referenceFromRow(null, body))))
  const rows = spends.map(prepareSms).filter(({ reference }) => reference !== undefined && !left.has(reference))
  const recorded = new Map<string | null, Recorded[]>()
  const references = rows.flatMap(({ reference }) => reference ?? [])
  for (const transaction of await findByReference(db, references)) {
    recorded.set(transaction.refNumber, [...(recorded.get(transaction.refNumber) ?? []), transaction])
  }

  return rows.flatMap(({ sms, row, reference }) => {
    const [transaction, ...others] = recorded.get(reference as string) ?? []
    if (!transaction || others.length > 0 || isAddedBy(transaction, exceptScan)) return []
    const fill = certainFill(row, transaction)
    if (!fill) return []
    if (transaction.smsId === null) fill.smsId = sms.smsId
    // For the next message about the same payment.
    Object.assign(transaction, fill)
    return [{ smsId: sms.smsId, transactionId: transaction.id, fill }]
  })
}

function prepareSms(sms: SmsTransaction) {
  const row = prepareRow(toIngestRow(sms))
  return { sms, row, reference: matchableReferenceNumber(row.refNumber) }
}

/** What the message fills on the transaction, or null when it is not certainly the same payment. */
function certainFill(row: PreparedRow, transaction: Recorded): KnownPayment['fill'] | null {
  const { occurredAt, isTransfer, deletedAt, parentId, merchantName } = transaction
  if (!occurredAt || isTransfer || deletedAt || parentId !== null) return null
  if (row.merchantKey && !merchantLookupKey(merchantName ?? '')) return null

  const date = toLocalCalendarDate(occurredAt)
  if (daysBetween(row.date, date) > DEFAULT_REVIEW_WINDOW_DAYS) return null
  const [decision] = reconcileTransactions([row], [{ ...transaction, date }])
  if (decision.kind !== 'duplicate' || decision.confidence !== 'ref') return null
  const { bank, account } = decision.fill
  return { ...(bank && { bank }), ...(account && { account }) }
}

function isAddedBy({ addedByScanAt }: Recorded, scanAt?: Date): boolean {
  // The database keeps whole seconds.
  return !!scanAt && !!addedByScanAt && Math.floor(scanAt.getTime() / 1000) === addedByScanAt.getTime() / 1000
}

function daysBetween(a: string, b: string): number {
  return Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000
}

// Bound parameters stay well under SQLite's limit.
const REFERENCE_CHUNK = 500

/** Every transaction with one of these references, whatever its date, and also a deleted one. */
async function findByReference(db: AppDb, references: readonly string[]) {
  const unique = [...new Set(references)]
  const chunks = Array.from({ length: Math.ceil(unique.length / REFERENCE_CHUNK) }, (_, index) =>
    unique.slice(index * REFERENCE_CHUNK, (index + 1) * REFERENCE_CHUNK)
  )
  const found = await Promise.all(
    chunks.map((chunk) =>
      db
        .select({
          id: transactions.id,
          smsId: transactions.smsId,
          amount: transactions.amount,
          type: transactions.type,
          occurredAt: transactions.occurredAt,
          account: transactions.account,
          bank: transactions.bank,
          refNumber: transactions.refNumber,
          parentId: transactions.parentId,
          isTransfer: transactions.isTransfer,
          deletedAt: transactions.deletedAt,
          addedByScanAt: transactions.addedByScanAt,
          merchantName: merchants.name,
        })
        .from(transactions)
        .leftJoin(merchants, eq(transactions.merchantId, merchants.id))
        .where(inArray(transactions.refNumber, chunk))
    )
  )
  return found.flat()
}

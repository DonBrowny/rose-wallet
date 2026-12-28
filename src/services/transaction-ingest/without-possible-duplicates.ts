import { TRANSACTION_TYPE } from '@/db/schema'
import type { AppDb } from '@/services/database/app-db'
import { accountHintsMatch } from '@/utils/transaction-identity/account-hints-match'
import { DEFAULT_REVIEW_WINDOW_DAYS, reconcileTransactions } from '@/utils/transaction-identity/reconcile-transactions'
import type { SureSpend } from './find-sure-spends'
import {
  loadExisting,
  prepareRow,
  type IngestRow,
  type LoadedTransaction,
  type PreparedRow,
} from './ingest-transactions'
import { findMerchants } from './resolve-merchants'
import { toIngestRow, type SmsTransaction } from './save-sms-transaction'

export interface SureSms {
  sms: SmsTransaction
  sure: SureSpend
}

/**
 * The spends a scan may add without asking: those that nothing in the ledger, no spend the user took back or skipped,
 * and none before them in the list may be. That leaves out every match an SMS or a statement would have, certain or not
 * (a scan links the certain ones: findKnownPayments), and two more:
 * - a reference shared with a transaction of another amount or direction: a refund, or a number read wrong;
 * - the same merchant, amount and day with another reference. A bank and a wallet each give one payment a number of
 *   their own, and counting it twice is worse than a question. Two accounts that differ are two payments.
 *
 * The ledger is read once, for all of them.
 */
export async function withoutPossibleDuplicates<Spend extends SureSms>(
  db: AppDb,
  spends: readonly Spend[],
  leftToUser: readonly SmsTransaction[]
): Promise<Spend[]> {
  if (spends.length === 0) return []
  const rows = spends.map(({ sms }) => prepareRow(toIngestRow(sms)))
  const known = await lookupAround(db, rows, leftToUser)

  return spends.filter(({ sure }, index) => {
    const row = rows[index]
    if (mayBeOneOf(row, sure, known.like(row))) return false
    known.add(asExisting(row, sure.merchantId))
    return true
  })
}

/**
 * Whether anything in the ledger, or one of these messages, may be this spend: what withoutPossibleDuplicates leaves
 * out, for one spend that no message brought. `exceptId`: the transaction the user said it is not.
 */
export async function hasPossibleDuplicate(
  db: AppDb,
  spend: IngestRow,
  sure: SureSpend,
  messages: readonly SmsTransaction[],
  exceptId?: number
): Promise<boolean> {
  const row = prepareRow(spend)
  const known = await lookupAround(db, [row], messages)
  return mayBeOneOf(
    row,
    sure,
    known.like(row).filter(({ id }) => id !== exceptId)
  )
}

/** The ledger on the days around these rows, and the spends of these messages. */
async function lookupAround(
  db: AppDb,
  rows: readonly PreparedRow[],
  messages: readonly SmsTransaction[]
): Promise<Lookup> {
  const known = new Lookup(await loadExisting(db, rows, DEFAULT_REVIEW_WINDOW_DAYS))
  const messageRows = messages.map((sms) => prepareRow(toIngestRow(sms)))
  const merchants = await findMerchants(
    db,
    messageRows.flatMap(({ merchantKey }) => merchantKey ?? [])
  )
  for (const row of messageRows) known.add(asExisting(row, merchants.get(row.merchantKey ?? '')?.merchantId ?? null))
  return known
}

function mayBeOneOf(row: PreparedRow, { namesakeIds }: SureSpend, others: LoadedTransaction[]): boolean {
  const [decision] = reconcileTransactions([row], others)
  if (decision.kind === 'duplicate' || decision.warnings.length > 0) return true
  return others.some(
    (other) =>
      other.type === TRANSACTION_TYPE.Debit &&
      paise(other.amount) === paise(row.amount) &&
      other.date === row.date &&
      other.merchantId !== null &&
      namesakeIds.includes(other.merchantId) &&
      !(row.account && other.account && !accountHintsMatch(row.account, other.account))
  )
}

/** Transactions by amount and by reference: a spend is compared only with those that can matter to it. */
class Lookup {
  private byAmount = new Map<number, LoadedTransaction[]>()
  private byReference = new Map<string, LoadedTransaction[]>()

  constructor(transactions: readonly LoadedTransaction[]) {
    for (const transaction of transactions) this.add(transaction)
  }

  add(transaction: LoadedTransaction): void {
    push(this.byAmount, paise(transaction.amount), transaction)
    if (transaction.refNumber) push(this.byReference, transaction.refNumber, transaction)
  }

  like({ amount, refNumber }: PreparedRow): LoadedTransaction[] {
    const sameAmount = this.byAmount.get(paise(amount)) ?? []
    const sameReference = (refNumber && this.byReference.get(refNumber)) || []
    return [...new Set([...sameAmount, ...sameReference])]
  }
}

function push<K>(map: Map<K, LoadedTransaction[]>, key: K, transaction: LoadedTransaction): void {
  const list = map.get(key)
  if (list) list.push(transaction)
  else map.set(key, [transaction])
}

/** A spend that is not in the ledger, to compare others with. Nothing reads its id. */
function asExisting(row: PreparedRow, merchantId: number | null): LoadedTransaction {
  return { ...row, id: 0, parentId: null, deletedAt: null, merchantId }
}

function paise(amount: number): number {
  return Math.round(amount * 100)
}

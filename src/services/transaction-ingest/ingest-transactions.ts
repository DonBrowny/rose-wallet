import { transactions, type NewTransaction, type TransactionSource, type TransactionType } from '@/db/schema'
import type { AppDb } from '@/services/database/app-db'
import { localDateFromCalendarDate } from '@/utils/date/local-date-from-calendar-date'
import { toLocalCalendarDate } from '@/utils/date/to-local-calendar-date'
import { merchantKeyFromName } from '@/utils/merchant/merchant-key-from-name'
import { merchantKeyFromNarration } from '@/utils/merchant/merchant-key-from-narration'
import {
  DEFAULT_WINDOW_DAYS,
  reconcileTransactions,
  type DuplicateConfidence,
  type ExistingTransaction,
  type ReconcileTransaction,
  type ReconcileWarning,
  type TransactionFill,
} from '@/utils/transaction-identity/reconcile-transactions'
import { referenceFromRow } from '@/utils/transaction-identity/reference-from-row'
import { and, eq, gte, isNull, lt } from 'drizzle-orm'
import { resolveMerchants } from './resolve-merchants'

export interface IngestRow {
  amount: number
  type: TransactionType
  occurredAt: Date
  /** Raw narration or message text. Stored, encrypted, in `description`. */
  narration: string
  /** Raw ref column value, when the source has one. The narration is read when it gives nothing. */
  ref?: string | null
  /** A clean merchant name, when the source has one (SMS). Otherwise the key comes from the narration. */
  merchantName?: string | null
  /** Last 4 digits. */
  account?: string | null
  bank?: string | null
}

export interface IngestBatch {
  source: TransactionSource
  /** Row in the source's table (statement_imports for statements). */
  sourceId: number | null
  rows: readonly IngestRow[]
}

export interface IngestOptions {
  /** Applied to the narration before it is stored: identity locally, secure-text in the app. */
  encryptNarration: (plain: string) => string
  /** Days apart two rows without a shared reference may be. Default 1. */
  windowDays?: number
}

export interface InsertedRowResult {
  kind: 'insert'
  transactionId: number
  merchantId: number | null
  categoryId: number | null
  warnings: ReconcileWarning[]
}

export interface DuplicateRowResult {
  kind: 'duplicate'
  existingId: number
  confidence: DuplicateConfidence
  /** Blank fields filled on the existing row. */
  filled: TransactionFill
  warnings: ReconcileWarning[]
}

export type IngestRowResult = InsertedRowResult | DuplicateRowResult

export interface IngestResult {
  /** One result per batch row, in the same order. */
  rows: IngestRowResult[]
  /** Merchants this batch created. */
  createdMerchantIds: number[]
}

interface PreparedRow extends ReconcileTransaction {
  row: IngestRow
  refNumber: string | undefined
  merchantKey: string | null
}

// Bound parameters per insert stay well under SQLite's limit
const INSERT_CHUNK = 50

/**
 * Write a batch of transactions from one source, skipping the ones already recorded.
 *
 * Each row's reference and merchant key are read, the existing top-level transactions
 * around the batch's dates are loaded (soft-deleted ones too, so a deleted row is not
 * brought back), and the reconciler decides. New rows are inserted with their merchant
 * (found by alias or created) and the merchant's category. A duplicate only fills blank
 * fields on the existing row: no value is overwritten and no row is re-created.
 *
 * Note: drizzle's expo-sqlite driver commits as soon as the transaction callback first
 * awaits, so on device this is not atomic. A batch cut short can be ingested again: the
 * rows already written are then duplicates.
 */
export async function ingestTransactions(db: AppDb, batch: IngestBatch, options: IngestOptions): Promise<IngestResult> {
  if (batch.rows.length === 0) return { rows: [], createdMerchantIds: [] }

  const windowDays = options.windowDays ?? DEFAULT_WINDOW_DAYS
  const prepared = batch.rows.map(prepareRow)

  return db.transaction(async (tx) => {
    const existing = await loadExisting(tx, prepared, windowDays)
    const decisions = reconcileTransactions(prepared, existing, { windowDays })

    const insertKeys = prepared.flatMap((row, index) =>
      decisions[index].kind === 'insert' && row.merchantKey ? [row.merchantKey] : []
    )
    const merchants = await resolveMerchants(tx, insertKeys)

    const results: IngestRowResult[] = []
    const pendingInserts: { resultIndex: number; values: NewTransaction }[] = []

    for (const [index, decision] of decisions.entries()) {
      if (decision.kind === 'duplicate') {
        await fillBlanks(tx, decision.existingId, decision.fill)
        results.push({
          kind: 'duplicate',
          existingId: decision.existingId,
          confidence: decision.confidence,
          filled: decision.fill,
          warnings: decision.warnings,
        })
        continue
      }

      const row = prepared[index]
      const merchant = row.merchantKey ? merchants.get(row.merchantKey) : undefined
      const result: InsertedRowResult = {
        kind: 'insert',
        transactionId: 0,
        merchantId: merchant?.merchantId ?? null,
        categoryId: merchant?.categoryId ?? null,
        warnings: decision.warnings,
      }
      results.push(result)
      pendingInserts.push({ resultIndex: index, values: toNewTransaction(batch, row, result, options) })
    }

    for (let start = 0; start < pendingInserts.length; start += INSERT_CHUNK) {
      const chunk = pendingInserts.slice(start, start + INSERT_CHUNK)
      const inserted = await tx
        .insert(transactions)
        .values(chunk.map((pending) => pending.values))
        .returning({ id: transactions.id })
      inserted.forEach(({ id }, i) => {
        ;(results[chunk[i].resultIndex] as InsertedRowResult).transactionId = id
      })
    }

    const createdMerchantIds = [...merchants.values()].filter((m) => m.created).map((m) => m.merchantId)
    return { rows: results, createdMerchantIds }
  })
}

function prepareRow(row: IngestRow): PreparedRow {
  const merchantName = row.merchantName?.trim()
  return {
    row,
    amount: row.amount,
    type: row.type,
    date: toLocalCalendarDate(row.occurredAt),
    account: row.account,
    bank: row.bank,
    refNumber: referenceFromRow(row.ref, row.narration),
    merchantKey: (merchantName ? merchantKeyFromName(merchantName) : merchantKeyFromNarration(row.narration)) || null,
  }
}

async function loadExisting(db: AppDb, rows: PreparedRow[], windowDays: number): Promise<ExistingTransaction[]> {
  const dates = rows.map((row) => row.date).sort()
  const from = localDateFromCalendarDate(dates[0], -windowDays, 0)
  const to = localDateFromCalendarDate(dates[dates.length - 1], windowDays + 1, 0)

  const found = await db
    .select({
      id: transactions.id,
      amount: transactions.amount,
      type: transactions.type,
      occurredAt: transactions.occurredAt,
      account: transactions.account,
      bank: transactions.bank,
      refNumber: transactions.refNumber,
      parentId: transactions.parentId,
      deletedAt: transactions.deletedAt,
    })
    .from(transactions)
    .where(and(isNull(transactions.parentId), gte(transactions.occurredAt, from), lt(transactions.occurredAt, to)))

  return found.map(({ occurredAt, ...row }) => ({ ...row, date: toLocalCalendarDate(occurredAt as Date) }))
}

async function fillBlanks(db: AppDb, id: number, fill: TransactionFill): Promise<void> {
  if (Object.keys(fill).length === 0) return
  await db
    .update(transactions)
    .set({ ...fill, updatedAt: new Date() })
    .where(eq(transactions.id, id))
}

function toNewTransaction(
  batch: IngestBatch,
  row: PreparedRow,
  result: InsertedRowResult,
  options: IngestOptions
): NewTransaction {
  const narration = row.row.narration.trim()
  return {
    amount: row.amount,
    type: row.type,
    description: narration ? options.encryptNarration(narration) : null,
    merchantId: result.merchantId,
    categoryId: result.categoryId,
    occurredAt: row.row.occurredAt,
    source: batch.source,
    sourceId: batch.sourceId,
    bank: blankToNull(row.bank),
    account: blankToNull(row.account),
    refNumber: row.refNumber ?? null,
  }
}

function blankToNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

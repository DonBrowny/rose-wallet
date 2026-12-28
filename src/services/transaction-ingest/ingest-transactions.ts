import { transactions, type NewTransaction, type TransactionSource, type TransactionType } from '@/db/schema'
import type { AppDb } from '@/services/database/app-db'
import { localDateFromCalendarDate } from '@/utils/date/local-date-from-calendar-date'
import { toLocalCalendarDate } from '@/utils/date/to-local-calendar-date'
import { merchantKeyFromNarration } from '@/utils/merchant/merchant-key-from-narration'
import { isMerchantKey, merchantLookupKey } from '@/utils/merchant/merchant-lookup-key'
import {
  DEFAULT_REVIEW_WINDOW_DAYS,
  DEFAULT_WINDOW_DAYS,
  reconcileTransactions,
  type DuplicateConfidence,
  type ExistingTransaction,
  type ReconcileDecision,
  type ReconcileTransaction,
  type ReconcileWarning,
  type TransactionFill,
} from '@/utils/transaction-identity/reconcile-transactions'
import { referenceFromRow } from '@/utils/transaction-identity/reference-from-row'
import { and, eq, gte, isNotNull, isNull, lt, type SQL } from 'drizzle-orm'
import { findMerchants, resolveMerchants } from './resolve-merchants'

export interface IngestRow {
  amount: number
  type: TransactionType
  occurredAt: Date
  /** Raw narration or message text. Stored, encrypted, in `description`. */
  narration: string
  /** Raw ref column value, when the source has one. The narration is read when it gives nothing. */
  ref?: string | null
  /**
   * A clean merchant name, when the source has one (SMS), blank when it found none. Left out or null, the key comes
   * from the narration.
   */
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

export interface PlanOptions {
  /** Days apart two rows without a shared reference may be. Default 1. */
  windowDays?: number
  /** Days apart a `possible` pair, for the user to confirm, may be. Default 3. */
  reviewWindowDays?: number
  /**
   * A deleted transaction matches only a row that no other one matches. By default they match alike, so importing a
   * statement again never brings a deleted one back.
   */
  deletedLast?: boolean
}

interface MatchOptions {
  windowDays: number
  reviewWindowDays: number
  deletedLast: boolean
}

export interface CommitOptions {
  /** Applied to the narration before it is stored: identity locally, secure-text in the app. */
  encryptNarration: (plain: string) => string
}

export type IngestOptions = PlanOptions & CommitOptions

export interface PlannedInsert {
  kind: 'insert'
  merchantKey: string | null
  /** The existing merchant for the key, or null when the commit will create one (or the row has no key). */
  merchantId: number | null
  categoryId: number | null
  warnings: ReconcileWarning[]
}

export interface PlannedDuplicate {
  kind: 'duplicate'
  existingId: number
  confidence: DuplicateConfidence
  fill: TransactionFill
  warnings: ReconcileWarning[]
  /**
   * A `possible` match, or a `weak` match whose two rows are not known to have the same
   * merchant. The user is asked; unless they mark it as a different transaction, it is
   * linked like any duplicate.
   */
  needsReview: boolean
}

export type PlannedRow = PlannedInsert | PlannedDuplicate

/** What a commit would do, worked out without writing anything. */
export interface IngestPlan {
  source: TransactionSource
  windowDays: number
  reviewWindowDays: number
  deletedLast: boolean
  /** One decision per batch row, in the same order. */
  rows: PlannedRow[]
  /** @internal The prepared batch rows, reused by the commit. */
  prepared: readonly PreparedRow[]
}

export interface CommitAnswers {
  sourceId: number | null
  /** Positions of rows marked for review that the user says are a different transaction. */
  separate?: readonly number[]
}

export interface InsertedRowResult {
  kind: 'insert'
  transactionId: number
  merchantId: number | null
  categoryId: number | null
  warnings: ReconcileWarning[]
  /** The existing row the user said this one is not, when it was a reviewed match. */
  separatedFrom?: number
}

export interface DuplicateRowResult {
  kind: 'duplicate'
  existingId: number
  confidence: DuplicateConfidence
  /** Blank fields filled on the existing row. */
  filled: TransactionFill
  warnings: ReconcileWarning[]
  /** Linked after review by default (the user did not mark it as different). */
  needsReview: boolean
}

export type IngestRowResult = InsertedRowResult | DuplicateRowResult

export interface IngestResult {
  /** One result per batch row, in the same order. */
  rows: IngestRowResult[]
  /** Merchants this batch created. */
  createdMerchantIds: number[]
}

export type CommitResult =
  | ({ status: 'committed' } & IngestResult)
  /** The ledger changed since the plan for these rows (positions); nothing was written. Plan again. */
  | { status: 'stale'; changedRows: number[] }

export interface PreparedRow extends ReconcileTransaction {
  row: IngestRow
  refNumber: string | undefined
  merchantKey: string | null
}

/** A transaction of the ledger, to compare rows with. */
export interface LoadedTransaction extends ExistingTransaction {
  merchantId: number | null
}

// Bound parameters per insert stay well under SQLite's limit
const INSERT_CHUNK = 50

/**
 * Decide what writing a batch of transactions from one source would do, without writing.
 *
 * Each row's reference and merchant key are read, the existing top-level transactions
 * around the batch's dates are loaded (soft-deleted ones too, so a deleted row is not
 * brought back), and the reconciler decides. A `possible` duplicate is always marked for
 * review, a `weak` one unless both rows have the same merchant. No merchant is created here.
 */
export async function planIngest(
  db: AppDb,
  batch: Pick<IngestBatch, 'source' | 'rows'>,
  options: PlanOptions = {}
): Promise<IngestPlan> {
  const match: MatchOptions = {
    windowDays: options.windowDays ?? DEFAULT_WINDOW_DAYS,
    reviewWindowDays: options.reviewWindowDays ?? DEFAULT_REVIEW_WINDOW_DAYS,
    deletedLast: options.deletedLast ?? false,
  }
  const prepared = batch.rows.map(prepareRow)
  return { source: batch.source, ...match, rows: await decide(db, prepared, match), prepared }
}

/**
 * Write a plan. New rows are inserted with their merchant (found by alias or created) and
 * the merchant's category; so are reviewed matches the user marked as different. Other
 * duplicates only fill blank fields on the existing row: no value is overwritten and no
 * row is re-created.
 *
 * The decisions are made again inside the database transaction. When any row's decision
 * differs from the plan (the ledger changed in between), nothing is written and the
 * changed rows are returned, so the caller plans again instead of the commit guessing.
 *
 * Note: drizzle's expo-sqlite driver commits as soon as the transaction callback first
 * awaits, so on device this is not atomic. A batch cut short can be ingested again: the
 * rows already written are then duplicates.
 */
export async function commitIngest(
  db: AppDb,
  plan: IngestPlan,
  answers: CommitAnswers,
  options: CommitOptions
): Promise<CommitResult> {
  const separate = new Set(answers.separate ?? [])
  for (const index of separate) {
    const planned = plan.rows[index]
    if (planned?.kind !== 'duplicate' || !planned.needsReview) {
      throw new Error(`commitIngest: row ${index} is not a match marked for review`)
    }
  }
  if (plan.rows.length === 0) return { status: 'committed', rows: [], createdMerchantIds: [] }

  return db.transaction(async (tx): Promise<CommitResult> => {
    const fresh = await decide(tx, plan.prepared, plan)
    const changedRows = fresh.flatMap((decision, index) => (sameDecision(decision, plan.rows[index]) ? [] : [index]))
    if (changedRows.length > 0) return { status: 'stale', changedRows }

    const inserts = fresh.map((decision, index) => decision.kind === 'insert' || separate.has(index))
    const merchants = await resolveMerchants(
      tx,
      plan.prepared.flatMap((row, index) => (inserts[index] && row.merchantKey ? [row.merchantKey] : []))
    )

    const results: IngestRowResult[] = []
    const pendingInserts: { resultIndex: number; values: NewTransaction }[] = []

    for (const [index, decision] of fresh.entries()) {
      if (!inserts[index] && decision.kind === 'duplicate') {
        await fillBlanks(tx, decision.existingId, decision.fill)
        results.push({
          kind: 'duplicate',
          existingId: decision.existingId,
          confidence: decision.confidence,
          filled: decision.fill,
          warnings: decision.warnings,
          needsReview: decision.needsReview,
        })
        continue
      }

      const row = plan.prepared[index]
      const merchant = row.merchantKey ? merchants.get(row.merchantKey) : undefined
      const result: InsertedRowResult = {
        kind: 'insert',
        transactionId: 0,
        merchantId: merchant?.merchantId ?? null,
        categoryId: merchant?.categoryId ?? null,
        warnings: decision.warnings,
      }
      if (decision.kind === 'duplicate') result.separatedFrom = decision.existingId
      results.push(result)
      pendingInserts.push({
        resultIndex: index,
        values: toNewTransaction(plan.source, answers.sourceId, row, result, options),
      })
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
    return { status: 'committed', rows: results, createdMerchantIds }
  })
}

/**
 * Plan and commit in one go, linking every match (no review). Throws when the ledger
 * changes between the two steps.
 */
export async function ingestTransactions(db: AppDb, batch: IngestBatch, options: IngestOptions): Promise<IngestResult> {
  const plan = await planIngest(db, batch, options)
  const result = await commitIngest(db, plan, { sourceId: batch.sourceId }, options)
  if (result.status === 'stale') throw new Error('ingestTransactions: transactions changed while ingesting; try again')
  return { rows: result.rows, createdMerchantIds: result.createdMerchantIds }
}

async function decide(db: AppDb, prepared: readonly PreparedRow[], match: MatchOptions): Promise<PlannedRow[]> {
  if (prepared.length === 0) return []

  const existing = await loadExisting(db, prepared, Math.max(match.windowDays, match.reviewWindowDays))
  const decisions = match.deletedLast
    ? reconcileDeletedLast(prepared, existing, match)
    : reconcileTransactions(prepared, existing, match)
  const merchants = await findMerchants(
    db,
    prepared.flatMap((row) => (row.merchantKey ? [row.merchantKey] : []))
  )
  const merchantOfExisting = new Map(existing.map((row) => [row.id, row.merchantId]))

  return decisions.map((decision, index): PlannedRow => {
    const key = prepared[index].merchantKey
    const merchant = key ? merchants.get(key) : undefined

    if (decision.kind === 'insert') {
      return {
        kind: 'insert',
        merchantKey: key,
        merchantId: merchant?.merchantId ?? null,
        categoryId: merchant?.categoryId ?? null,
        warnings: decision.warnings,
      }
    }

    const sameMerchant = merchant !== undefined && merchantOfExisting.get(decision.existingId) === merchant.merchantId
    const needsReview = decision.confidence === 'possible' || (decision.confidence === 'weak' && !sameMerchant)
    return { ...decision, needsReview }
  })
}

function reconcileDeletedLast(
  rows: readonly PreparedRow[],
  existing: readonly LoadedTransaction[],
  match: MatchOptions
): ReconcileDecision[] {
  const isDeleted = ({ deletedAt }: LoadedTransaction) => deletedAt !== null
  const decisions = reconcileTransactions(
    rows,
    existing.filter((row) => !isDeleted(row)),
    match
  )
  const open = decisions.flatMap(({ kind }, index) => (kind === 'insert' ? [index] : []))
  const withDeleted = reconcileTransactions(
    open.map((index) => rows[index]),
    existing.filter(isDeleted),
    match
  )
  open.forEach((index, at) => {
    const warnings = [...decisions[index].warnings, ...withDeleted[at].warnings]
    decisions[index] = { ...withDeleted[at], warnings }
  })
  return decisions
}

function sameDecision(a: PlannedRow, b: PlannedRow | undefined): boolean {
  if (!b || a.kind !== b.kind) return false
  if (a.kind === 'insert' || b.kind === 'insert') return true
  return a.existingId === b.existingId && a.confidence === b.confidence && a.needsReview === b.needsReview
}

export function prepareRow(row: IngestRow): PreparedRow {
  return {
    row,
    amount: row.amount,
    type: row.type,
    date: toLocalCalendarDate(row.occurredAt),
    account: row.account,
    bank: row.bank,
    refNumber: referenceFromRow(row.ref, row.narration),
    merchantKey: merchantKeyOf(row),
  }
}

function merchantKeyOf({ merchantName, narration }: IngestRow): string | null {
  if (merchantName != null) return merchantLookupKey(merchantName)
  const key = merchantKeyFromNarration(narration)
  return key && isMerchantKey(key) ? key : null
}

/** The top-level transactions on the days of these rows, and up to `windowDays` around them. Deleted ones too. */
export async function loadExisting(
  db: AppDb,
  rows: readonly PreparedRow[],
  windowDays: number
): Promise<LoadedTransaction[]> {
  const dates = rows.map((row) => row.date).sort()
  const from = localDateFromCalendarDate(dates[0], -windowDays, 0)
  const to = localDateFromCalendarDate(dates[dates.length - 1], windowDays + 1, 0)
  return selectExisting(db, and(gte(transactions.occurredAt, from), lt(transactions.occurredAt, to)))
}

/** The top-level transactions with this reference, on any day. Deleted ones too. */
export function loadByReference(db: AppDb, reference: string): Promise<LoadedTransaction[]> {
  return selectExisting(db, and(eq(transactions.refNumber, reference), isNotNull(transactions.occurredAt)))
}

async function selectExisting(db: AppDb, where: SQL | undefined): Promise<LoadedTransaction[]> {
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
      merchantId: transactions.merchantId,
    })
    .from(transactions)
    .where(and(isNull(transactions.parentId), where))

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
  source: TransactionSource,
  sourceId: number | null,
  row: PreparedRow,
  result: InsertedRowResult,
  options: CommitOptions
): NewTransaction {
  const narration = row.row.narration.trim()
  return {
    amount: row.amount,
    type: row.type,
    description: narration ? options.encryptNarration(narration) : null,
    merchantId: result.merchantId,
    categoryId: result.categoryId,
    occurredAt: row.row.occurredAt,
    source,
    sourceId,
    bank: blankToNull(row.bank),
    account: blankToNull(row.account),
    refNumber: row.refNumber ?? null,
  }
}

function blankToNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

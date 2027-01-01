import {
  categories,
  merchants,
  receipts,
  scanLinks,
  SMS_MATCH_STATUS,
  smsMessages,
  statementImports,
  TRANSACTION_SOURCE,
  TRANSACTION_TYPE,
  transactions,
  type NewTransaction,
  type Transaction,
} from '@/db/schema'
import type {
  CategoryTotal,
  Expense,
  ExpenseDetail,
  ExpenseMonthStats,
  InsertTransactionInput,
  MonthTotal,
  UpdateTransactionInput,
} from '@/types/expense'
import { FilterOptions } from '@/types/filters'
import type { ExpenseWithReceipts } from '@/types/receipt'
import { tryDecryptText } from '@/utils/crypto/secure-text'
import { getMonthRange } from '@/utils/date/get-month-range'
import { UNKNOWN_MERCHANT } from '@/utils/expense/expense-title'
import type { PastExpense } from '@/utils/expense/sure-category'
import { upiReference } from '@/utils/transaction-identity/upi-reference'
import { and, asc, between, count, desc, eq, gte, inArray, isNotNull, isNull, ne, or, sum, type SQL } from 'drizzle-orm'
import type { AppDb } from './app-db'
import { categoryLookColumns } from './category-look-columns'
import {
  freeLinkedSms,
  insertScanLinks,
  readScanLinks,
  readScanLinksTo,
  removeScanLinks,
  type NewScanLink,
  type ScanLink,
} from './scan-links-repository'
import { returnSmsToReview } from './sms-messages-repository'

const DEFAULT_LIMIT = 5

/** Rows that are part of the ledger: not deleted, and not a move between the user's own accounts. */
export function countedTransactions(): SQL {
  return and(isNull(transactions.deletedAt), eq(transactions.isTransfer, false)) as SQL
}

/** The counted transactions that are spending: what every list, total and count shows. */
export function countedExpenses(): SQL {
  return and(eq(transactions.type, TRANSACTION_TYPE.Debit), countedTransactions()) as SQL
}

export interface TransactionSummary {
  id: number
  source: Transaction['source']
  occurredAt: Date | null
  amount: number
  type: Transaction['type']
  merchantName: string | null
  categoryName: string | null
}

/** Date, amount, merchant, category and source of each transaction id that exists, deleted ones included. */
export async function fetchTransactionSummaries(
  db: AppDb,
  ids: readonly number[]
): Promise<Map<number, TransactionSummary>> {
  const unique = [...new Set(ids)]
  if (unique.length === 0) return new Map()

  const rows = await db
    .select({
      id: transactions.id,
      source: transactions.source,
      occurredAt: transactions.occurredAt,
      amount: transactions.amount,
      type: transactions.type,
      merchantName: merchants.name,
      categoryName: categories.name,
    })
    .from(transactions)
    .leftJoin(merchants, eq(transactions.merchantId, merchants.id))
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(inArray(transactions.id, unique))
  return new Map(rows.map((row) => [row.id, row]))
}

export async function insertTransaction(db: AppDb, input: InsertTransactionInput): Promise<number> {
  const [row] = await db.insert(transactions).values(toNewTransaction(input)).returning({ id: transactions.id })
  return row.id
}

// Bound parameters per statement stay well under SQLite's limit.
const INSERT_CHUNK = 50

function inChunks<T>(items: readonly T[]): T[][] {
  return Array.from({ length: Math.ceil(items.length / INSERT_CHUNK) }, (_, index) =>
    items.slice(index * INSERT_CHUNK, (index + 1) * INSERT_CHUNK)
  )
}

/**
 * Adds the spends of messages that waited for review, links other messages to the transactions they are of, and takes
 * all these messages out of the queue: all of it or nothing, also when the app is killed meanwhile. Resolves to the ids
 * of the new rows.
 *
 * Expo's driver commits a transaction once its callback returns, awaited or not. So every write is made before the
 * first await: that is what keeps them together.
 */
export async function insertSmsTransactions(
  db: AppDb,
  inputs: readonly (InsertTransactionInput & { smsId: number })[],
  links: readonly NewScanLink[] = []
): Promise<number[]> {
  if (inputs.length === 0 && links.length === 0) return []
  const smsIds = [...inputs, ...links].map(({ smsId }) => smsId)
  const [rows] = await db.transaction((tx) =>
    Promise.all([
      Promise.all(
        inChunks(inputs).map((chunk) =>
          tx.insert(transactions).values(chunk.map(toNewTransaction)).returning({ id: transactions.id }).all()
        )
      ),
      ...inChunks(smsIds).map((ids) =>
        tx.update(smsMessages).set({ matchStatus: SMS_MATCH_STATUS.Matched }).where(inArray(smsMessages.id, ids)).run()
      ),
      ...insertScanLinks(tx, links),
    ])
  )
  return rows.flat().map(({ id }) => id)
}

function toNewTransaction(input: InsertTransactionInput): NewTransaction {
  return {
    smsId: input.smsId ?? null,
    amount: input.amount,
    currency: input.currency,
    type: input.type,
    description: input.description ?? null,
    categoryId: input.categoryId,
    merchantId: input.merchantId,
    occurredAt: input.occurredAt,
    source: input.source,
    sourceId: input.sourceId ?? null,
    bank: input.bank ?? null,
    account: input.account ?? null,
    refNumber: input.refNumber ?? null,
    addedByScanAt: input.addedByScanAt ?? null,
  }
}

export async function updateTransaction(db: AppDb, input: UpdateTransactionInput): Promise<void> {
  await db
    .update(transactions)
    .set({
      amount: input.amount,
      merchantId: input.merchantId,
      categoryId: input.categoryId,
      updatedAt: new Date(),
    })
    .where(eq(transactions.id, input.id))
}

/** How many expenses the merchant has, leaving out the one with id `exceptId`. */
export async function countMerchantExpenses(db: AppDb, merchantId: number, exceptId: number): Promise<number> {
  const [row] = await db
    .select({ count: count(transactions.id) })
    .from(transactions)
    .where(and(countedExpenses(), eq(transactions.merchantId, merchantId), ne(transactions.id, exceptId)))
  return row?.count ?? 0
}

/** Soft delete: the row stays, so importing the same statement again cannot bring it back. */
export async function deleteTransaction(db: AppDb, id: number): Promise<void> {
  const now = new Date()
  await db.update(transactions).set({ deletedAt: now, updatedAt: now }).where(eq(transactions.id, id))
}

/**
 * Takes expenses a scan added out of the ledger, takes messages it linked off theirs, and has all these messages wait
 * for review again (takeBackSpends).
 */
export async function takeBackScanned(
  db: AppDb,
  ids: readonly number[],
  linkedSmsIds: readonly number[] = []
): Promise<void> {
  const scanned = await db
    .select({ id: transactions.id })
    .from(transactions)
    .where(and(inArray(transactions.id, [...ids]), isNotNull(transactions.addedByScanAt)))
  await takeBackSpends(
    db,
    scanned.map(({ id }) => id),
    linkedSmsIds
  )
}

/**
 * Takes back what insertSmsTransactions did, and has the messages wait for review: all of it or nothing, as there. The
 * rows it added go for good: soft-deleted, saving their messages later would link them and never show. A transaction it
 * linked a message to stays, and what the message filled on it is blank again. A message that a later scan linked to one
 * of the rows waits too, as if no scan had.
 */
export async function takeBackSpends(
  db: AppDb,
  ids: readonly number[],
  linkedSmsIds: readonly number[] = []
): Promise<void> {
  const added = inArray(transactions.id, [...ids])
  const rows = await db.select({ smsId: transactions.smsId }).from(transactions).where(added)
  const links = await readScanLinks(db, linkedSmsIds)
  const linkedToAdded = await readScanLinksTo(db, ids)
  if (rows.length === 0 && links.length === 0) return
  await db.transaction((tx) =>
    Promise.all([
      returnSmsToReview(
        tx,
        [...rows, ...links].flatMap(({ smsId }) => smsId ?? [])
      ),
      ...freeLinkedSms(tx, linkedToAdded),
      tx.delete(transactions).where(added).run(),
      ...removeScanLinks(tx, links),
    ])
  )
}

/** Undoes deleteTransaction. */
export async function restoreTransaction(db: AppDb, id: number): Promise<void> {
  await db.update(transactions).set({ deletedAt: null, updatedAt: new Date() }).where(eq(transactions.id, id))
}

// An encrypted column, decrypted; undefined when it is empty or cannot be decrypted, so the
// expense still loads without that text.
function readStored(enc: string | null): string | undefined {
  if (!enc) return undefined
  return tryDecryptText(enc) ?? undefined
}

export async function fetchExpenseById(db: AppDb, id: number): Promise<Expense | null> {
  const result = await db
    .select({
      id: transactions.id,
      amount: transactions.amount,
      merchantId: transactions.merchantId,
      merchantName: merchants.name,
      categoryId: transactions.categoryId,
      ...categoryLookColumns,
      occurredAt: transactions.occurredAt,
      source: transactions.source,
      description: transactions.description,
      bank: transactions.bank,
      account: transactions.account,
      refNumber: transactions.refNumber,
      smsSender: smsMessages.sender,
      smsBody: smsMessages.body,
      statementName: statementImports.templateName,
    })
    .from(transactions)
    .leftJoin(merchants, eq(transactions.merchantId, merchants.id))
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .leftJoin(smsMessages, eq(transactions.smsId, smsMessages.id))
    .leftJoin(
      statementImports,
      and(eq(transactions.source, TRANSACTION_SOURCE.Statement), eq(transactions.sourceId, statementImports.id))
    )
    .where(and(eq(transactions.id, id), isNull(transactions.deletedAt)))
    .limit(1)

  const row = result[0]
  if (!row) return null

  const isStatement = row.source === TRANSACTION_SOURCE.Statement
  const smsBody = readStored(row.smsBody)
  const narration = isStatement ? readStored(row.description) : undefined
  return {
    id: row.id,
    amount: row.amount,
    merchantId: row.merchantId,
    merchantName: row.merchantName ?? UNKNOWN_MERCHANT,
    categoryId: row.categoryId,
    categoryName: row.categoryName ?? 'Uncategorized',
    categoryIcon: row.categoryIcon,
    categoryColorSlot: row.categoryColorSlot,
    occurredAt: row.occurredAt ?? new Date(),
    source: row.source,
    smsSender: readStored(row.smsSender),
    smsBody,
    narration,
    statementName: row.statementName ?? undefined,
    bank: row.bank,
    account: row.account,
    upiReference: upiReference({ refNumber: row.refNumber, source: row.source, texts: [narration, smsBody] }),
  }
}

/** An expense with the total of its month, or null when it is gone. */
export async function fetchExpenseDetail(db: AppDb, id: number): Promise<ExpenseDetail | null> {
  const expense = await fetchExpenseById(db, id)
  if (!expense) return null
  const { start, end } = getMonthRange(expense.occurredAt.getFullYear(), expense.occurredAt.getMonth())
  const { total } = await getExpenseStats(db, { filter: { startDate: start, endDate: end } })
  return { ...expense, monthTotal: total }
}

const listColumns = {
  id: transactions.id,
  amount: transactions.amount,
  merchantName: merchants.name,
  ...categoryLookColumns,
  occurredAt: transactions.occurredAt,
  source: transactions.source,
}

interface ListRow {
  id: number
  amount: number
  merchantName: string | null
  categoryName: string | null
  categoryIcon: string | null
  categoryColorSlot: number | null
  occurredAt: Date | null
  source: Expense['source']
}

function toExpense(row: ListRow): Expense {
  return {
    id: row.id,
    amount: row.amount,
    merchantName: row.merchantName ?? UNKNOWN_MERCHANT,
    categoryName: row.categoryName ?? 'Uncategorized',
    categoryIcon: row.categoryIcon,
    categoryColorSlot: row.categoryColorSlot,
    occurredAt: row.occurredAt ?? new Date(),
    source: row.source,
  }
}

export async function fetchRecentExpenses(db: AppDb, limit: number = DEFAULT_LIMIT): Promise<Expense[]> {
  const result = await db
    .select(listColumns)
    .from(transactions)
    .leftJoin(merchants, eq(transactions.merchantId, merchants.id))
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(countedExpenses())
    .orderBy(desc(transactions.occurredAt), desc(transactions.id))
    .limit(limit)

  return result.map(toExpense)
}

/** What the scan that started at `scanAt` added without asking, as it is now: without what was deleted or taken back. */
export async function fetchScanAdditions(db: AppDb, scanAt: Date): Promise<Expense[]> {
  const rows = await db
    .select(listColumns)
    .from(transactions)
    .leftJoin(merchants, eq(transactions.merchantId, merchants.id))
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(and(countedExpenses(), eq(transactions.addedByScanAt, scanAt)))
    .orderBy(desc(transactions.occurredAt), desc(transactions.id))
  return rows.map(toExpense)
}

/** Those of `ids` that this statement import added. */
export async function fetchIdsOfImport(db: AppDb, importId: number, ids: readonly number[]): Promise<number[]> {
  if (ids.length === 0) return []
  const rows = await db
    .select({ id: transactions.id })
    .from(transactions)
    .where(
      and(
        eq(transactions.source, TRANSACTION_SOURCE.Statement),
        eq(transactions.sourceId, importId),
        inArray(transactions.id, [...ids])
      )
    )
  return rows.map(({ id }) => id)
}

/** The messages that scan linked to a transaction Rose already had, without those of one that was deleted since. */
export async function fetchScanLinks(db: AppDb, scanAt: Date): Promise<ScanLink[]> {
  return db
    .select({ smsId: scanLinks.smsId, transactionId: scanLinks.transactionId })
    .from(scanLinks)
    .innerJoin(transactions, eq(transactions.id, scanLinks.transactionId))
    .where(and(eq(scanLinks.scanAt, scanAt), countedTransactions()))
}

/**
 * The amount, category and date of every counted expense of these merchants, by merchant, without those `exceptScan`
 * added. Deleted ones are not counted, so neither is what the user took back.
 */
export async function fetchPastExpenses(
  db: AppDb,
  merchantIds: readonly number[],
  exceptScan?: Date
): Promise<Map<number, PastExpense[]>> {
  const past = new Map<number, PastExpense[]>()
  if (merchantIds.length === 0) return past
  const rows = await db
    .select({
      merchantId: transactions.merchantId,
      id: transactions.id,
      amount: transactions.amount,
      categoryId: transactions.categoryId,
      occurredAt: transactions.occurredAt,
    })
    .from(transactions)
    .where(
      and(
        countedExpenses(),
        inArray(transactions.merchantId, [...merchantIds]),
        exceptScan && or(isNull(transactions.addedByScanAt), ne(transactions.addedByScanAt, exceptScan))
      )
    )
  for (const { merchantId, ...expense } of rows) {
    const expenses = past.get(merchantId as number)
    if (expenses) expenses.push(expense)
    else past.set(merchantId as number, [expense])
  }
  return past
}

export async function fetchExpensesByMonth(db: AppDb, year: number, month: number): Promise<Expense[]> {
  const { start, end } = getMonthRange(year, month)

  const result = await db
    .select(listColumns)
    .from(transactions)
    .leftJoin(merchants, eq(transactions.merchantId, merchants.id))
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(and(countedExpenses(), between(transactions.occurredAt, start, end)))
    .orderBy(desc(transactions.occurredAt), desc(transactions.id))

  return result.map(toExpense)
}

/** Every expense that has a receipt and is not deleted, whatever its age, the latest first. No file is read for it. */
export async function fetchExpensesWithReceipts(db: AppDb): Promise<ExpenseWithReceipts[]> {
  const counts = db
    .select({ transactionId: receipts.transactionId, count: count().as('receipt_count') })
    .from(receipts)
    .groupBy(receipts.transactionId)
    .as('receipt_counts')
  const rows = await db
    .select({ ...listColumns, receiptCount: counts.count })
    .from(transactions)
    .innerJoin(counts, eq(counts.transactionId, transactions.id))
    .leftJoin(merchants, eq(transactions.merchantId, merchants.id))
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(isNull(transactions.deletedAt))
    .orderBy(desc(transactions.occurredAt), desc(transactions.id))
  return rows.map((row) => ({ ...toExpense(row), receiptCount: row.receiptCount }))
}

export async function getExpenseStats(db: AppDb, options?: FilterOptions): Promise<ExpenseMonthStats> {
  const startDate = options?.filter?.startDate
  const endDate = options?.filter?.endDate

  const conditions = [countedExpenses()]
  if (startDate && endDate) {
    conditions.push(between(transactions.occurredAt, startDate, endDate))
  } else if (startDate) {
    conditions.push(gte(transactions.occurredAt, startDate))
  }

  const result = await db
    .select({
      total: sum(transactions.amount),
      count: count(transactions.id),
    })
    .from(transactions)
    .where(and(...conditions))

  return {
    total: Number(result[0]?.total) || 0,
    count: result[0]?.count || 0,
  }
}

/** How many counted expenses were added, from `since` on when it is given, whatever day they happened. */
export async function countExpensesAdded(db: AppDb, since?: Date): Promise<number> {
  const [row] = await db
    .select({ count: count() })
    .from(transactions)
    .where(and(countedExpenses(), since ? gte(transactions.createdAt, since) : undefined))
  return row?.count ?? 0
}

/** Each category's counted expenses in a month, the largest total first. `month` is 0-11. */
export async function fetchCategoryTotals(db: AppDb, year: number, month: number): Promise<CategoryTotal[]> {
  const { start, end } = getMonthRange(year, month)
  const total = sum(transactions.amount)

  const rows = await db
    .select({
      categoryId: transactions.categoryId,
      ...categoryLookColumns,
      total,
      count: count(transactions.id),
    })
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(and(countedExpenses(), between(transactions.occurredAt, start, end)))
    .groupBy(transactions.categoryId)
    .orderBy(desc(total), asc(categories.name))

  return rows.map((row) => ({
    ...row,
    categoryName: row.categoryName ?? 'Uncategorized',
    total: Number(row.total) || 0,
  }))
}

/** The totals of the last `months` calendar months, oldest first. The last one is the month `now` is in. */
export function fetchMonthlyTotals(db: AppDb, now: Date, months: number): Promise<MonthTotal[]> {
  return Promise.all(
    Array.from({ length: months }, async (_, index) => {
      const { start, end } = getMonthRange(now.getFullYear(), now.getMonth() - (months - 1 - index))
      const stats = await getExpenseStats(db, { filter: { startDate: start, endDate: end } })
      return { year: start.getFullYear(), month: start.getMonth(), ...stats }
    })
  )
}

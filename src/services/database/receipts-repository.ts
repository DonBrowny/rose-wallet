import { receipts, TRANSACTION_SOURCE, transactions, type NewReceipt, type Receipt } from '@/db/schema'
import { MAX_RECEIPTS } from '@/utils/receipt/receipt-limits'
import { and, asc, count, eq, inArray, isNotNull, isNull, notInArray, or, sql, type SQL } from 'drizzle-orm'
import type { AppDb } from './app-db'

// The rows only. Each has two files (src/services/receipts), which these functions know nothing of, so that they run
// outside Expo too.

/** A receipt whose files are written, and that has no row yet. */
export type StoredReceipt = Required<Omit<NewReceipt, 'id' | 'transactionId' | 'position'>>

/**
 * The transaction that was inserted last, for insertReceipt in the same database transaction. Not last_insert_rowid():
 * after the first receipt that is the receipt's own id.
 */
export const LAST_TRANSACTION = sql<number>`(select max(${transactions.id}) from ${transactions})`

/**
 * Puts a receipt after the others of a transaction. Resolves to its id, or to null, with nothing changed, when the
 * transaction has MAX_RECEIPTS already or is gone. One statement counts and inserts, so two at once can't both take the
 * last place.
 *
 * The write is made before the first await, so that it can be one with others: with the expense itself
 * (LAST_TRANSACTION), and with its other receipts, in their order (see insertSmsTransactions).
 */
export function insertReceipt(
  db: AppDb,
  transactionId: number | SQL<number>,
  stored: StoredReceipt
): Promise<number | null> {
  const { kind, file, previewFile, width, height, pageCount, name, addedAt } = stored
  const others = sql`from ${receipts} where ${receipts.transactionId} = ${transactionId}`
  const rows = db
    .insert(receipts)
    .select(
      // Every column, in the order of the table.
      sql`select null, ${transactionId}, (select coalesce(max(${receipts.position}), 0) + 1 ${others}), ${kind}, ${file},
        ${previewFile}, ${width}, ${height}, ${pageCount}, ${name}, ${sql.param(addedAt, receipts.addedAt)}
        where (select count(*) ${others}) < ${MAX_RECEIPTS}
        and exists (select 1 from ${transactions} where ${transactions.id} = ${transactionId})`
    )
    .returning({ id: receipts.id })
    .all()
  return Promise.resolve(rows).then(([row]) => row?.id ?? null)
}

/** In the order in which they were added. */
export async function fetchReceiptRows(db: AppDb, transactionId: number): Promise<Receipt[]> {
  return db.select().from(receipts).where(eq(receipts.transactionId, transactionId)).orderBy(asc(receipts.position))
}

export async function fetchReceiptRow(db: AppDb, id: number): Promise<Receipt | null> {
  const [row] = await db.select().from(receipts).where(eq(receipts.id, id))
  return row ?? null
}

/** Gives a receipt a new small picture. False when it is gone, or got another one in the meantime. */
export async function replacePreviewFile(db: AppDb, id: number, from: string, to: string): Promise<boolean> {
  const rows = await db
    .update(receipts)
    .set({ previewFile: to })
    .where(and(eq(receipts.id, id), eq(receipts.previewFile, from)))
    .returning({ id: receipts.id })
  return rows.length > 0
}

const files = { file: receipts.file, previewFile: receipts.previewFile }

/** Resolves to the names of the files that have no row any more. */
export async function deleteReceiptRows(db: AppDb, ids: readonly number[]): Promise<string[]> {
  if (ids.length === 0) return []
  return namesOf(
    await db
      .delete(receipts)
      .where(inArray(receipts.id, [...ids]))
      .returning(files)
  )
}

/** All receipts of a transaction, only when the user has deleted it. Resolves to the names of their files. */
export async function deleteReceiptRowsOfDeleted(db: AppDb, transactionId: number): Promise<string[]> {
  const deleted = db.select({ id: transactions.id }).from(transactions).where(isNotNull(transactions.deletedAt))
  return namesOf(
    await db
      .delete(receipts)
      .where(and(eq(receipts.transactionId, transactionId), inArray(receipts.transactionId, deleted)))
      .returning(files)
  )
}

/** Deletes the rows whose transaction is gone, or, with `orDeleted`, is one the user has deleted. */
export async function deleteReceiptRowsWithoutTransaction(db: AppDb, orDeleted: boolean): Promise<void> {
  const all = db.select({ id: transactions.id }).from(transactions)
  const deleted = db.select({ id: transactions.id }).from(transactions).where(isNotNull(transactions.deletedAt))
  await db
    .delete(receipts)
    .where(
      or(notInArray(receipts.transactionId, all), orDeleted ? inArray(receipts.transactionId, deleted) : undefined)
    )
}

const namesOf = (rows: { file: string; previewFile: string }[]) =>
  rows.flatMap(({ file, previewFile }) => [file, previewFile])

export async function fetchReceiptFiles(
  db: AppDb
): Promise<Pick<Receipt, 'id' | 'transactionId' | 'file' | 'previewFile'>[]> {
  return db.select({ id: receipts.id, transactionId: receipts.transactionId, ...files }).from(receipts)
}

/** How many receipts these expenses have together: the question before they are deleted names them. */
export async function countReceipts(db: AppDb, transactionIds: readonly number[]): Promise<number> {
  // As one value: an import can have more rows than a query may have.
  const ids = sql`(select value from json_each(${JSON.stringify(transactionIds)}))`
  const [row] = await db.select({ count: count() }).from(receipts).where(inArray(receipts.transactionId, ids))
  return row.count
}

/** How many receipts each of these expenses has, by its id. Those with none are left out. */
export async function countReceiptsByExpense(
  db: AppDb,
  transactionIds: readonly number[]
): Promise<Map<number, number>> {
  const ids = sql`(select value from json_each(${JSON.stringify(transactionIds)}))`
  const rows = await db
    .select({ id: receipts.transactionId, count: count() })
    .from(receipts)
    .where(inArray(receipts.transactionId, ids))
    .groupBy(receipts.transactionId)
  return new Map(rows.map(({ id, count }) => [id, count]))
}

/** How many receipts the expenses have that this statement import added, which go when it is undone. */
export async function countReceiptsOfImport(db: AppDb, importId: number): Promise<number> {
  const [row] = await db
    .select({ count: count() })
    .from(receipts)
    .innerJoin(transactions, eq(receipts.transactionId, transactions.id))
    .where(and(eq(transactions.source, TRANSACTION_SOURCE.Statement), eq(transactions.sourceId, importId)))
  return row.count
}

/** How many receipts there are in all. Those of an expense that the user has deleted don't count. */
export async function countAllReceipts(db: AppDb): Promise<number> {
  const [row] = await db
    .select({ count: count() })
    .from(receipts)
    .innerJoin(transactions, eq(receipts.transactionId, transactions.id))
    .where(isNull(transactions.deletedAt))
  return row.count
}

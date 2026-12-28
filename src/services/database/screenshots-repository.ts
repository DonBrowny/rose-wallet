import { screenshots, transactions, type NewScreenshot, type Screenshot } from '@/db/schema'
import { and, eq, inArray, isNotNull, notInArray, or, type SQL } from 'drizzle-orm'
import type { AppDb } from './app-db'

// The rows only. Each has a file (src/services/screenshots), which these functions know nothing of, so that they run
// outside Expo too.

/** A screenshot whose file is written, and that has no row yet. */
export type StoredScreenshot = Omit<NewScreenshot, 'id' | 'transactionId'>

/**
 * Gives a transaction its screenshot. Resolves to false, with nothing changed, when it has one already, unless that one
 * is the file `unreadable`: then this one takes its place, and the old file has no row any more.
 *
 * The write is made before the first await, so that it can be one with others (see insertSmsTransactions). For a
 * transaction inserted just before it, `transactionId` is sql`last_insert_rowid()`.
 */
export function insertScreenshot(
  db: AppDb,
  transactionId: number | SQL,
  stored: StoredScreenshot,
  unreadable: string | null = null
): Promise<boolean> {
  const target = screenshots.transactionId
  const insert = db.insert(screenshots).values({ ...stored, transactionId } as NewScreenshot)
  const rows = (
    unreadable === null
      ? insert.onConflictDoNothing({ target })
      : insert.onConflictDoUpdate({ target, set: stored, setWhere: eq(screenshots.file, unreadable) })
  )
    .returning({ id: screenshots.id })
    .all()
  return Promise.resolve(rows).then(({ length }) => length > 0)
}

export async function fetchScreenshotRow(db: AppDb, transactionId: number): Promise<Screenshot | null> {
  const [row] = await db.select().from(screenshots).where(eq(screenshots.transactionId, transactionId))
  return row ?? null
}

/** Resolves to the name of its file, or to null when the transaction has no screenshot. */
export async function deleteScreenshotRow(db: AppDb, transactionId: number): Promise<string | null> {
  const [row] = await db
    .delete(screenshots)
    .where(eq(screenshots.transactionId, transactionId))
    .returning({ file: screenshots.file })
  return row?.file ?? null
}

/** deleteScreenshotRow, only when the user has deleted the transaction. */
export async function deleteScreenshotRowOfDeleted(db: AppDb, transactionId: number): Promise<string | null> {
  const [deleted] = await db
    .select({ id: transactions.id })
    .from(transactions)
    .where(and(eq(transactions.id, transactionId), isNotNull(transactions.deletedAt)))
  return deleted ? deleteScreenshotRow(db, transactionId) : null
}

/** Deletes the rows whose transaction is gone, or, with `orDeleted`, is one the user has deleted. */
export async function deleteScreenshotRowsWithoutTransaction(db: AppDb, orDeleted: boolean): Promise<void> {
  const all = db.select({ id: transactions.id }).from(transactions)
  const deleted = db.select({ id: transactions.id }).from(transactions).where(isNotNull(transactions.deletedAt))
  await db
    .delete(screenshots)
    .where(
      or(
        notInArray(screenshots.transactionId, all),
        orDeleted ? inArray(screenshots.transactionId, deleted) : undefined
      )
    )
}

export async function fetchScreenshotFileNames(db: AppDb): Promise<string[]> {
  const rows = await db.select({ file: screenshots.file }).from(screenshots)
  return rows.map(({ file }) => file)
}

export async function deleteScreenshotRowsOfFiles(db: AppDb, files: readonly string[]): Promise<void> {
  if (files.length === 0) return
  await db.delete(screenshots).where(inArray(screenshots.file, [...files]))
}

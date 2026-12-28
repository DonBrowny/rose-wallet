import {
  statementImports,
  TRANSACTION_SOURCE,
  transactions,
  type NewStatementImport,
  type StatementImport,
} from '@/db/schema'
import { and, desc, eq, inArray } from 'drizzle-orm'
import type { AppDb } from './app-db'
import { forgetScanLinks, returnLinkedSms } from './scan-links-repository'

export async function createStatementImport(db: AppDb, values: NewStatementImport): Promise<StatementImport> {
  const [row] = await db.insert(statementImports).values(values).returning()
  return row
}

export async function getStatementImport(db: AppDb, id: number): Promise<StatementImport | null> {
  const [row] = await db.select().from(statementImports).where(eq(statementImports.id, id))
  return row ?? null
}

/** Every import, the latest first. */
export async function getStatementImports(db: AppDb): Promise<StatementImport[]> {
  return db.select().from(statementImports).orderBy(desc(statementImports.importedAt), desc(statementImports.id))
}

export async function updateStatementImportCounts(
  db: AppDb,
  id: number,
  counts: Pick<StatementImport, 'insertedCount' | 'duplicateCount'>
): Promise<void> {
  await db.update(statementImports).set(counts).where(eq(statementImports.id, id))
}

/**
 * Delete an import and the transactions it inserted, soft-deleted ones included.
 * Sub-transactions the user hung under those rows are kept as top-level rows. Blanks the
 * import filled on older rows stay filled. A message that a scan linked to a row without asking waits for review again:
 * nothing else has that payment now. Returns how many transactions were removed.
 *
 * Note: drizzle's expo-sqlite driver commits as soon as the transaction callback first
 * awaits, so on device this is not atomic. Calling it again finishes the job.
 */
export async function deleteStatementImport(db: AppDb, id: number): Promise<number> {
  return db.transaction(async (tx) => {
    const imported = and(eq(transactions.source, TRANSACTION_SOURCE.Statement), eq(transactions.sourceId, id))
    const importedIds = tx.select({ id: transactions.id }).from(transactions).where(imported)

    await tx.update(transactions).set({ parentId: null }).where(inArray(transactions.parentId, importedIds))
    const linkedSmsIds = await returnLinkedSms(tx, importedIds)
    const removed = await tx.delete(transactions).where(imported).returning({ id: transactions.id })
    await forgetScanLinks(tx, linkedSmsIds)
    await tx.delete(statementImports).where(eq(statementImports.id, id))
    return removed.length
  })
}

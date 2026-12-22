import { categories, merchants, statementImports, TRANSACTION_SOURCE, transactions } from '@/db/schema'
import type { ExportRow } from '@/utils/export/expenses-csv'
import { and, asc, eq, sql } from 'drizzle-orm'
import type { AppDb } from './app-db'
import { countedTransactions } from './transactions-repository'

/**
 * Every transaction the app counts, money in included, oldest first: not deleted, and not a move between the
 * user's own accounts. A statement row without its own bank or account takes its statement's.
 */
export async function fetchExportRows(db: AppDb): Promise<ExportRow[]> {
  const rows = await db
    .select({
      occurredAt: transactions.occurredAt,
      createdAt: transactions.createdAt,
      merchantName: merchants.name,
      categoryName: categories.name,
      amount: transactions.amount,
      type: transactions.type,
      source: transactions.source,
      bank: sql<string | null>`coalesce(${transactions.bank}, ${statementImports.bank})`,
      account: sql<string | null>`coalesce(${transactions.account}, ${statementImports.account})`,
    })
    .from(transactions)
    .leftJoin(merchants, eq(transactions.merchantId, merchants.id))
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .leftJoin(
      statementImports,
      and(eq(transactions.source, TRANSACTION_SOURCE.Statement), eq(transactions.sourceId, statementImports.id))
    )
    .where(countedTransactions())
    .orderBy(asc(sql`coalesce(${transactions.occurredAt}, ${transactions.createdAt})`), asc(transactions.id))

  return rows.map(({ occurredAt, createdAt, ...row }) => ({ ...row, occurredAt: occurredAt ?? createdAt }))
}

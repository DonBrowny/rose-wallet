import { transactions } from '@/db/schema'
import type { FilterOptions } from '@/types/filters'
import { and, count, gte } from 'drizzle-orm'
import { getDrizzleDb } from './db'
import { countedTransactions } from './transactions-repository'

export async function fetchTransactionCount(options?: FilterOptions): Promise<number> {
  const db = getDrizzleDb()

  const startDate = options?.filter?.startDate
  const where = startDate ? and(countedTransactions(), gte(transactions.createdAt, startDate)) : countedTransactions()
  const data = await db.select({ count: count() }).from(transactions).where(where)

  return data[0]?.count ?? 0
}

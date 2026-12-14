import { merchantCategoryGroups, merchants, transactions, type Merchant } from '@/db/schema'
import { and, count, eq, isNull, notExists, sql, sum } from 'drizzle-orm'
import type { AppDb } from './app-db'

export async function getOrCreateMerchantIdByName(db: AppDb, name: string): Promise<number> {
  const trimmed = name.trim()
  const existing = await db.select().from(merchants).where(eq(merchants.name, trimmed))
  if (existing[0]?.id) return existing[0].id as number
  return createMerchant(db, trimmed)
}

export async function createMerchant(db: AppDb, name: string): Promise<number> {
  const [row] = await db.insert(merchants).values({ name }).returning({ id: merchants.id })
  return row.id
}

export async function getMerchants(db: AppDb): Promise<Merchant[]> {
  return db.select().from(merchants)
}

export interface UncategorizedMerchantStats {
  merchantId: number
  name: string
  /** The merchant's transactions that are not deleted, and their summed amount. */
  transactionCount: number
  total: number
}

/** Merchants with transactions but no category, largest total first. */
export async function getUncategorizedMerchants(db: AppDb): Promise<UncategorizedMerchantStats[]> {
  const rows = await db
    .select({
      merchantId: merchants.id,
      name: merchants.name,
      transactionCount: count(transactions.id),
      total: sum(transactions.amount),
    })
    .from(merchants)
    .innerJoin(transactions, and(eq(transactions.merchantId, merchants.id), isNull(transactions.deletedAt)))
    .where(
      notExists(
        db
          .select({ id: merchantCategoryGroups.id })
          .from(merchantCategoryGroups)
          .where(eq(merchantCategoryGroups.merchantId, merchants.id))
      )
    )
    .groupBy(merchants.id)

  return rows
    .map((row) => ({ ...row, total: Math.round(Number(row.total ?? 0) * 100) / 100 }))
    .sort((a, b) => b.total - a.total || a.merchantId - b.merchantId)
}

/** The merchant whose name is `name`, ignoring case and surrounding spaces. */
export async function findMerchantByName(db: AppDb, name: string): Promise<Merchant | null> {
  const [row] = await db
    .select()
    .from(merchants)
    .where(eq(sql`lower(${merchants.name})`, name.trim().toLowerCase()))
    .orderBy(merchants.id)
  return row ?? null
}

export async function updateMerchantName(db: AppDb, merchantId: number, name: string): Promise<void> {
  await db.update(merchants).set({ name: name.trim() }).where(eq(merchants.id, merchantId))
}

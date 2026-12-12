import { merchantCategoryGroups, transactions } from '@/db/schema'
import { and, eq, inArray, isNull } from 'drizzle-orm'
import type { AppDb } from './app-db'

export async function ensureMerchantCategoryGroup(db: AppDb, merchantId: number, categoryId: number): Promise<void> {
  const existing = await db
    .select()
    .from(merchantCategoryGroups)
    .where(and(eq(merchantCategoryGroups.merchantId, merchantId), eq(merchantCategoryGroups.categoryId, categoryId)))
  if (!existing[0]) {
    await db.insert(merchantCategoryGroups).values({ merchantId, categoryId })
  }
}

/**
 * The category of each merchant that has one. A merchant linked to several categories
 * gets its first link, as getCategoryByMerchantName reads it.
 */
export async function getMerchantCategoryIds(db: AppDb, merchantIds: readonly number[]): Promise<Map<number, number>> {
  const categoryByMerchant = new Map<number, number>()
  if (merchantIds.length === 0) return categoryByMerchant

  const rows = await db
    .select({ merchantId: merchantCategoryGroups.merchantId, categoryId: merchantCategoryGroups.categoryId })
    .from(merchantCategoryGroups)
    .where(inArray(merchantCategoryGroups.merchantId, [...new Set(merchantIds)]))
    .orderBy(merchantCategoryGroups.id)

  for (const row of rows) {
    if (!categoryByMerchant.has(row.merchantId)) categoryByMerchant.set(row.merchantId, row.categoryId)
  }
  return categoryByMerchant
}

/**
 * Make `categoryId` the merchant's only category, and give it to the merchant's
 * transactions that have none. Transactions that already have a category keep it.
 * Returns how many transactions were categorized.
 *
 * Note: drizzle's expo-sqlite driver commits as soon as the transaction callback first
 * awaits, so on device this is not atomic. Calling it again finishes the job.
 */
export async function setMerchantCategory(db: AppDb, merchantId: number, categoryId: number): Promise<number> {
  return db.transaction(async (tx) => {
    await tx.delete(merchantCategoryGroups).where(eq(merchantCategoryGroups.merchantId, merchantId))
    await tx.insert(merchantCategoryGroups).values({ merchantId, categoryId })

    const updated = await tx
      .update(transactions)
      .set({ categoryId, updatedAt: new Date() })
      .where(and(eq(transactions.merchantId, merchantId), isNull(transactions.categoryId)))
      .returning({ id: transactions.id })
    return updated.length
  })
}

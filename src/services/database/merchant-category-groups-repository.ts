import { merchantCategoryGroups, merchants, transactions } from '@/db/schema'
import { and, eq, inArray, isNotNull, isNull, ne, or } from 'drizzle-orm'
import type { AppDb } from './app-db'

/** Links the merchant to the category. Returns the new link's id, or null when they were linked already. */
export async function ensureMerchantCategoryGroup(
  db: AppDb,
  merchantId: number,
  categoryId: number
): Promise<number | null> {
  const existing = await db
    .select()
    .from(merchantCategoryGroups)
    .where(and(eq(merchantCategoryGroups.merchantId, merchantId), eq(merchantCategoryGroups.categoryId, categoryId)))
  if (existing[0]) return null
  const [link] = await db
    .insert(merchantCategoryGroups)
    .values({ merchantId, categoryId })
    .returning({ id: merchantCategoryGroups.id })
  return link.id
}

/**
 * The category of each merchant that has one: the one the user chose for its new spends, else its first link. Without
 * `merchantIds`, every merchant's.
 */
export async function getMerchantCategoryIds(db: AppDb, merchantIds?: readonly number[]): Promise<Map<number, number>> {
  const categoryByMerchant = new Map<number, number>()

  const rows = await db
    .select({ merchantId: merchantCategoryGroups.merchantId, categoryId: merchantCategoryGroups.categoryId })
    .from(merchantCategoryGroups)
    .where(merchantIds && inArray(merchantCategoryGroups.merchantId, [...new Set(merchantIds)]))
    .orderBy(merchantCategoryGroups.id)

  for (const row of rows) {
    if (!categoryByMerchant.has(row.merchantId)) categoryByMerchant.set(row.merchantId, row.categoryId)
  }

  const chosen = await db
    .select({ merchantId: merchants.id, categoryId: merchants.chosenCategoryId })
    .from(merchants)
    .where(and(isNotNull(merchants.chosenCategoryId), merchantIds && inArray(merchants.id, [...new Set(merchantIds)])))
  for (const row of chosen) categoryByMerchant.set(row.merchantId, row.categoryId as number)
  return categoryByMerchant
}

/**
 * Make `categoryId` the merchant's only category: the one its new expenses are filed under, also when the user chose
 * another for them before. A merchant that is learned or always asked about stays that way. Without
 * `moveAll`, it goes to the merchant's transactions that have none, and the others keep theirs; with
 * `moveAll`, every transaction of the merchant moves to it. Returns how many transactions changed.
 *
 * Note: drizzle's expo-sqlite driver commits as soon as the transaction callback first
 * awaits, so on device this is not atomic. Calling it again finishes the job.
 */
export async function setMerchantCategory(
  db: AppDb,
  merchantId: number,
  categoryId: number,
  { moveAll = false }: { moveAll?: boolean } = {}
): Promise<number> {
  return db.transaction(async (tx) => {
    await tx.delete(merchantCategoryGroups).where(eq(merchantCategoryGroups.merchantId, merchantId))
    await tx.insert(merchantCategoryGroups).values({ merchantId, categoryId })
    await tx
      .update(merchants)
      .set({ chosenCategoryId: categoryId })
      .where(and(eq(merchants.id, merchantId), isNotNull(merchants.chosenCategoryId)))

    const uncategorized = isNull(transactions.categoryId)
    const toMove = moveAll ? or(uncategorized, ne(transactions.categoryId, categoryId)) : uncategorized
    const updated = await tx
      .update(transactions)
      .set({ categoryId, updatedAt: new Date() })
      .where(and(eq(transactions.merchantId, merchantId), toMove))
      .returning({ id: transactions.id })
    return updated.length
  })
}

export interface RecategoriseExpenseInput {
  id: number
  categoryId: number
  /** The expense's merchant; needed only with allFromMerchant. */
  merchantId: number | null
  /** Also move the merchant's other expenses, and file its new ones under the category. */
  allFromMerchant: boolean
}

/**
 * Move one expense to a category. With allFromMerchant, every expense of its merchant moves too, and the
 * category becomes the merchant's, so new expenses from it get it. Without, nothing else changes.
 */
export async function recategoriseExpense(db: AppDb, input: RecategoriseExpenseInput): Promise<void> {
  await db
    .update(transactions)
    .set({ categoryId: input.categoryId, updatedAt: new Date() })
    .where(eq(transactions.id, input.id))
  if (input.allFromMerchant && input.merchantId !== null) {
    await setMerchantCategory(db, input.merchantId, input.categoryId, { moveAll: true })
  }
}

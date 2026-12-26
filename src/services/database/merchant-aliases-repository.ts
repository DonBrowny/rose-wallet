import {
  merchantAliases,
  merchantAliasRejections,
  merchantCategoryGroups,
  merchants,
  transactions,
  type Merchant,
  type MerchantAlias,
  type MerchantAliasRejection,
} from '@/db/schema'
import { eq, inArray } from 'drizzle-orm'
import type { AppDb } from './app-db'

// The DB handle is passed in, so the same code runs on the app's expo-sqlite instance
// and on a local SQLite file (specs, the local statement-import command).
export type MerchantAliasDb = AppDb

export async function findMerchantByAliasKey(db: MerchantAliasDb, aliasKey: string): Promise<Merchant | null> {
  const rows = await db
    .select({ id: merchants.id, name: merchants.name })
    .from(merchantAliases)
    .innerJoin(merchants, eq(merchantAliases.merchantId, merchants.id))
    .where(eq(merchantAliases.aliasKey, aliasKey))
  return rows[0] ?? null
}

export async function getMerchantAliases(db: MerchantAliasDb): Promise<MerchantAlias[]> {
  return db.select().from(merchantAliases)
}

/**
 * Point `aliasKey` at a merchant. A key already taken is left as it is, so check the
 * returned row's merchantId: it differs from the one passed when the key was taken by
 * another merchant.
 */
export async function addMerchantAlias(
  db: MerchantAliasDb,
  aliasKey: string,
  merchantId: number
): Promise<MerchantAlias> {
  if (!aliasKey) throw new Error('addMerchantAlias: empty alias key')

  await db.insert(merchantAliases).values({ aliasKey, merchantId }).onConflictDoNothing()
  const [row] = await db.select().from(merchantAliases).where(eq(merchantAliases.aliasKey, aliasKey))
  return row
}

export async function getMerchantAliasRejections(db: MerchantAliasDb): Promise<MerchantAliasRejection[]> {
  return db.select().from(merchantAliasRejections)
}

/** Remember that `aliasKey` is not a name of this merchant: the user said so. */
export async function rejectMerchantAlias(db: MerchantAliasDb, aliasKey: string, merchantId: number): Promise<void> {
  await db.insert(merchantAliasRejections).values({ aliasKey, merchantId }).onConflictDoNothing()
}

/**
 * Fold `removedId` into `survivorId`: its aliases, the names the user said are not its own,
 * and its transactions move to the survivor, then it is deleted. The survivor's category wins: the removed merchant's category
 * links move over only when the survivor has none. Transactions keep their own
 * category_id.
 *
 * Note: drizzle's expo-sqlite driver commits as soon as the transaction callback first
 * awaits, so on device this is not atomic. Each step can be re-run, so calling merge
 * again after a crash finishes the job.
 */
export async function mergeMerchants(db: MerchantAliasDb, survivorId: number, removedId: number): Promise<void> {
  if (survivorId === removedId) throw new Error('mergeMerchants: a merchant cannot be merged into itself')

  const found = await db
    .select({ id: merchants.id })
    .from(merchants)
    .where(inArray(merchants.id, [survivorId, removedId]))
  const ids = new Set(found.map((row) => row.id))
  if (!ids.has(survivorId)) throw new Error(`mergeMerchants: merchant ${survivorId} does not exist`)
  if (!ids.has(removedId)) throw new Error(`mergeMerchants: merchant ${removedId} does not exist`)

  await db.transaction(async (tx) => {
    await tx.update(merchantAliases).set({ merchantId: survivorId }).where(eq(merchantAliases.merchantId, removedId))
    await tx.update(transactions).set({ merchantId: survivorId }).where(eq(transactions.merchantId, removedId))

    const rejections = await tx
      .select({ aliasKey: merchantAliasRejections.aliasKey })
      .from(merchantAliasRejections)
      .where(eq(merchantAliasRejections.merchantId, removedId))
    for (const { aliasKey } of rejections) await rejectMerchantAlias(tx, aliasKey, survivorId)
    await tx.delete(merchantAliasRejections).where(eq(merchantAliasRejections.merchantId, removedId))

    const survivorCategories = await tx
      .select({ id: merchantCategoryGroups.id })
      .from(merchantCategoryGroups)
      .where(eq(merchantCategoryGroups.merchantId, survivorId))
    if (survivorCategories.length > 0) {
      await tx.delete(merchantCategoryGroups).where(eq(merchantCategoryGroups.merchantId, removedId))
    } else {
      await tx
        .update(merchantCategoryGroups)
        .set({ merchantId: survivorId })
        .where(eq(merchantCategoryGroups.merchantId, removedId))
    }

    await tx.delete(merchants).where(eq(merchants.id, removedId))
  })
}

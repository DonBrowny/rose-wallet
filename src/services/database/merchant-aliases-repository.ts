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
import { isPartialKey, merchantLookupKey } from '@/utils/merchant/merchant-lookup-key'
import { and, eq, inArray } from 'drizzle-orm'
import type { AppDb } from './app-db'
import {
  findMerchantByName,
  merchantCategorySetting,
  setMerchantCategorySetting,
  updateMerchantName,
} from './merchants-repository'

// The DB handle is passed in, so the same code runs on the app's expo-sqlite instance
// and on a local SQLite file (specs, the local statement-import command).
export type MerchantAliasDb = AppDb

export async function findMerchantByAliasKey(
  db: MerchantAliasDb,
  aliasKey: string
): Promise<Pick<Merchant, 'id' | 'name'> | null> {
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

/**
 * Remember that `aliasKey` is not a name of this merchant: the user said so. Resolves to the id of the answer, for
 * forgetMerchantAliasRejections, or null when they had said it before.
 */
export async function rejectMerchantAlias(
  db: MerchantAliasDb,
  aliasKey: string,
  merchantId: number
): Promise<number | null> {
  const [row] = await db
    .insert(merchantAliasRejections)
    .values({ aliasKey, merchantId })
    .onConflictDoNothing()
    .returning({ id: merchantAliasRejections.id })
  return row?.id ?? null
}

/** Takes these answers of rejectMerchantAlias back: the user may be asked again. */
export async function forgetMerchantAliasRejections(db: MerchantAliasDb, ids: readonly number[]): Promise<void> {
  await db.delete(merchantAliasRejections).where(inArray(merchantAliasRejections.id, [...ids]))
}

/**
 * `aliasKey` stops being a name of this merchant, and is not asked about as one again. What is recorded under the
 * merchant stays there. The answer comes first: cut short in between, the name is still there to remove.
 */
export async function removeMerchantAlias(db: MerchantAliasDb, aliasKey: string, merchantId: number): Promise<void> {
  await rejectMerchantAlias(db, aliasKey, merchantId)
  await db
    .delete(merchantAliases)
    .where(and(eq(merchantAliases.aliasKey, aliasKey), eq(merchantAliases.merchantId, merchantId)))
}

/** The merchant with this name, in any capitals, or with it among its other names. */
export async function findMerchantByAnyName(
  db: MerchantAliasDb,
  name: string
): Promise<Pick<Merchant, 'id' | 'name'> | null> {
  const named = await findMerchantByName(db, name)
  if (named) return named
  const key = isPartialKey(name) ? null : merchantLookupKey(name)
  return key ? findMerchantByAliasKey(db, key) : null
}

/**
 * Names a merchant. Its old name stays one of its names, because messages and statements still have it. The old name
 * comes first: cut short in between, the merchant only has its name twice.
 */
export async function renameMerchant(db: MerchantAliasDb, merchantId: number, name: string): Promise<void> {
  const [merchant] = await db.select().from(merchants).where(eq(merchants.id, merchantId))
  if (!merchant) throw new Error(`renameMerchant: merchant ${merchantId} does not exist`)
  const key = merchantLookupKey(name)
  if (!key) throw new Error(`renameMerchant: "${name}" names no merchant`)

  const oldKey = merchantLookupKey(merchant.name)
  if (oldKey && oldKey !== key) await addMerchantAlias(db, oldKey, merchantId)
  await updateMerchantName(db, merchantId, name)
  await clearRejections(db, merchantId, [key])
}

/**
 * Fold `removedId` into `survivorId`, which keeps its own name, then delete it. All its names, its own included, become
 * the survivor's, and its transactions move there and keep their own category. What the user chose for the survivor's
 * new spends wins, and so does the category it is linked to: the removed merchant's only fill in. An earlier answer
 * that one of these names is not the survivor's goes.
 *
 * Note: drizzle's expo-sqlite driver commits as soon as the transaction callback first awaits, so on device this is
 * not atomic. The names go first and the merchant last: cut short anywhere, every expense still counts, new spends
 * find the survivor, and calling merge again finishes the job.
 */
export async function mergeMerchants(db: MerchantAliasDb, survivorId: number, removedId: number): Promise<void> {
  if (survivorId === removedId) throw new Error('mergeMerchants: a merchant cannot be merged into itself')

  const found = await db
    .select()
    .from(merchants)
    .where(inArray(merchants.id, [survivorId, removedId]))
  const survivor = found.find(({ id }) => id === survivorId)
  const removed = found.find(({ id }) => id === removedId)
  if (!survivor) throw new Error(`mergeMerchants: merchant ${survivorId} does not exist`)
  if (!removed) throw new Error(`mergeMerchants: merchant ${removedId} does not exist`)

  await db.transaction(async (tx) => {
    await tx.update(merchantAliases).set({ merchantId: survivorId }).where(eq(merchantAliases.merchantId, removedId))
    for (const { name } of [removed, survivor]) {
      const aliasKey = merchantLookupKey(name)
      if (!aliasKey) continue
      await tx
        .insert(merchantAliases)
        .values({ aliasKey, merchantId: survivorId })
        .onConflictDoUpdate({ target: merchantAliases.aliasKey, set: { merchantId: survivorId } })
    }
    if (merchantCategorySetting(survivor) === 'automatic') {
      await setMerchantCategorySetting(tx, survivorId, merchantCategorySetting(removed))
    }
    await tx.update(transactions).set({ merchantId: survivorId }).where(eq(transactions.merchantId, removedId))

    const rejections = await tx
      .select({ aliasKey: merchantAliasRejections.aliasKey })
      .from(merchantAliasRejections)
      .where(eq(merchantAliasRejections.merchantId, removedId))
    for (const { aliasKey } of rejections) await rejectMerchantAlias(tx, aliasKey, survivorId)
    await tx.delete(merchantAliasRejections).where(eq(merchantAliasRejections.merchantId, removedId))
    const names = await tx.select().from(merchantAliases).where(eq(merchantAliases.merchantId, survivorId))
    await clearRejections(
      tx,
      survivorId,
      names.map(({ aliasKey }) => aliasKey)
    )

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

/** Forgets that the user said these names are not the merchant's. */
async function clearRejections(db: MerchantAliasDb, merchantId: number, aliasKeys: string[]): Promise<void> {
  await db
    .delete(merchantAliasRejections)
    .where(
      and(eq(merchantAliasRejections.merchantId, merchantId), inArray(merchantAliasRejections.aliasKey, aliasKeys))
    )
}

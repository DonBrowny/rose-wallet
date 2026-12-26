import {
  merchantAliases,
  merchantAliasRejections,
  merchantCategoryGroups,
  merchants,
  transactions,
  type Merchant,
} from '@/db/schema'
import type { MerchantCategorySetting } from '@/utils/expense/sure-category'
import { and, count, eq, isNull, notExists, or, sql, sum } from 'drizzle-orm'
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

/** Deletes a merchant, unless a transaction, a category, another name or a choice of the user still belongs to it. */
export async function deleteUnusedMerchant(db: AppDb, id: number): Promise<void> {
  const [merchant] = await db.select().from(merchants).where(eq(merchants.id, id))
  if (!merchant || merchantCategorySetting(merchant) !== 'automatic') return
  for (const table of [transactions, merchantCategoryGroups, merchantAliases]) {
    const [used] = await db.select({ id: table.id }).from(table).where(eq(table.merchantId, id)).limit(1)
    if (used) return
  }
  await db.delete(merchantAliasRejections).where(eq(merchantAliasRejections.merchantId, id))
  await db.delete(merchants).where(eq(merchants.id, id))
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

/**
 * The merchant whose name is `name`, ignoring surrounding spaces and the case of a to z: SQLite's lower() leaves
 * other letters as they are, so "Élan" is found only as typed.
 */
export async function findMerchantByName(db: AppDb, name: string): Promise<Merchant | null> {
  const trimmed = name.trim()
  const [row] = await db
    .select()
    .from(merchants)
    .where(or(eq(merchants.name, trimmed), eq(sql`lower(${merchants.name})`, trimmed.toLowerCase())))
    .orderBy(merchants.id)
  return row ?? null
}

export async function updateMerchantName(db: AppDb, merchantId: number, name: string): Promise<void> {
  await db.update(merchants).set({ name: name.trim() }).where(eq(merchants.id, merchantId))
}

/** What the user chose for the merchant's new spends. */
export function merchantCategorySetting({
  alwaysAsk,
  chosenCategoryId,
}: Pick<Merchant, 'alwaysAsk' | 'chosenCategoryId'>): MerchantCategorySetting {
  if (alwaysAsk) return 'always-ask'
  return chosenCategoryId === null ? 'automatic' : { categoryId: chosenCategoryId }
}

export async function getMerchantSetting(db: AppDb, merchantId: number): Promise<MerchantCategorySetting> {
  const [merchant] = await db.select().from(merchants).where(eq(merchants.id, merchantId))
  return merchant ? merchantCategorySetting(merchant) : 'automatic'
}

export async function setMerchantCategorySetting(
  db: AppDb,
  merchantId: number,
  setting: MerchantCategorySetting
): Promise<void> {
  await db
    .update(merchants)
    .set({
      alwaysAsk: setting === 'always-ask',
      chosenCategoryId: typeof setting === 'object' ? setting.categoryId : null,
    })
    .where(eq(merchants.id, merchantId))
}

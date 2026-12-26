import { categories } from '@/db/schema'
import type { AppDb } from '@/services/database/app-db'
import { getOrCreateCategory } from '@/services/database/category-names-repository'
import { findMerchantByAnyName, mergeMerchants } from '@/services/database/merchant-aliases-repository'
import { getMerchantCategoryIds, setMerchantCategory } from '@/services/database/merchant-category-groups-repository'
import { getMerchantSetting, updateMerchantName } from '@/services/database/merchants-repository'
import { eq } from 'drizzle-orm'
import type { StatementImportReport } from './import-statement'

export interface MerchantSuggestionOption {
  merchantId: number
  name: string
}

/** A merchant the import left without a category, as the review shows it. */
export interface MerchantReviewItem {
  /** The merchant the item stands for now: after a merge, the merchant it was merged into. */
  merchantId: number
  /** The merchant's name now: after a merge, the name of the merchant it was merged into. */
  name: string
  /** The name the import gave the merchant. */
  importedName: string
  /** Debit rows this import inserted for the merchant, and their summed amount. */
  transactionCount: number
  total: number
  categoryName: string | null
  /** Existing merchants this one probably is, best first. Empty once merged. */
  suggestions: MerchantSuggestionOption[]
  /** The name of the merchant it was merged into, if it was. */
  mergedInto: string | null
}

/** What a review action left the merchant as. */
export interface MerchantReviewUpdate {
  merchantId: number
  name: string
  categoryName: string | null
  mergedInto: string | null
}

/** One item per merchant the import spent at and left without a category, largest total first. */
export function merchantReviewItems(report: StatementImportReport): MerchantReviewItem[] {
  const suggestionsById = new Map(report.mergeSuggestions.map((entry) => [entry.merchantId, entry.suggestions]))
  return report.uncategorizedMerchants.map((merchant) => ({
    merchantId: merchant.merchantId,
    name: merchant.name,
    importedName: merchant.name,
    transactionCount: merchant.transactionCount,
    total: merchant.total,
    categoryName: null,
    suggestions: (suggestionsById.get(merchant.merchantId) ?? []).map(({ merchantId, name }) => ({ merchantId, name })),
    mergedInto: null,
  }))
}

/**
 * Give the merchant a category: every one of its transactions without a category gets
 * it, and later imports of the merchant are categorized with it.
 */
export async function categorizeMerchant(
  db: AppDb,
  merchant: { merchantId: number; name: string; mergedInto?: string | null },
  categoryName: string
): Promise<MerchantReviewUpdate> {
  const trimmed = categoryName.trim()
  if (!trimmed) throw new Error('categorizeMerchant: the category name is empty')

  // "groceries" files it under Groceries, and the card shows that name.
  const category = await getOrCreateCategory(db, trimmed)
  await setMerchantCategory(db, merchant.merchantId, category.id)
  return {
    merchantId: merchant.merchantId,
    name: merchant.name,
    categoryName: category.name,
    mergedInto: merchant.mergedInto ?? null,
  }
}

/**
 * Merge the merchant into an existing one: its transactions and aliases move over, and
 * when the existing merchant has a category, the moved transactions without one get it. Not
 * when the user wants to be asked about it: they still pick one.
 */
export async function mergeMerchantInto(
  db: AppDb,
  merchantId: number,
  survivor: MerchantSuggestionOption
): Promise<MerchantReviewUpdate> {
  await mergeMerchants(db, survivor.merchantId, merchantId)

  const categoryId = (await getMerchantCategoryIds(db, [survivor.merchantId])).get(survivor.merchantId)
  let categoryName: string | null = null
  if (categoryId !== undefined && (await getMerchantSetting(db, survivor.merchantId)) !== 'always-ask') {
    await setMerchantCategory(db, survivor.merchantId, categoryId)
    categoryName = await getCategoryName(db, categoryId)
  }
  return { merchantId: survivor.merchantId, name: survivor.name, categoryName, mergedInto: survivor.name }
}

/**
 * Rename the merchant. When another merchant already has that name, or goes by it too, the two
 * are the same merchant: this one is merged into it.
 */
export async function renameMerchant(
  db: AppDb,
  merchant: { merchantId: number; categoryName: string | null; mergedInto?: string | null },
  name: string
): Promise<MerchantReviewUpdate> {
  const trimmed = name.trim()
  if (!trimmed) throw new Error('renameMerchant: the name is empty')

  const sameName = await findMerchantByAnyName(db, trimmed)
  if (sameName && sameName.id !== merchant.merchantId) {
    return mergeMerchantInto(db, merchant.merchantId, { merchantId: sameName.id, name: sameName.name })
  }

  await updateMerchantName(db, merchant.merchantId, trimmed)
  return {
    merchantId: merchant.merchantId,
    name: trimmed,
    categoryName: merchant.categoryName,
    mergedInto: merchant.mergedInto ?? null,
  }
}

async function getCategoryName(db: AppDb, categoryId: number): Promise<string | null> {
  const [row] = await db.select({ name: categories.name }).from(categories).where(eq(categories.id, categoryId))
  return row?.name ?? null
}

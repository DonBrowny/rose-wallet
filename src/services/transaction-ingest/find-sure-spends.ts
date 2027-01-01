import type { AppDb } from '@/services/database/app-db'
import { OTHER_CATEGORY } from '@/services/database/category-edits-repository'
import { findCategoryByName } from '@/services/database/category-names-repository'
import { fetchPastExpenses } from '@/services/database/transactions-repository'
import type { ExtractedTxn } from '@/types/sms-parsing'
import {
  anyAmountCategory,
  isSureOfAnyAmount,
  sureCategory,
  type MerchantCategorySetting,
} from '@/utils/expense/sure-category'
import { isPartialKey, merchantLookupKey } from '@/utils/merchant/merchant-lookup-key'
import { loadKnownMerchants, type FoundMerchant } from './known-merchants'

/** What a scan files an SMS under without asking. */
export interface SureSpend {
  merchantId: number
  /** Every merchant with its name (FoundMerchant.namesakeIds). */
  namesakeIds: number[]
  categoryId: number
  /**
   * Rose is as sure of the merchant's other spends, in this category. False when it is sure of this amount only: a
   * wallet's bill. Some other amounts can still be asked about, or be in another category (sureCategory).
   */
  isAnyAmount: boolean
}

export interface FoundSpend {
  sure: SureSpend | null
  /** The category to start from when the user is asked: also what Rose learned of a merchant set to Always ask. */
  guessId: number | null
}

/**
 * What each spend is filed under when Rose is sure of its merchant and category (sureCategory). A merchant is
 * sure when the message has one of its names, whole. One that only looks like it, or has no name of its own (the shared
 * "Unknown" of older versions), is not. `exceptScan`: a scan does not learn from what it adds itself. `now`: what
 * "recent" is counted back from.
 */
export async function findSureSpends(
  db: AppDb,
  spends: readonly Pick<ExtractedTxn, 'merchantRaw' | 'amount'>[],
  exceptScan?: Date,
  now = new Date()
): Promise<FoundSpend[]> {
  if (spends.length === 0) return []
  const known = await loadKnownMerchants(db)

  function sureMerchant(name: string): FoundMerchant | null {
    const key = merchantLookupKey(name)
    if (!key || isPartialKey(name)) return null
    const merchant = known.find(key)
    return merchant && merchantLookupKey(merchant.name) ? merchant : null
  }

  const found = spends.map(({ merchantRaw }) => sureMerchant(merchantRaw))
  const merchantIds = new Set(found.flatMap((merchant) => merchant?.namesakeIds ?? []))
  const past = await fetchPastExpenses(db, [...merchantIds], exceptScan)
  const otherCategoryId = (await findCategoryByName(db, OTHER_CATEGORY))?.id ?? null

  return found.map((merchant, index) => {
    if (!merchant) return { sure: null, guessId: null }
    const { merchantId, namesakeIds, setting } = merchant
    const learnedFrom = { past: namesakeIds.flatMap((id) => past.get(id) ?? []), otherCategoryId, now }
    const categoryWith = (chosen: MerchantCategorySetting) =>
      sureCategory({ ...learnedFrom, amount: spends[index].amount, setting: chosen })
    const categoryId = categoryWith(setting)
    // A spend of an amount filed elsewhere before is in a category of its own, for that amount only.
    const isAnyAmount =
      setting === 'automatic'
        ? categoryId !== null && categoryId === anyAmountCategory(learnedFrom)
        : isSureOfAnyAmount({ ...learnedFrom, setting })
    return {
      sure: categoryId === null ? null : { merchantId, namesakeIds, categoryId, isAnyAmount },
      guessId: categoryId ?? categoryWith('automatic'),
    }
  })
}

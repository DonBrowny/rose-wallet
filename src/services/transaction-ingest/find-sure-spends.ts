import type { AppDb } from '@/services/database/app-db'
import { OTHER_CATEGORY } from '@/services/database/category-edits-repository'
import { findCategoryByName } from '@/services/database/category-names-repository'
import { fetchPastExpenses } from '@/services/database/transactions-repository'
import type { ExtractedTxn } from '@/types/sms-parsing'
import { sureCategory } from '@/utils/expense/sure-category'
import { isPartialKey, merchantLookupKey } from '@/utils/merchant/merchant-lookup-key'
import { loadKnownMerchants, type FoundMerchant } from './known-merchants'

/** What a scan files an SMS under without asking. */
export interface SureSpend {
  merchantId: number
  /** Every merchant with its name (FoundMerchant.namesakeIds). */
  namesakeIds: number[]
  categoryId: number
}

/**
 * What each spend is filed under when Rose is sure of its merchant and category (sureCategory), else null. A merchant is
 * sure when the message has one of its names, whole. One that only looks like it, or has no name of its own (the shared
 * "Unknown" of older versions), is not. `exceptScan`: a scan does not learn from what it adds itself.
 */
export async function findSureSpends(
  db: AppDb,
  spends: readonly Pick<ExtractedTxn, 'merchantRaw' | 'amount'>[],
  exceptScan?: Date
): Promise<(SureSpend | null)[]> {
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
    if (!merchant) return null
    const categoryId = sureCategory({
      amount: spends[index].amount,
      // Settings › Merchants (#205) will let the user choose; until then every merchant is learned.
      setting: 'automatic',
      past: merchant.namesakeIds.flatMap((id) => past.get(id) ?? []),
      otherCategoryId,
    })
    return categoryId === null
      ? null
      : { merchantId: merchant.merchantId, namesakeIds: merchant.namesakeIds, categoryId }
  })
}

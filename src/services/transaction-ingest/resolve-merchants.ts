import type { AppDb } from '@/services/database/app-db'
import { addMerchantAlias, getMerchantAliases } from '@/services/database/merchant-aliases-repository'
import { getMerchantCategoryIds } from '@/services/database/merchant-category-groups-repository'
import { createMerchant, getMerchants } from '@/services/database/merchants-repository'
import { merchantKeyFromName } from '@/utils/merchant/merchant-key-from-name'
import { merchantNameFromKey } from '@/utils/merchant/merchant-name-from-key'

export interface ResolvedMerchant {
  merchantId: number
  categoryId: number | null
  /** True when this call created the merchant. */
  created: boolean
}

/**
 * Find or create the merchant for each merchant key, in this order:
 * 1. an alias with that key: its merchant, with the merchant's category if it has one;
 * 2. a merchant whose name gives that key (one created before aliases existed, such as
 *    "Sunrise Dairy" for "sunrise dairy"): that merchant, and the key becomes its alias;
 * 3. otherwise a new merchant named from the key, with the key as its alias and no
 *    category.
 */
export async function resolveMerchants(db: AppDb, keys: Iterable<string>): Promise<Map<string, ResolvedMerchant>> {
  const wanted = [...new Set(keys)].filter(Boolean)
  const resolved = new Map<string, ResolvedMerchant>()
  if (wanted.length === 0) return resolved

  const merchantIdByAlias = new Map((await getMerchantAliases(db)).map((alias) => [alias.aliasKey, alias.merchantId]))
  const merchantIdByNameKey = new Map<string, number>()
  for (const merchant of await getMerchants(db)) {
    const nameKey = merchantKeyFromName(merchant.name)
    if (nameKey && !merchantIdByNameKey.has(nameKey)) merchantIdByNameKey.set(nameKey, merchant.id)
  }

  const createdIds = new Set<number>()
  for (const key of wanted) {
    let merchantId = merchantIdByAlias.get(key)
    if (merchantId === undefined) {
      merchantId = merchantIdByNameKey.get(key)
      if (merchantId === undefined) {
        merchantId = await createMerchant(db, merchantNameFromKey(key))
        createdIds.add(merchantId)
      }
      await addMerchantAlias(db, key, merchantId)
    }
    resolved.set(key, { merchantId, categoryId: null, created: createdIds.has(merchantId) })
  }

  const categoryByMerchant = await getMerchantCategoryIds(
    db,
    [...resolved.values()].filter((merchant) => !merchant.created).map((merchant) => merchant.merchantId)
  )
  for (const merchant of resolved.values()) {
    merchant.categoryId = categoryByMerchant.get(merchant.merchantId) ?? null
  }
  return resolved
}

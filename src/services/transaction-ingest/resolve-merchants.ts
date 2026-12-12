import type { AppDb } from '@/services/database/app-db'
import { addMerchantAlias, getMerchantAliases } from '@/services/database/merchant-aliases-repository'
import { getMerchantCategoryIds } from '@/services/database/merchant-category-groups-repository'
import { createMerchant, getMerchants } from '@/services/database/merchants-repository'
import { merchantKeyFromName } from '@/utils/merchant/merchant-key-from-name'
import { merchantNameFromKey } from '@/utils/merchant/merchant-name-from-key'

export interface FoundMerchant {
  merchantId: number
  categoryId: number | null
  /** Found by the merchant's name, not by an alias: the key is not yet its alias. */
  byName: boolean
}

export interface ResolvedMerchant {
  merchantId: number
  categoryId: number | null
  /** True when this call created the merchant. */
  created: boolean
}

/**
 * The existing merchant for each merchant key, without writing anything:
 * 1. an alias with that key: its merchant;
 * 2. else a merchant whose name gives that key (one created before aliases existed, such
 *    as "Sunrise Dairy" for "sunrise dairy").
 * Each comes with the merchant's category, if it has one. Keys with neither are left out.
 */
export async function findMerchants(db: AppDb, keys: Iterable<string>): Promise<Map<string, FoundMerchant>> {
  const wanted = [...new Set(keys)].filter(Boolean)
  const found = new Map<string, FoundMerchant>()
  if (wanted.length === 0) return found

  const merchantIdByAlias = new Map((await getMerchantAliases(db)).map((alias) => [alias.aliasKey, alias.merchantId]))
  const merchantIdByNameKey = new Map<string, number>()
  for (const merchant of await getMerchants(db)) {
    const nameKey = merchantKeyFromName(merchant.name)
    if (nameKey && !merchantIdByNameKey.has(nameKey)) merchantIdByNameKey.set(nameKey, merchant.id)
  }

  for (const key of wanted) {
    const byAlias = merchantIdByAlias.get(key)
    const merchantId = byAlias ?? merchantIdByNameKey.get(key)
    if (merchantId !== undefined) found.set(key, { merchantId, categoryId: null, byName: byAlias === undefined })
  }

  const categoryByMerchant = await getMerchantCategoryIds(
    db,
    [...found.values()].map((merchant) => merchant.merchantId)
  )
  for (const merchant of found.values()) {
    merchant.categoryId = categoryByMerchant.get(merchant.merchantId) ?? null
  }
  return found
}

/**
 * Find or create the merchant for each merchant key. An existing merchant is found as
 * findMerchants does; one found by name gets the key as its alias. Otherwise a new
 * merchant is created, named from the key, with the key as its alias and no category.
 */
export async function resolveMerchants(db: AppDb, keys: Iterable<string>): Promise<Map<string, ResolvedMerchant>> {
  const wanted = [...new Set(keys)].filter(Boolean)
  const found = await findMerchants(db, wanted)
  const resolved = new Map<string, ResolvedMerchant>()

  for (const key of wanted) {
    const existing = found.get(key)
    if (existing) {
      if (existing.byName) await addMerchantAlias(db, key, existing.merchantId)
      resolved.set(key, { merchantId: existing.merchantId, categoryId: existing.categoryId, created: false })
      continue
    }
    const merchantId = await createMerchant(db, merchantNameFromKey(key))
    await addMerchantAlias(db, key, merchantId)
    resolved.set(key, { merchantId, categoryId: null, created: true })
  }
  return resolved
}

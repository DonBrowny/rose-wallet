import type { AppDb } from '@/services/database/app-db'
import { addMerchantAlias } from '@/services/database/merchant-aliases-repository'
import { getMerchantCategoryIds } from '@/services/database/merchant-category-groups-repository'
import { createMerchant } from '@/services/database/merchants-repository'
import { merchantNameFromKey } from '@/utils/merchant/merchant-name-from-key'
import { loadKnownMerchants, type FoundMerchant } from './known-merchants'

export interface ResolvedMerchant {
  merchantId: number
  categoryId: number | null
  /** True when this call created the merchant. */
  created: boolean
  /** True when this call made the key an alias of the merchant. */
  aliasAdded: boolean
}

export interface ResolveOptions {
  /** What to call the merchant created for a key. Without a name here, it is named from the key. */
  names?: ReadonlyMap<string, string>
  /** The merchant the user said a key is, for a key that has none yet. */
  confirmed?: ReadonlyMap<string, number>
}

/**
 * The existing merchant for each merchant key, with the category its spends are filed under, without writing anything
 * (see KnownMerchants.find). There is none for a merchant the user wants to be asked about. Keys with no merchant are
 * left out.
 */
export async function findMerchants(db: AppDb, keys: Iterable<string>): Promise<Map<string, FoundMerchant>> {
  const wanted = [...new Set(keys)].filter(Boolean)
  const found = new Map<string, FoundMerchant>()
  if (wanted.length === 0) return found

  const known = await loadKnownMerchants(db)
  for (const key of wanted) {
    const merchant = known.find(key)
    if (merchant) found.set(key, merchant.setting === 'always-ask' ? { ...merchant, categoryId: null } : merchant)
  }
  return found
}

/**
 * Find or create the merchant for each merchant key. An existing merchant is found as
 * findMerchants does; one found by name gets the key as its alias, and so does the one the
 * user confirmed. Otherwise a new merchant is created, with the key as its alias and no category.
 */
export async function resolveMerchants(
  db: AppDb,
  keys: Iterable<string>,
  { names, confirmed }: ResolveOptions = {}
): Promise<Map<string, ResolvedMerchant>> {
  const wanted = [...new Set(keys)].filter(Boolean)
  const found = await findMerchants(db, wanted)
  const resolved = new Map<string, ResolvedMerchant>()

  for (const key of wanted) {
    const existing = found.get(key)
    if (existing) {
      const { merchantId, categoryId, byName } = existing
      if (byName) await addMerchantAlias(db, key, merchantId)
      resolved.set(key, { merchantId, categoryId, created: false, aliasAdded: byName })
      continue
    }
    const confirmedId = confirmed?.get(key)
    if (confirmedId !== undefined) {
      await addMerchantAlias(db, key, confirmedId)
      const categoryId = (await getMerchantCategoryIds(db, [confirmedId])).get(confirmedId) ?? null
      resolved.set(key, { merchantId: confirmedId, categoryId, created: false, aliasAdded: true })
      continue
    }
    const merchantId = await createMerchant(db, names?.get(key) ?? merchantNameFromKey(key))
    await addMerchantAlias(db, key, merchantId)
    resolved.set(key, { merchantId, categoryId: null, created: true, aliasAdded: true })
  }
  return resolved
}

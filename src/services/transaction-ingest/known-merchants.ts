import type { AppDb } from '@/services/database/app-db'
import { getMerchantAliases, getMerchantAliasRejections } from '@/services/database/merchant-aliases-repository'
import { getMerchantCategoryIds } from '@/services/database/merchant-category-groups-repository'
import { getMerchants, merchantCategorySetting } from '@/services/database/merchants-repository'
import type { MerchantCategorySetting } from '@/utils/expense/sure-category'
import { isMerchantKey, merchantLookupKey } from '@/utils/merchant/merchant-lookup-key'
import { suggestMerchants, type AliasCandidate, type MerchantSuggestion } from '@/utils/merchant/suggest-merchants'

export interface FoundMerchant {
  merchantId: number
  name: string
  /** Where its spends probably go: the category the user chose for them, else the one it is linked to. */
  categoryId: number | null
  /** What the user chose for its new spends. */
  setting: MerchantCategorySetting
  /** Every merchant with this name, itself first: before aliases existed, "Swiggy" and "SWIGGY" were two. */
  namesakeIds: number[]
  /** Found by the merchant's name, not by an alias: the key is not yet its alias. */
  byName: boolean
}

export type SuggestedMerchant = MerchantSuggestion & Pick<FoundMerchant, 'name' | 'categoryId'>

/** Every merchant as it was when loaded, to look merchant keys up in. Writes nothing, and does not ask for a source. */
export interface KnownMerchants {
  /**
   * The merchant with this key: the one it is an alias of, else one whose name gives the key (created before aliases
   * existed, such as "Sunrise Dairy" for "sunrise dairy").
   */
  find: (key: string) => FoundMerchant | null
  /**
   * The other merchants this key probably belongs to, best first, without those the user said it does not. Compares
   * the key with every name there is, so ask only for a key that is shown.
   */
  suggest: (key: string) => SuggestedMerchant[]
}

export async function loadKnownMerchants(db: AppDb): Promise<KnownMerchants> {
  const aliases = (await getMerchantAliases(db)).filter(({ aliasKey }) => isMerchantKey(aliasKey))
  const merchants = await getMerchants(db)
  const categoryIds = await getMerchantCategoryIds(db)
  const rejections = await getMerchantAliasRejections(db)

  const nameById = new Map(merchants.map(({ id, name }) => [id, name]))
  const settingById = new Map(merchants.map((merchant) => [merchant.id, merchantCategorySetting(merchant)]))
  const idByAlias = new Map(aliases.map(({ aliasKey, merchantId }) => [aliasKey, merchantId]))
  const idsByNameKey = new Map<string, number[]>()
  const candidates: AliasCandidate[] = [...aliases]
  for (const { id, name } of merchants) {
    const key = merchantLookupKey(name)
    if (!key) continue
    idsByNameKey.set(key, [...(idsByNameKey.get(key) ?? []), id])
    candidates.push({ aliasKey: key, merchantId: id })
  }
  const suggested = new Map<string, SuggestedMerchant[]>()

  function find(key: string): FoundMerchant | null {
    const byAlias = idByAlias.get(key)
    const namesakes = idsByNameKey.get(key) ?? []
    const merchantId = byAlias ?? namesakes[0]
    if (merchantId === undefined) return null
    // Before the review looked names up here, a statement's "Swiggy" and a message's "SWIGGY" were two merchants.
    const namesakeIds = [...new Set([merchantId, ...namesakes])]
    const withCategory = namesakeIds.find((id) => categoryIds.has(id))
    const setting = oneSetting(namesakeIds.map((id) => settingById.get(id) ?? 'automatic'))
    const linkedId = withCategory === undefined ? null : (categoryIds.get(withCategory) ?? null)
    return {
      merchantId,
      name: nameById.get(merchantId) ?? '',
      categoryId: typeof setting === 'object' ? setting.categoryId : linkedId,
      setting,
      namesakeIds,
      byName: byAlias === undefined,
    }
  }

  function suggest(key: string): SuggestedMerchant[] {
    const known = suggested.get(key)
    if (known) return known
    const excluded = new Set(rejections.filter(({ aliasKey }) => aliasKey === key).map(({ merchantId }) => merchantId))
    const own = find(key)
    if (own) excluded.add(own.merchantId)
    const others = candidates.filter(({ merchantId }) => !excluded.has(merchantId))
    const result = suggestMerchants(key, others).map((suggestion) => ({
      ...suggestion,
      name: nameById.get(suggestion.merchantId) ?? '',
      categoryId: categoryIds.get(suggestion.merchantId) ?? null,
    }))
    suggested.set(key, result)
    return result
  }

  return { find, suggest }
}

/** What the user chose for merchants with one name. When they differ, Rose asks. */
function oneSetting(settings: MerchantCategorySetting[]): MerchantCategorySetting {
  const chosen = settings.filter((setting) => setting !== 'automatic')
  if (chosen.length === 0) return 'automatic'
  const [first] = chosen
  const isSame = (setting: MerchantCategorySetting) =>
    typeof first === 'object' && typeof setting === 'object' && setting.categoryId === first.categoryId
  return chosen.every(isSame) ? first : 'always-ask'
}

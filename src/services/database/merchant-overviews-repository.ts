import { merchantAliases, merchants, transactions } from '@/db/schema'
import type { MerchantCategorySetting } from '@/utils/expense/sure-category'
import { merchantLookupKey } from '@/utils/merchant/merchant-lookup-key'
import { and, count, isNotNull, sum } from 'drizzle-orm'
import type { AppDb } from './app-db'
import { merchantCategorySetting } from './merchants-repository'
import { countedExpenses } from './transactions-repository'

/** A merchant as Settings › Merchants shows it. */
export interface MerchantOverview {
  id: number
  name: string
  /** The keys of its other names (merchant_aliases), without the one its own name gives. In alphabetical order. */
  otherNames: string[]
  /** What the user chose for its new spends. */
  setting: MerchantCategorySetting
  /** Counted expenses, all time, and what they add up to. */
  count: number
  total: number
  /** Each category its expenses have now, null for those with none. */
  categoryIds: (number | null)[]
}

/**
 * Every merchant that has a name, the one with the most expenses first, then by name. The shared "Unknown" of older
 * versions is not a merchant.
 */
export async function fetchMerchantOverviews(db: AppDb): Promise<MerchantOverview[]> {
  const rows = await db.select().from(merchants)
  const aliases = await db.select().from(merchantAliases).orderBy(merchantAliases.aliasKey)
  const usage = await db
    .select({
      merchantId: transactions.merchantId,
      categoryId: transactions.categoryId,
      count: count(),
      total: sum(transactions.amount),
    })
    .from(transactions)
    .where(and(countedExpenses(), isNotNull(transactions.merchantId)))
    .groupBy(transactions.merchantId, transactions.categoryId)
    .orderBy(transactions.categoryId)

  const overviews = new Map<number, MerchantOverview & { ownKey: string }>()
  for (const merchant of rows) {
    const ownKey = merchantLookupKey(merchant.name)
    if (!ownKey) continue
    overviews.set(merchant.id, {
      id: merchant.id,
      name: merchant.name,
      ownKey,
      otherNames: [],
      setting: merchantCategorySetting(merchant),
      count: 0,
      total: 0,
      categoryIds: [],
    })
  }
  for (const { merchantId, aliasKey } of aliases) {
    const overview = overviews.get(merchantId)
    if (overview && aliasKey !== overview.ownKey) overview.otherNames.push(aliasKey)
  }
  for (const row of usage) {
    const overview = overviews.get(row.merchantId as number)
    if (!overview) continue
    overview.count += row.count
    overview.total += Number(row.total ?? 0)
    overview.categoryIds.push(row.categoryId)
  }

  return [...overviews.values()]
    .map(({ ownKey: _, total, ...overview }) => ({ ...overview, total: Math.round(total * 100) / 100 }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name) || a.id - b.id)
}

import { merchantAliases, merchants, transactions } from '@/db/schema'
import {
  RECENT_LOOKED_AT,
  recentUntil,
  type MerchantCategorySetting,
  type PastExpense,
} from '@/utils/expense/sure-category'
import { merchantLookupKey } from '@/utils/merchant/merchant-lookup-key'
import { and, count, isNotNull, isNull, lt, or, sql, sum } from 'drizzle-orm'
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
  /** Its newest expenses up to today, RECENT_LOOKED_AT at most, however old: enough for recentCategory. */
  latest: PastExpense[]
}

/**
 * Every merchant that has a name, the one with the most expenses first, then by name. The shared "Unknown" of older
 * versions is not a merchant. `now`: expenses dated after its day are not among the newest (recentUntil).
 */
export async function fetchMerchantOverviews(db: AppDb, now = new Date()): Promise<MerchantOverview[]> {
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
  const ranked = db
    .select({
      merchantId: transactions.merchantId,
      id: transactions.id,
      amount: transactions.amount,
      categoryId: transactions.categoryId,
      occurredAt: transactions.occurredAt,
      rank: sql<number>`row_number() over (partition by ${transactions.merchantId} order by ${transactions.occurredAt} desc, ${transactions.id} desc)`.as(
        'rank'
      ),
    })
    .from(transactions)
    .where(
      and(
        countedExpenses(),
        isNotNull(transactions.merchantId),
        // As recentCategory: one dated after today would push out a fifth that a scan counts.
        or(isNull(transactions.occurredAt), lt(transactions.occurredAt, recentUntil(now)))
      )
    )
    .as('ranked')
  const latest = await db
    .select({
      merchantId: ranked.merchantId,
      id: ranked.id,
      amount: ranked.amount,
      categoryId: ranked.categoryId,
      occurredAt: ranked.occurredAt,
    })
    .from(ranked)
    .where(sql`${ranked.rank} <= ${RECENT_LOOKED_AT}`)
    .orderBy(ranked.merchantId, sql`${ranked.rank}`)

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
      latest: [],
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
  for (const { merchantId, ...expense } of latest) overviews.get(merchantId as number)?.latest.push(expense)

  return [...overviews.values()]
    .map(({ ownKey: _, total, ...overview }) => ({ ...overview, total: Math.round(total * 100) / 100 }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name) || a.id - b.id)
}

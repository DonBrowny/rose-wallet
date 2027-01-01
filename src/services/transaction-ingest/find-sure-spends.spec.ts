import { categories, merchants, transactions } from '@/db/schema'
import { recategoriseExpense } from '@/services/database/merchant-category-groups-repository'
import { setMerchantCategorySetting } from '@/services/database/merchants-repository'
import { fetchMerchantOverviews } from '@/services/database/merchant-overviews-repository'
import { countMerchantExpenses } from '@/services/database/transactions-repository'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { pastExpensesLine } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import { RECENT_DAYS, type MerchantCategorySetting } from '@/utils/expense/sure-category'
import { UNCATEGORIZED_LOOK } from '@/utils/category/category-look'
import { learnedCategory } from '@/utils/merchant/describe-merchant'
import { findSureSpends } from './find-sure-spends'

const FOOD = 1
const GROCERIES = 2
const OTHER = 3
const SHOPPING = 4

/** Noon of the day `days` days before today. */
function daysAgo(days: number): Date {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - days, 12)
}

let dbFile: string
let local: LocalSqliteDb

beforeEach(async () => {
  dbFile = tempDbPath()
  local = await openLocalSqliteDb(dbFile)
  await local.db
    .insert(categories)
    .values([{ name: 'Food' }, { name: 'Groceries' }, { name: 'Other' }, { name: 'Shopping' }])
  await local.db.insert(merchants).values({ name: 'Swiggy' })
})

afterEach(() => {
  local.client.close()
  removeDbFile(dbFile)
})

describe('"Also use for all expenses from Swiggy"', () => {
  const settings: [string, MerchantCategorySetting][] = [
    ['Automatic', 'automatic'],
    ['a chosen category', { categoryId: FOOD }],
    ['Always ask', 'always-ask'],
  ]
  // Recent ones (#284), ones older than RECENT_DAYS, and ones with no date.
  const ages: [string, Date | null][] = [
    ['recent', daysAgo(2)],
    [`over ${RECENT_DAYS} days old`, daysAgo(RECENT_DAYS + 20)],
    ['undated', null],
  ]
  const cases = settings.flatMap(([name, setting]) =>
    [0, 1, 2, 3].flatMap((others) =>
      [GROCERIES, OTHER].flatMap((moveTo) => ages.map(([age, at]) => ({ name, setting, others, moveTo, age, at })))
    )
  )

  it.each(cases)(
    'says what then happens to a new spend: $name, $others others, to $moveTo, $age',
    async ({ setting, others, moveTo, at }) => {
      await setMerchantCategorySetting(local.db, 1, setting)
      for (let index = 0; index <= others; index++) {
        const occurredAt = at && new Date(at.getTime() - index * 60_000)
        await local.db
          .insert(transactions)
          .values({ amount: 100 + index, type: 'debit', merchantId: 1, categoryId: FOOD, occurredAt })
      }
      const count = await countMerchantExpenses(local.db, 1, 1)
      const line = pastExpensesLine(count, setting, moveTo === OTHER ? 'Other' : 'Groceries')

      await recategoriseExpense(local.db, { id: 1, categoryId: moveTo, merchantId: 1, allFromMerchant: true })

      const [{ sure }] = await findSureSpends(local.db, [{ merchantRaw: 'SWIGGY', amount: 999 }])
      expect(/new ones as they arrive/i.test(line)).toBe(sure?.categoryId === moveTo)
      if (setting === 'always-ask') expect(line).toContain('Rose still asks about new ones')
    }
  )
})

describe('the merchant page says what a scan files a new spend under (#284)', () => {
  const F = FOOD
  const S = SHOPPING
  // Categories, the newest first, one a day from yesterday back, then expenses of their own age as [category, days ago].
  const histories: [string, number[], [number, number][], string | null][] = [
    ['F F F F F, and S two years ago', [F, F, F, F, F], [[S, 730]], 'Food'],
    ['F F S F S', [F, F, S, F, S], [], 'Food'],
    ['S F F F F', [S, F, F, F, F], [], null],
    ['F F F over a year ago', [], [[F, 400], [F, 500], [F, 600]], 'Food'], // prettier-ignore
    ['S last month, F F F over a year ago', [S], [[F, 400], [F, 500], [F, 600]], null], // prettier-ignore
    [`F F S, and F on day ${RECENT_DAYS}`, [F, F, S], [[F, RECENT_DAYS]], 'Food'],
    [`F F S, and F on day ${RECENT_DAYS + 1}`, [F, F, S], [[F, RECENT_DAYS + 1]], null],
    ['five under Other', [OTHER, OTHER, OTHER, OTHER, OTHER], [], null],
    ['F F S F, and S dated 30 days ahead', [F, F, S, F], [[S, -30]], 'Food'],
    [
      'F F S F S, and S S dated ahead',
      [F, F, S, F, S],
      [
        [S, -30],
        [S, -60],
      ],
      'Food',
    ],
  ]

  it.each(histories)('%s', async (_, recent, older, filed) => {
    const rows = [
      ...recent.map((categoryId, index) => ({ categoryId, at: daysAgo(index + 1) })),
      ...older.map(([categoryId, days]) => ({ categoryId, at: daysAgo(days) })),
    ]
    for (const [index, { categoryId, at }] of rows.entries()) {
      await local.db
        .insert(transactions)
        .values({ amount: 100 + index, type: 'debit', merchantId: 1, categoryId, occurredAt: at })
    }
    const categoryRows = (await local.db.select().from(categories)).map(({ id, name }) => ({
      id,
      name,
      look: UNCATEGORIZED_LOOK,
    }))
    const [overview] = await fetchMerchantOverviews(local.db)
    const line = learnedCategory(overview, categoryRows, new Date())

    const [{ sure }] = await findSureSpends(local.db, [{ merchantRaw: 'SWIGGY', amount: 999 }])
    expect(line).toBe(categoryRows.find(({ id }) => id === sure?.categoryId)?.name ?? null)
    expect(line).toBe(filed)
  })
})

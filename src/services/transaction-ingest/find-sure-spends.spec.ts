import { categories, merchants, transactions } from '@/db/schema'
import { recategoriseExpense } from '@/services/database/merchant-category-groups-repository'
import { setMerchantCategorySetting } from '@/services/database/merchants-repository'
import { countMerchantExpenses } from '@/services/database/transactions-repository'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { pastExpensesLine } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import type { MerchantCategorySetting } from '@/utils/expense/sure-category'
import { findSureSpends } from './find-sure-spends'

const FOOD = 1
const GROCERIES = 2
const OTHER = 3

let dbFile: string
let local: LocalSqliteDb

beforeEach(async () => {
  dbFile = tempDbPath()
  local = await openLocalSqliteDb(dbFile)
  await local.db.insert(categories).values([{ name: 'Food' }, { name: 'Groceries' }, { name: 'Other' }])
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
  const cases = settings.flatMap(([name, setting]) =>
    [0, 1, 2, 3].flatMap((others) => [GROCERIES, OTHER].map((moveTo) => ({ name, setting, others, moveTo })))
  )

  it.each(cases)(
    'says what then happens to a new spend: $name, $others others, to $moveTo',
    async ({ setting, others, moveTo }) => {
      await setMerchantCategorySetting(local.db, 1, setting)
      for (let index = 0; index <= others; index++) {
        await local.db
          .insert(transactions)
          .values({ amount: 100 + index, type: 'debit', merchantId: 1, categoryId: FOOD })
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

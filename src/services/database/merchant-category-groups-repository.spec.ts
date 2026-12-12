import { categories, merchantCategoryGroups, merchants, TRANSACTION_TYPE, transactions } from '@/db/schema'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { asc } from 'drizzle-orm'
import { getMerchantCategoryIds, setMerchantCategory } from './merchant-category-groups-repository'

// Synthetic merchant names only.
describe('merchant category groups repository', () => {
  let dbFile: string
  let local: LocalSqliteDb
  let db: LocalSqliteDb['db']

  beforeEach(async () => {
    dbFile = tempDbPath()
    local = await openLocalSqliteDb(dbFile)
    db = local.db
  })

  afterEach(() => {
    local.client.close()
    removeDbFile(dbFile)
  })

  async function addMerchant(name: string): Promise<number> {
    const [row] = await db.insert(merchants).values({ name }).returning({ id: merchants.id })
    return row.id
  }

  async function addCategory(name: string): Promise<number> {
    const [row] = await db.insert(categories).values({ name }).returning({ id: categories.id })
    return row.id
  }

  async function addTransaction(merchantId: number, categoryId: number | null = null): Promise<void> {
    await db
      .insert(transactions)
      .values({ amount: 120, type: TRANSACTION_TYPE.Debit, merchantId, categoryId, source: 'statement' })
  }

  describe('setMerchantCategory', () => {
    it('categorizes the merchant’s uncategorized transactions only', async () => {
      const dairy = await addMerchant('Sunrise Dairy')
      const cafe = await addMerchant('River Cafe')
      const groceries = await addCategory('Groceries')
      const treats = await addCategory('Treats')
      await addTransaction(dairy)
      await addTransaction(dairy, treats)
      await addTransaction(cafe)

      expect(await setMerchantCategory(db, dairy, groceries)).toBe(1)

      const rows = await db.select().from(transactions).orderBy(asc(transactions.id))
      expect(rows.map((t) => t.categoryId)).toEqual([groceries, treats, null])
    })

    it('replaces the merchant’s earlier categories', async () => {
      const dairy = await addMerchant('Sunrise Dairy')
      const groceries = await addCategory('Groceries')
      const treats = await addCategory('Treats')
      await db.insert(merchantCategoryGroups).values({ merchantId: dairy, categoryId: treats })

      await setMerchantCategory(db, dairy, groceries)

      expect(await db.select().from(merchantCategoryGroups)).toEqual([
        expect.objectContaining({ merchantId: dairy, categoryId: groceries }),
      ])
    })
  })

  describe('getMerchantCategoryIds', () => {
    it('gives each merchant its first category and skips merchants without one', async () => {
      const dairy = await addMerchant('Sunrise Dairy')
      const cafe = await addMerchant('River Cafe')
      const groceries = await addCategory('Groceries')
      const treats = await addCategory('Treats')
      await db.insert(merchantCategoryGroups).values([
        { merchantId: dairy, categoryId: groceries },
        { merchantId: dairy, categoryId: treats },
      ])

      expect(await getMerchantCategoryIds(db, [dairy, cafe])).toEqual(new Map([[dairy, groceries]]))
      expect(await getMerchantCategoryIds(db, [])).toEqual(new Map())
    })
  })
})

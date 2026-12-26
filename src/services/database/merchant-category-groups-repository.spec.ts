import { categories, merchantCategoryGroups, merchants, TRANSACTION_TYPE, transactions } from '@/db/schema'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { asc } from 'drizzle-orm'
import { findMerchants } from '@/services/transaction-ingest/resolve-merchants'
import {
  ensureMerchantCategoryGroup,
  getMerchantCategoryIds,
  recategoriseExpense,
  setMerchantCategory,
} from './merchant-category-groups-repository'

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

  async function addTransaction(merchantId: number, categoryId: number | null = null): Promise<number> {
    const [row] = await db
      .insert(transactions)
      .values({ amount: 120, type: TRANSACTION_TYPE.Debit, merchantId, categoryId, source: 'statement' })
      .returning({ id: transactions.id })
    return row.id
  }

  async function categoryIds(): Promise<(number | null)[]> {
    const rows = await db.select().from(transactions).orderBy(asc(transactions.id))
    return rows.map((t) => t.categoryId)
  }

  it('links a merchant to a category once, and says when the link is new', async () => {
    const dairy = await addMerchant('Sunrise Dairy')
    const groceries = await addCategory('Groceries')

    const linkId = await ensureMerchantCategoryGroup(db, dairy, groceries)

    expect(await ensureMerchantCategoryGroup(db, dairy, groceries)).toBeNull()
    expect(await db.select().from(merchantCategoryGroups)).toEqual([
      expect.objectContaining({ id: linkId, merchantId: dairy, categoryId: groceries }),
    ])
  })

  it('reads the first category of every merchant, or of the ones asked for', async () => {
    const dairy = await addMerchant('Sunrise Dairy')
    const cafe = await addMerchant('River Cafe')
    const groceries = await addCategory('Groceries')
    await ensureMerchantCategoryGroup(db, dairy, groceries)
    await ensureMerchantCategoryGroup(db, dairy, await addCategory('Treats'))

    expect(await getMerchantCategoryIds(db)).toEqual(new Map([[dairy, groceries]]))
    expect(await getMerchantCategoryIds(db, [cafe])).toEqual(new Map())
  })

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

    it('with moveAll, moves every transaction of the merchant and no other', async () => {
      const dairy = await addMerchant('Sunrise Dairy')
      const cafe = await addMerchant('River Cafe')
      const groceries = await addCategory('Groceries')
      const treats = await addCategory('Treats')
      await addTransaction(dairy)
      await addTransaction(dairy, treats)
      await addTransaction(dairy, groceries)
      await addTransaction(cafe, treats)

      expect(await setMerchantCategory(db, dairy, groceries, { moveAll: true })).toBe(2)

      expect(await categoryIds()).toEqual([groceries, groceries, groceries, treats])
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
  describe('recategoriseExpense', () => {
    async function setUp() {
      const dairy = await addMerchant('Sunrise Dairy')
      const cafe = await addMerchant('River Cafe')
      const other = await addCategory('Other')
      const groceries = await addCategory('Groceries')
      await db.insert(merchantCategoryGroups).values({ merchantId: dairy, categoryId: other })
      const id = await addTransaction(dairy, other)
      await addTransaction(dairy, other)
      await addTransaction(dairy)
      await addTransaction(cafe, other)
      return { dairy, other, groceries, id }
    }

    it('with allFromMerchant off, moves this expense only and leaves the merchant’s category', async () => {
      const { dairy, other, groceries, id } = await setUp()

      await recategoriseExpense(db, { id, categoryId: groceries, merchantId: dairy, allFromMerchant: false })

      expect(await categoryIds()).toEqual([groceries, other, null, other])
      expect(await getMerchantCategoryIds(db, [dairy])).toEqual(new Map([[dairy, other]]))
    })

    it('with allFromMerchant on, moves every expense of the merchant and files new ones under the category', async () => {
      const { dairy, other, groceries, id } = await setUp()

      await recategoriseExpense(db, { id, categoryId: groceries, merchantId: dairy, allFromMerchant: true })

      expect(await categoryIds()).toEqual([groceries, groceries, groceries, other])
      // The next SMS from the merchant is found with the new category.
      const found = await findMerchants(db, ['sunrise dairy'])
      expect(found.get('sunrise dairy')).toEqual(expect.objectContaining({ merchantId: dairy, categoryId: groceries }))
    })

    it('with allFromMerchant on and no merchant, moves this expense only', async () => {
      const { other, groceries, id } = await setUp()

      await recategoriseExpense(db, { id, categoryId: groceries, merchantId: null, allFromMerchant: true })

      expect(await categoryIds()).toEqual([groceries, other, null, other])
    })
  })
})

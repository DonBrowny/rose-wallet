import { categories, merchants, transactions } from '@/db/schema'
import { addMerchantAlias } from '@/services/database/merchant-aliases-repository'
import { getMerchantCategoryIds } from '@/services/database/merchant-category-groups-repository'
import {
  deleteTransaction,
  fetchExpenseById,
  fetchExpensesByMonth,
  fetchRecentExpenses,
  getExpenseStats,
  updateTransaction,
} from '@/services/database/transactions-repository'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { ingestTransactions, planIngest, type IngestRow } from './ingest-transactions'
import { saveTypedExpense, type TypedExpense } from './save-typed-expense'

const NOW = new Date(2026, 11, 21, 14, 9)

describe('saveTypedExpense', () => {
  let dbFile: string
  let local: LocalSqliteDb
  let db: LocalSqliteDb['db']
  let food: number
  let groceries: number

  beforeEach(async () => {
    dbFile = tempDbPath()
    local = await openLocalSqliteDb(dbFile)
    db = local.db
    const rows = await db
      .insert(categories)
      .values([{ name: 'Food & dining' }, { name: 'Groceries' }])
      .returning({ id: categories.id })
    food = rows[0].id
    groceries = rows[1].id
  })

  afterEach(() => {
    local.client.close()
    removeDbFile(dbFile)
  })

  async function save(overrides: Partial<TypedExpense> = {}) {
    return (await saveNamed(overrides)).id
  }

  function saveNamed(overrides: Partial<TypedExpense> = {}) {
    return saveTypedExpense(db, {
      amount: 120.5,
      categoryId: food,
      isCategoryPicked: true,
      name: 'Chai with Anjali',
      occurredAt: NOW,
      ...overrides,
    })
  }

  function statementRow(overrides: Partial<IngestRow> = {}): IngestRow {
    return {
      amount: 486,
      type: 'debit',
      occurredAt: new Date(2026, 11, 21),
      narration: 'UPI/DR/412345678901/SWIGGY/HDFC/swiggy@okexmp',
      merchantName: 'SWIGGY',
      ...overrides,
    }
  }

  it('saves money out from the user, with no SMS, statement or account behind it', async () => {
    const id = await save()

    const [row] = await db.select().from(transactions)
    expect(row).toMatchObject({
      id,
      amount: 120.5,
      currency: 'INR',
      type: 'debit',
      source: 'manual',
      categoryId: food,
      occurredAt: NOW,
      smsId: null,
      sourceId: null,
      bank: null,
      account: null,
      refNumber: null,
      description: null,
    })
  })

  it('shows in the recent list, the month and the total', async () => {
    const id = await save()

    const expected = { id, merchantName: 'Chai with Anjali', categoryName: 'Food & dining', source: 'manual' }
    expect(await fetchRecentExpenses(db)).toEqual([expect.objectContaining(expected)])
    expect(await fetchExpensesByMonth(db, 2026, 11)).toEqual([expect.objectContaining(expected)])
    expect(await getExpenseStats(db)).toEqual({ total: 120.5, count: 1 })
  })

  it('can be edited and deleted', async () => {
    const id = await save()

    await updateTransaction(db, { id, amount: 150, merchantId: 1, categoryId: groceries })
    expect(await fetchExpenseById(db, id)).toMatchObject({ amount: 150, categoryName: 'Groceries', source: 'manual' })

    await deleteTransaction(db, id)
    expect(await fetchExpenseById(db, id)).toBeNull()
    expect(await getExpenseStats(db)).toEqual({ total: 0, count: 0 })
  })

  it('makes a merchant from the name, as typed, and files its next expenses under the category', async () => {
    await save({ name: '  Chai with Anjali ' })

    const [merchant] = await db.select().from(merchants)
    expect(merchant.name).toBe('Chai with Anjali')
    expect(await getMerchantCategoryIds(db, [merchant.id])).toEqual(new Map([[merchant.id, food]]))
  })

  it('does not give the merchant a category the user did not pick', async () => {
    const id = await save({ isCategoryPicked: false })

    expect(await fetchExpenseById(db, id)).toMatchObject({ categoryName: 'Food & dining' })
    expect(await getMerchantCategoryIds(db, [1])).toEqual(new Map())
  })

  it('finds a name that starts with an accented capital again', async () => {
    await save({ name: 'Élan' })
    await save({ name: 'Élan' })

    expect(await db.select().from(merchants)).toHaveLength(1)
  })

  it('uses the merchant already there, whatever its capitals, and leaves its category', async () => {
    await save({ name: 'Swiggy' })
    const id = await save({ name: 'swiggy', categoryId: groceries })

    expect(await db.select().from(merchants)).toHaveLength(1)
    expect(await fetchExpenseById(db, id)).toMatchObject({ merchantName: 'Swiggy', categoryName: 'Groceries' })
    expect(await getMerchantCategoryIds(db, [1])).toEqual(new Map([[1, food]]))
  })

  it('has no merchant without a name', async () => {
    const id = await save({ name: '   ' })

    expect(await db.select().from(merchants)).toEqual([])
    expect(await fetchExpenseById(db, id)).toMatchObject({ merchantId: null, merchantName: 'Unknown' })
  })

  it('stays uncategorized without a category', async () => {
    const id = await save({ categoryId: null })

    expect(await fetchExpenseById(db, id)).toMatchObject({ categoryId: null, categoryName: 'Uncategorized' })
  })

  describe('with another name of a merchant', () => {
    it('is that merchant’s, and says so', async () => {
      const [{ id: swiggy }] = await db.insert(merchants).values({ name: 'Swiggy' }).returning()
      await addMerchantAlias(db, 'swiggy instamart', swiggy)

      expect(await saveNamed({ name: 'Swiggy Instamart' })).toMatchObject({ savedAs: 'Swiggy' })
      expect(await saveNamed({ name: 'swiggy' })).toMatchObject({ savedAs: null })
      expect(await db.select().from(merchants)).toHaveLength(1)
    })

    it('is not guessed from a name with a long number in it', async () => {
      const [{ id: savings }] = await db.insert(merchants).values({ name: 'Savings account 12345678' }).returning()
      await addMerchantAlias(db, 'savings account', savings)

      await saveNamed({ name: 'Savings account 87654321' })
      expect((await db.select().from(merchants)).map(({ name }) => name)).toEqual([
        'Savings account 12345678',
        'Savings account 87654321',
      ])
    })
  })

  describe('when a statement brings the same expense', () => {
    it('is matched, not added again', async () => {
      const id = await save({ amount: 486, name: 'swiggy' })

      const { rows } = await ingestTransactions(
        db,
        { source: 'statement', sourceId: 1, rows: [statementRow()] },
        { encryptNarration: (text) => text }
      )

      expect(rows[0]).toMatchObject({ kind: 'duplicate', existingId: id, needsReview: false })
      expect(await getExpenseStats(db)).toEqual({ total: 486, count: 1 })
    })

    it('is put to the user when it has no name', async () => {
      const id = await save({ amount: 486, name: '' })

      const { rows } = await planIngest(db, { source: 'statement', rows: [statementRow()] })

      expect(rows[0]).toMatchObject({ kind: 'duplicate', existingId: id, needsReview: true })
    })

    it('does not come back once it was deleted', async () => {
      const id = await save({ amount: 486, name: 'Swiggy' })
      await deleteTransaction(db, id)

      const { rows } = await planIngest(db, { source: 'statement', rows: [statementRow()] })

      expect(rows[0]).toMatchObject({ kind: 'duplicate', existingId: id })
    })
  })
})

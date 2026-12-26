import { categories, merchantCategoryGroups, merchants, transactions } from '@/db/schema'
import {
  addMerchantAlias,
  mergeMerchants,
  renameMerchant as renameStored,
} from '@/services/database/merchant-aliases-repository'
import { setMerchantCategorySetting } from '@/services/database/merchants-repository'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import type { ParsedStatementRow } from '@/utils/statement/types'
import { asc, eq } from 'drizzle-orm'
import { categorizeMerchant, mergeMerchantInto, merchantReviewItems, renameMerchant } from './import-merchant-review'
import { importStatement, type StatementImportInput } from './import-statement'

// Synthetic statements only: names and amounts are made up.
const OPTIONS = { encryptNarration: (plain: string) => plain }

function statement(rows: Omit<ParsedStatementRow, 'rowIndex' | 'type' | 'ref'>[]): StatementImportInput {
  return {
    template: { id: 'example-bank', name: 'Example Bank', bank: 'Example Bank' },
    fileName: 'statement.xls',
    rows: rows.map((r, index) => ({ ...r, type: 'debit', ref: '', rowIndex: index })),
    meta: { accountNumber: '4321' },
  }
}

function upi(date: string, amount: number, payee: string) {
  return { date, amount, narration: `UPI/DR/4123456789${amount}/${payee}/EXMP/payee@okexmp/Payment` }
}

describe('import merchant review', () => {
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

  async function categoryOf(merchantId: number): Promise<(string | null)[]> {
    const rows = await db
      .select({ category: categories.name })
      .from(transactions)
      .leftJoin(categories, eq(transactions.categoryId, categories.id))
      .where(eq(transactions.merchantId, merchantId))
      .orderBy(asc(transactions.id))
    return rows.map((row) => row.category)
  }

  it('lists the uncategorized merchants with their merge suggestions', async () => {
    const [existing] = await db.insert(merchants).values({ name: 'Sunrise Dairy Farms' }).returning()
    const report = await importStatement(
      db,
      statement([
        upi('2026-03-01', 120, 'SUNRISE DAIRY'),
        upi('2026-03-02', 80, 'SUNRISE DAIRY'),
        upi('2026-03-03', 900, 'CITY BOOKS'),
      ]),
      OPTIONS
    )

    const items = merchantReviewItems(report)

    expect(items).toEqual([
      expect.objectContaining({ name: 'City Books', transactionCount: 1, total: 900, suggestions: [] }),
      expect.objectContaining({
        name: 'Sunrise Dairy',
        transactionCount: 2,
        total: 200,
        categoryName: null,
        mergedInto: null,
        suggestions: [{ merchantId: existing.id, name: 'Sunrise Dairy Farms' }],
      }),
    ])
  })

  it('categorizes every row of the merchant, and the next import of it', async () => {
    const report = await importStatement(db, statement([upi('2026-03-01', 120, 'SUNRISE DAIRY')]), OPTIONS)
    const [item] = merchantReviewItems(report)

    const update = await categorizeMerchant(db, item, ' Groceries ')

    expect(update).toEqual({
      merchantId: item.merchantId,
      name: 'Sunrise Dairy',
      categoryName: 'Groceries',
      mergedInto: null,
    })
    await importStatement(db, statement([upi('2026-03-09', 140, 'SUNRISE DAIRY')]), OPTIONS)
    expect(await categoryOf(item.merchantId)).toEqual(['Groceries', 'Groceries'])
  })

  it('files the merchant under an existing category typed in other capitals, by its stored name', async () => {
    const report = await importStatement(db, statement([upi('2026-03-01', 120, 'SUNRISE DAIRY')]), OPTIONS)
    const [item] = merchantReviewItems(report)
    await categorizeMerchant(db, item, 'Groceries')

    const update = await categorizeMerchant(db, item, 'groceries')

    expect(update.categoryName).toBe('Groceries')
    expect(await categoryOf(item.merchantId)).toEqual(['Groceries'])
  })

  it('merges into an existing merchant and gives the moved rows its category', async () => {
    const [existing] = await db.insert(merchants).values({ name: 'Sunrise Dairy Farms' }).returning()
    const [groceries] = await db.insert(categories).values({ name: 'Groceries' }).returning()
    await db.insert(merchantCategoryGroups).values({ merchantId: existing.id, categoryId: groceries.id })
    const report = await importStatement(db, statement([upi('2026-03-01', 120, 'SUNRISE DAIRY')]), OPTIONS)
    const [item] = merchantReviewItems(report)

    const update = await mergeMerchantInto(db, item.merchantId, item.suggestions[0])

    expect(update).toEqual({
      merchantId: existing.id,
      name: 'Sunrise Dairy Farms',
      categoryName: 'Groceries',
      mergedInto: 'Sunrise Dairy Farms',
    })
    expect(await categoryOf(existing.id)).toEqual(['Groceries'])
    expect(await db.select().from(merchants).where(eq(merchants.id, item.merchantId))).toEqual([])

    // The alias moved too: the next import goes straight to the existing merchant
    await importStatement(db, statement([upi('2026-03-09', 140, 'SUNRISE DAIRY')]), OPTIONS)
    expect(await categoryOf(existing.id)).toEqual(['Groceries', 'Groceries'])
  })

  it('sends the rows with either name of two combined merchants, and with an old name, to the one that is left', async () => {
    const [swiggy, instamart] = await db
      .insert(merchants)
      .values([{ name: 'Swiggy' }, { name: 'SWIGGY INSTAMART' }])
      .returning()
    await mergeMerchants(db, swiggy.id, instamart.id)
    await renameStored(db, swiggy.id, 'Food orders')

    await importStatement(
      db,
      statement([upi('2026-03-01', 120, 'SWIGGY'), upi('2026-03-02', 80, 'SWIGGY INSTAMART')]),
      OPTIONS
    )

    expect((await db.select().from(transactions)).map(({ merchantId }) => merchantId)).toEqual([swiggy.id, swiggy.id])
    expect(await db.select().from(merchants)).toHaveLength(1)
  })

  it('files a row under the category chosen on an older merchant with the same name, as a scan does', async () => {
    const [groceries, dining] = await db
      .insert(categories)
      .values([{ name: 'Groceries' }, { name: 'Dining' }])
      .returning()
    const [first, second] = await db
      .insert(merchants)
      .values([{ name: 'Swiggy' }, { name: 'SWIGGY' }])
      .returning()
    await db.insert(merchantCategoryGroups).values({ merchantId: first.id, categoryId: dining.id })
    await setMerchantCategorySetting(db, second.id, { categoryId: groceries.id })

    await importStatement(db, statement([upi('2026-03-01', 120, 'SWIGGY')]), OPTIONS)

    expect(await categoryOf(first.id)).toEqual(['Groceries'])
  })

  it('merges into a merchant that goes by the new name too', async () => {
    const [existing] = await db.insert(merchants).values({ name: 'Swiggy' }).returning()
    await addMerchantAlias(db, 'swiggy instamart', existing.id)
    const report = await importStatement(db, statement([upi('2026-03-01', 120, 'BUNDL')]), OPTIONS)

    const update = await renameMerchant(db, merchantReviewItems(report)[0], 'Swiggy Instamart')

    expect(update).toMatchObject({ merchantId: existing.id, name: 'Swiggy', mergedInto: 'Swiggy' })
  })

  it('files the rows of a merchant under the category the user chose, and asks about one set to Always ask', async () => {
    const [groceries, dining] = await db
      .insert(categories)
      .values([{ name: 'Groceries' }, { name: 'Dining' }])
      .returning()
    const [dairy, wallet] = await db
      .insert(merchants)
      .values([{ name: 'Sunrise Dairy' }, { name: 'City Wallet' }])
      .returning()
    await db.insert(merchantCategoryGroups).values([
      { merchantId: dairy.id, categoryId: dining.id },
      { merchantId: wallet.id, categoryId: dining.id },
    ])
    await setMerchantCategorySetting(db, dairy.id, { categoryId: groceries.id })
    await setMerchantCategorySetting(db, wallet.id, 'always-ask')

    const report = await importStatement(
      db,
      statement([
        upi('2026-03-01', 120, 'SUNRISE DAIRY'),
        upi('2026-03-02', 80, 'CITY WALLET'),
        upi('2026-03-03', 90, 'CITY WALLET PAY'),
      ]),
      OPTIONS
    )

    expect(await categoryOf(dairy.id)).toEqual(['Groceries'])
    expect(await categoryOf(wallet.id)).toEqual([null])
    const items = merchantReviewItems(report)
    expect(items.map(({ name }) => name)).toEqual(['City Wallet Pay', 'City Wallet'])
    // Saying that another one is the wallet gives it no category either.
    expect(await mergeMerchantInto(db, items[0].merchantId, items[0].suggestions[0])).toMatchObject({
      merchantId: wallet.id,
      categoryName: null,
    })
    expect(await categoryOf(wallet.id)).toEqual([null, null])
  })

  it('merges without a category when the existing merchant has none', async () => {
    const [existing] = await db.insert(merchants).values({ name: 'Sunrise Dairy Farms' }).returning()
    const report = await importStatement(db, statement([upi('2026-03-01', 120, 'SUNRISE DAIRY')]), OPTIONS)
    const [item] = merchantReviewItems(report)

    const update = await mergeMerchantInto(db, item.merchantId, item.suggestions[0])

    expect(update.categoryName).toBeNull()
    expect(await categoryOf(existing.id)).toEqual([null])
  })

  it('renames a merchant', async () => {
    const report = await importStatement(db, statement([upi('2026-03-01', 120, 'SUNRISE DAIRY')]), OPTIONS)
    const [item] = merchantReviewItems(report)

    const update = await renameMerchant(db, item, '  Sunrise Milk  ')

    expect(update).toEqual({ merchantId: item.merchantId, name: 'Sunrise Milk', categoryName: null, mergedInto: null })
    const [row] = await db.select().from(merchants).where(eq(merchants.id, item.merchantId))
    expect(row.name).toBe('Sunrise Milk')
  })

  it('merges into the merchant that already has the new name, whatever its case', async () => {
    const [existing] = await db.insert(merchants).values({ name: 'Rajan Dairy' }).returning()
    const report = await importStatement(db, statement([upi('2026-03-01', 120, 'RAJAN DA')]), OPTIONS)
    const item = merchantReviewItems(report).find((entry) => entry.name === 'Rajan Da')
    if (!item) throw new Error('expected the imported merchant')

    const update = await renameMerchant(db, item, 'rajan dairy')

    expect(update).toMatchObject({ merchantId: existing.id, name: 'Rajan Dairy', mergedInto: 'Rajan Dairy' })
    expect(await db.select().from(merchants)).toHaveLength(1)
  })

  it('refuses an empty name or category', async () => {
    await expect(renameMerchant(db, { merchantId: 1, categoryName: null }, '  ')).rejects.toThrow('empty')
    await expect(categorizeMerchant(db, { merchantId: 1, name: 'X' }, '')).rejects.toThrow('empty')
  })
})

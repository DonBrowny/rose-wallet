import { categories, merchantCategoryGroups, merchants } from '@/db/schema'
import { addMerchantAlias, mergeMerchants, rejectMerchantAlias } from '@/services/database/merchant-aliases-repository'
import { setMerchantCategorySetting } from '@/services/database/merchants-repository'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { loadKnownMerchants } from './known-merchants'

// Synthetic merchant names only.
describe('known merchants', () => {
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

  async function addMerchant(name: string, categoryId?: number): Promise<number> {
    const [{ id }] = await db.insert(merchants).values({ name }).returning({ id: merchants.id })
    if (categoryId !== undefined) await db.insert(merchantCategoryGroups).values({ merchantId: id, categoryId })
    return id
  }

  async function addCategory(name: string): Promise<number> {
    const [{ id }] = await db.insert(categories).values({ name }).returning({ id: categories.id })
    return id
  }

  const suggested = async (key: string) => (await loadKnownMerchants(db)).suggest(key).map(({ name }) => name)

  it('finds a merchant by another name of it, and by its own', async () => {
    const food = await addCategory('Food')
    const swiggy = await addMerchant('Swiggy', food)
    await addMerchantAlias(db, 'bundl technologies', swiggy)
    const known = await loadKnownMerchants(db)

    const found = { merchantId: swiggy, name: 'Swiggy', categoryId: food, setting: 'automatic', namesakeIds: [swiggy] }
    expect(known.find('bundl technologies')).toEqual({ ...found, byName: false })
    expect(known.find('swiggy')).toEqual({ ...found, byName: true })
    expect(known.find('zomato')).toBeNull()
  })

  it('gives the category of a second merchant with the same name when the first has none', async () => {
    const food = await addCategory('Food')
    const fromStatement = await addMerchant('Swiggy')
    await addMerchantAlias(db, 'swiggy', fromStatement)
    await addMerchant('SWIGGY', food)

    expect((await loadKnownMerchants(db)).find('swiggy')).toMatchObject({ merchantId: fromStatement, categoryId: food })
  })

  it('has what the user chose for the merchant, and asks when two with one name differ', async () => {
    const [food, groceries] = [await addCategory('Food'), await addCategory('Groceries')]
    const first = await addMerchant('Swiggy', food)
    const second = await addMerchant('SWIGGY')
    const setting = async () => (await loadKnownMerchants(db)).find('swiggy')?.setting
    expect(await setting()).toBe('automatic')

    await setMerchantCategorySetting(db, second, { categoryId: groceries })
    expect(await setting()).toEqual({ categoryId: groceries })
    await setMerchantCategorySetting(db, first, { categoryId: groceries })
    expect(await setting()).toEqual({ categoryId: groceries })
    await setMerchantCategorySetting(db, first, { categoryId: food })
    expect(await setting()).toBe('always-ask')
    await setMerchantCategorySetting(db, second, 'automatic')
    expect(await setting()).toEqual({ categoryId: food })
    await setMerchantCategorySetting(db, second, 'always-ask')
    expect(await setting()).toBe('always-ask')
  })

  it('gives the category chosen on a second merchant with the same name before the link of the first', async () => {
    const [food, groceries] = [await addCategory('Food'), await addCategory('Groceries')]
    await addMerchant('Swiggy', food)
    await setMerchantCategorySetting(db, await addMerchant('SWIGGY'), { categoryId: groceries })

    expect((await loadKnownMerchants(db)).find('swiggy')).toMatchObject({ categoryId: groceries })
  })

  it('gives the category the user chose before the one it is linked to', async () => {
    const [food, groceries] = [await addCategory('Food'), await addCategory('Groceries')]
    const swiggy = await addMerchant('Swiggy', food)
    await setMerchantCategorySetting(db, swiggy, { categoryId: groceries })

    expect((await loadKnownMerchants(db)).find('swiggy')).toMatchObject({ categoryId: groceries })
  })

  it('suggests a merchant whose name is nearly the same, by any of its names, but never the one it is', async () => {
    const dairy = await addMerchant('Sunrise Dairy')
    await addMerchantAlias(db, 'asha milk centre', dairy)
    await addMerchant('Blue Tokai')

    expect(await suggested('sunrise da')).toEqual(['Sunrise Dairy'])
    expect(await suggested('asha milk')).toEqual(['Sunrise Dairy'])
    expect(await suggested('sunrise dairy')).toEqual([])
    expect(await suggested('green leaf')).toEqual([])
  })

  it('leaves out a merchant the user said it is not, for that name only', async () => {
    const dairy = await addMerchant('Sunrise Dairy')
    await rejectMerchantAlias(db, 'sunrise da', dairy)
    await rejectMerchantAlias(db, 'sunrise da', dairy)

    expect(await suggested('sunrise da')).toEqual([])
    expect(await suggested('sunrise dai')).toEqual(['Sunrise Dairy'])
  })

  it('still leaves it out after that merchant is combined with another', async () => {
    const dairy = await addMerchant('Sunrise Dairy')
    const mart = await addMerchant('Sunrise Mart')
    await addMerchantAlias(db, 'sunrise dairy', dairy)
    await rejectMerchantAlias(db, 'sunrise da', dairy)
    await rejectMerchantAlias(db, 'sunrise da', mart)
    await mergeMerchants(db, mart, dairy)

    expect(await suggested('sunrise da')).toEqual([])
    expect(await suggested('sunrise dai')).toEqual(['Sunrise Mart'])
  })

  it('never finds or suggests "Unknown", nor a number that is nearly another', async () => {
    const unknown = await addMerchant('Unknown')
    await addMerchantAlias(db, 'unknown', unknown)
    await addMerchant('9876543210')
    const known = await loadKnownMerchants(db)

    expect(known.find('unknown')).toBeNull()
    expect(await suggested('unknown pay')).toEqual([])
    expect(await suggested('9876543211')).toEqual([])
    expect(known.find('9876543210')).not.toBeNull()
  })
})

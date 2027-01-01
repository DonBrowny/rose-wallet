import { categories, merchants, transactions, type NewTransaction } from '@/db/schema'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { addMerchantAlias } from './merchant-aliases-repository'
import { fetchMerchantOverviews } from './merchant-overviews-repository'
import { setMerchantCategorySetting } from './merchants-repository'

let dbFile: string
let local: LocalSqliteDb
let db: LocalSqliteDb['db']

beforeEach(async () => {
  dbFile = tempDbPath()
  local = await openLocalSqliteDb(dbFile)
  db = local.db
  await db.insert(categories).values([{ name: 'Food' }, { name: 'Groceries' }])
})

afterEach(() => {
  local.client.close()
  removeDbFile(dbFile)
})

async function addMerchant(name: string, expenses: Partial<NewTransaction>[] = []): Promise<number> {
  const [{ id }] = await db.insert(merchants).values({ name }).returning()
  for (const expense of expenses) {
    await db.insert(transactions).values({ amount: 100, type: 'debit', merchantId: id, categoryId: 1, ...expense })
  }
  return id
}

describe('fetchMerchantOverviews', () => {
  it('gives each merchant with its names, setting, expenses and their categories', async () => {
    const id = await addMerchant('Swiggy', [{ amount: 120.25 }, { amount: 80.1, categoryId: 2 }, { categoryId: null }])
    for (const key of ['swiggy', 'swiggy instamart', 'bundl']) await addMerchantAlias(db, key, id)
    await setMerchantCategorySetting(db, id, { categoryId: 2 })

    expect(await fetchMerchantOverviews(db)).toEqual([
      {
        id,
        name: 'Swiggy',
        otherNames: ['bundl', 'swiggy instamart'],
        setting: { categoryId: 2 },
        count: 3,
        total: 300.35,
        categoryIds: [null, 1, 2],
        latest: [
          { id: 3, amount: 100, categoryId: null, occurredAt: null },
          { id: 2, amount: 80.1, categoryId: 2, occurredAt: null },
          { id: 1, amount: 120.25, categoryId: 1, occurredAt: null },
        ],
      },
    ])
  })

  it('gives the five newest expenses of each merchant up to today, by their date and then by id, without deleted ones', async () => {
    const day = (n: number) => new Date(2026, 11, n, 12)
    const swiggy = await addMerchant('Swiggy', [
      { occurredAt: day(1) },
      { occurredAt: day(9), categoryId: 2 },
      { occurredAt: day(5) },
      { occurredAt: day(5) },
      { occurredAt: day(20), deletedAt: new Date() },
      { occurredAt: day(3) },
      { occurredAt: day(7) },
      { occurredAt: null },
      { occurredAt: new Date(2027, 0, 10, 12) },
    ])
    await addMerchant('Zepto', [{ occurredAt: day(2) }])

    const overviews = await fetchMerchantOverviews(db, day(31))
    const latest = (id: number) => overviews.find((overview) => overview.id === id)?.latest
    expect(latest(swiggy)).toEqual([
      { id: 2, amount: 100, categoryId: 2, occurredAt: day(9) },
      { id: 7, amount: 100, categoryId: 1, occurredAt: day(7) },
      { id: 4, amount: 100, categoryId: 1, occurredAt: day(5) },
      { id: 3, amount: 100, categoryId: 1, occurredAt: day(5) },
      { id: 6, amount: 100, categoryId: 1, occurredAt: day(3) },
    ])
    expect(latest(swiggy + 1)).toEqual([{ id: 10, amount: 100, categoryId: 1, occurredAt: day(2) }])
  })

  it('counts no deleted expense, transfer or money in, and still lists the merchant', async () => {
    await addMerchant('Acme Payroll', [{ deletedAt: new Date() }, { isTransfer: true }, { type: 'credit' }])
    expect(await fetchMerchantOverviews(db)).toMatchObject([
      { name: 'Acme Payroll', count: 0, total: 0, categoryIds: [], latest: [] },
    ])
  })

  it('has the most used first, then by name, and leaves out the shared Unknown and names with nothing in them', async () => {
    await addMerchant('Zepto', [{}])
    await addMerchant('blinkit', [{}])
    await addMerchant('Uber', [{}, {}])
    await addMerchant('Unknown', [{}, {}, {}])
    await addMerchant('--', [{}])
    expect((await fetchMerchantOverviews(db)).map(({ name }) => name)).toEqual(['Uber', 'blinkit', 'Zepto'])
  })
})

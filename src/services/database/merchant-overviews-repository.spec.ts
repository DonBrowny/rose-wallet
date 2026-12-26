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
      },
    ])
  })

  it('counts no deleted expense, transfer or money in, and still lists the merchant', async () => {
    await addMerchant('Acme Payroll', [{ deletedAt: new Date() }, { isTransfer: true }, { type: 'credit' }])
    expect(await fetchMerchantOverviews(db)).toMatchObject([
      { name: 'Acme Payroll', count: 0, total: 0, categoryIds: [] },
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

import { categories } from '@/db/schema'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { asc } from 'drizzle-orm'
import { setFavoriteCategories } from './categories-repository'

let mockDb: LocalSqliteDb['db'] | undefined
jest.mock('./db', () => ({
  getDrizzleDb: () => mockDb,
}))

describe('categories repository', () => {
  let dbFile: string
  let local: LocalSqliteDb

  beforeEach(async () => {
    dbFile = tempDbPath()
    local = await openLocalSqliteDb(dbFile)
    mockDb = local.db
  })

  afterEach(() => {
    mockDb = undefined
    local.client.close()
    removeDbFile(dbFile)
  })

  async function stored() {
    return (await local.db.select().from(categories).orderBy(asc(categories.id))).map(
      ({ name, icon, colorSlot, isFavorite }) => ({ name, icon, colorSlot, isFavorite })
    )
  }

  it('gives the favourites it creates a look each, on different slots', async () => {
    await setFavoriteCategories(['Transportation', 'Food', 'Groceries', 'Vegetables', 'Pets'])

    expect(await stored()).toEqual([
      { name: 'Transportation', icon: 'car', colorSlot: 2, isFavorite: true },
      { name: 'Food', icon: 'utensils', colorSlot: 0, isFavorite: true },
      { name: 'Groceries', icon: 'shopping-cart', colorSlot: 1, isFavorite: true },
      { name: 'Vegetables', icon: 'carrot', colorSlot: 9, isFavorite: true },
      { name: 'Pets', icon: null, colorSlot: 3, isFavorite: true },
    ])
  })

  it('keeps the look of a category that already exists', async () => {
    await setFavoriteCategories(['Pets'])
    await setFavoriteCategories(['Dairy', 'Pets'])

    expect(await stored()).toEqual([
      { name: 'Pets', icon: null, colorSlot: 0, isFavorite: true },
      { name: 'Dairy', icon: null, colorSlot: 1, isFavorite: true },
    ])
  })
})

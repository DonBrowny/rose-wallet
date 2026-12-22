import { categories, transactions, type NewTransaction } from '@/db/schema'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { asc } from 'drizzle-orm'
import { getEntryCategories, setFavoriteCategories, setHomeStripCategories } from './categories-repository'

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

  describe('setHomeStripCategories', () => {
    it('puts exactly the chosen categories on the strip, and changes nothing else', async () => {
      await setFavoriteCategories(['Food', 'Groceries', 'Transportation', 'Bills'])
      await setFavoriteCategories(['Food', 'Groceries', 'Transportation', 'Bills', 'Pets', 'Gifts'])
      await setFavoriteCategories(['Food', 'Groceries', 'Transportation', 'Bills'])
      const before = await stored()

      const strip = await setHomeStripCategories([2, 4, 5, 6])

      expect(strip.map((category) => category.name)).toEqual(['Groceries', 'Bills', 'Pets', 'Gifts'])
      expect(await stored()).toEqual(
        before.map((category, index) => ({ ...category, isFavorite: [2, 4, 5, 6].includes(index + 1) }))
      )
    })

    it('ignores an id that no longer exists', async () => {
      await setFavoriteCategories(['Food', 'Groceries'])

      const strip = await setHomeStripCategories([2, 99])

      expect(strip.map((category) => category.name)).toEqual(['Groceries'])
    })
  })

  describe('getEntryCategories', () => {
    async function addCategories(names: string[], favorites: string[] = []) {
      await local.db.insert(categories).values(names.map((name) => ({ name, isFavorite: favorites.includes(name) })))
    }

    async function spend(name: string, times: number, values: Partial<NewTransaction> = {}) {
      const all = await local.db.select().from(categories)
      const expense: NewTransaction = {
        amount: 100,
        type: 'debit',
        categoryId: all.find((row) => row.name === name)?.id,
        occurredAt: new Date(2026, 7, 18),
        ...values,
      }
      await local.db.insert(transactions).values(Array.from({ length: times }, () => expense))
    }

    async function entryNames() {
      return (await getEntryCategories()).map((category) => category.name)
    }

    const NAMES = ['Gym', 'Food', 'Health', 'Bills', 'Gifts', 'Transport', 'Pets', 'Groceries']
    const HOME_STRIP = ['Food', 'Bills', 'Transport', 'Groceries']

    it('gives the Home strip in its order, then the two others used most', async () => {
      await addCategories(NAMES, HOME_STRIP)
      await spend('Groceries', 4)
      await spend('Pets', 3)
      await spend('Gifts', 2)
      await spend('Gym', 1)

      expect(await entryNames()).toEqual([...HOME_STRIP, 'Pets', 'Gifts'])
    })

    it('counts only spending that is still there', async () => {
      await addCategories(NAMES, HOME_STRIP)
      await spend('Pets', 5, { deletedAt: new Date() })
      await spend('Gifts', 5, { isTransfer: true })
      await spend('Health', 5, { type: 'credit' })
      await spend('Gym', 1)

      expect(await entryNames()).toEqual([...HOME_STRIP, 'Gym', 'Health'])
    })

    it('fills up with the oldest categories when none is used', async () => {
      await addCategories(NAMES, ['Food'])

      expect(await entryNames()).toEqual(['Food', 'Gym', 'Health', 'Bills', 'Gifts', 'Transport'])
    })

    it('gives what there is when there are fewer than six', async () => {
      await addCategories(['Food', 'Pets'], ['Pets'])

      expect(await entryNames()).toEqual(['Pets', 'Food'])
    })
  })
})

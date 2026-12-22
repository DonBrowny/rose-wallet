import { categories, merchantCategoryGroups, merchants, transactions, type NewTransaction } from '@/db/schema'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { asc, eq } from 'drizzle-orm'
import {
  CategoryNameTakenError,
  createStyledCategory,
  deleteCategory,
  getCategoryUsage,
  updateCategory,
} from './category-edits-repository'

let mockDb: LocalSqliteDb['db'] | undefined
jest.mock('./db', () => ({
  getDrizzleDb: () => mockDb,
}))

describe('category edits repository', () => {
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

  async function addCategory(name: string, values: Partial<typeof categories.$inferInsert> = {}): Promise<number> {
    const [row] = await local.db
      .insert(categories)
      .values({ name, colorSlot: 3, ...values })
      .returning()
    return row.id
  }

  async function spend(categoryId: number | null, amount: number, values: Partial<NewTransaction> = {}) {
    const [row] = await local.db
      .insert(transactions)
      .values({ amount, type: 'debit', categoryId, occurredAt: new Date(2026, 11, 20), ...values })
      .returning()
    return row.id
  }

  async function categoryOf(id: number) {
    const [row] = await local.db.select().from(transactions).where(eq(transactions.id, id))
    return row.categoryId
  }

  async function names() {
    return (await local.db.select().from(categories).orderBy(asc(categories.id))).map((row) => row.name)
  }

  describe('getCategoryUsage', () => {
    it('counts and adds up each category’s expenses, all time, leaving out what is not spending', async () => {
      const pets = await addCategory('Pets')
      const food = await addCategory('Food & dining')
      await addCategory('Gym')
      await spend(pets, 899)
      await spend(pets, 1150.5, { occurredAt: new Date(2025, 0, 3) })
      await spend(food, 486)
      await spend(food, 85000, { type: 'credit' })
      await spend(food, 12000, { isTransfer: true })
      await spend(food, 999, { deletedAt: new Date() })
      await spend(null, 150)

      expect(await getCategoryUsage()).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ categoryId: pets, count: 2, total: 2049.5 }),
          expect.objectContaining({ categoryId: food, count: 1, total: 486 }),
        ])
      )
      expect(await getCategoryUsage()).toHaveLength(2)
    })

    it('gives the time the latest counted expense was added or changed, as how recently each was used', async () => {
      const pets = await addCategory('Pets')
      const food = await addCategory('Food & dining')
      await spend(pets, 10, { updatedAt: new Date(2026, 11, 1, 9) })
      await spend(pets, 20, { updatedAt: new Date(2026, 11, 3, 9) })
      await spend(food, 30, { updatedAt: new Date(2026, 11, 2, 9) })
      await spend(food, 40, { updatedAt: new Date(2026, 11, 9, 9), deletedAt: new Date(2026, 11, 9, 9) })

      const usage = await getCategoryUsage()
      expect(usage.find(({ categoryId }) => categoryId === pets)?.lastUsed).toBe(new Date(2026, 11, 3, 9).getTime())
      expect(usage.find(({ categoryId }) => categoryId === food)?.lastUsed).toBe(new Date(2026, 11, 2, 9).getTime())
    })
  })

  describe('createStyledCategory', () => {
    it('makes the category with the chosen look, off the Home strip', async () => {
      const created = await createStyledCategory({ name: '  Dairy ', icon: 'droplet', colorSlot: 2 })

      expect(created).toMatchObject({ name: 'Dairy', icon: 'droplet', colorSlot: 2, isFavorite: false })
    })

    it('refuses a name another category has in other capitals, and an empty or long one', async () => {
      await addCategory('Pets')

      await expect(createStyledCategory({ name: 'PETS', icon: null, colorSlot: 0 })).rejects.toEqual(
        new CategoryNameTakenError('Pets')
      )
      await expect(createStyledCategory({ name: '  ', icon: null, colorSlot: 0 })).rejects.toThrow()
      await expect(createStyledCategory({ name: 'x'.repeat(21), icon: null, colorSlot: 0 })).rejects.toThrow()
      expect(await names()).toEqual(['Pets'])
    })
  })

  describe('updateCategory', () => {
    it('renames and restyles a category of the user’s own, and every expense stays in it', async () => {
      const pets = await addCategory('Pets', { isFavorite: true })
      const expense = await spend(pets, 899)

      const updated = await updateCategory(pets, { name: 'Animals', icon: 'paw-print', colorSlot: 6 })

      expect(updated).toMatchObject({ id: pets, name: 'Animals', icon: 'paw-print', colorSlot: 6, isFavorite: true })
      expect(await categoryOf(expense)).toBe(pets)
    })

    it('saves the same name in new capitals', async () => {
      const pets = await addCategory('Pets')

      expect((await updateCategory(pets, { name: 'PETS', icon: null, colorSlot: 3 })).name).toBe('PETS')
    })

    it('keeps a built-in category’s name, and changes its icon and colour', async () => {
      const food = await addCategory('Food & dining', { icon: 'utensils', colorSlot: 0 })

      const updated = await updateCategory(food, { name: 'Eating out', icon: 'pizza', colorSlot: 5 })

      expect(updated).toMatchObject({ name: 'Food & dining', icon: 'pizza', colorSlot: 5 })
    })

    it('restyles a category whose name is longer than the limit or shared, keeping the name', async () => {
      const long = await addCategory('Weekend trips with family')
      const pets = await addCategory('Pets')
      await addCategory('PETS')

      expect(
        await updateCategory(long, { name: 'Weekend trips with family', icon: 'plane', colorSlot: 5 })
      ).toMatchObject({ name: 'Weekend trips with family', icon: 'plane', colorSlot: 5 })
      expect((await updateCategory(pets, { name: 'Pets', icon: 'bone', colorSlot: 2 })).icon).toBe('bone')
    })

    it('refuses Other and Uncategorized as a new name', async () => {
      const pets = await addCategory('Pets')

      await expect(updateCategory(pets, { name: 'Other', icon: null, colorSlot: 3 })).rejects.toThrow('reserved')
      await expect(createStyledCategory({ name: 'uncategorized', icon: null, colorSlot: 3 })).rejects.toThrow(
        'reserved'
      )
      expect(await names()).toEqual(['Pets'])
    })

    it('refuses another category’s name, and any change to Other', async () => {
      const pets = await addCategory('Pets')
      await addCategory('Gym')
      const other = await addCategory('Other')

      await expect(updateCategory(pets, { name: 'gym', icon: null, colorSlot: 3 })).rejects.toBeInstanceOf(
        CategoryNameTakenError
      )
      await expect(updateCategory(other, { name: 'Misc', icon: null, colorSlot: 3 })).rejects.toThrow()
      expect(await names()).toEqual(['Pets', 'Gym', 'Other'])
    })
  })

  describe('deleteCategory', () => {
    it('moves every expense to Other and changes no total', async () => {
      const pets = await addCategory('Pets', { isFavorite: true })
      const other = await addCategory('Other')
      const food = await addCategory('Food & dining')
      const moved = [await spend(pets, 899), await spend(pets, 1150), await spend(pets, 50, { deletedAt: new Date() })]
      const kept = await spend(food, 486)
      const totalBefore = (await getCategoryUsage()).reduce((sum, usage) => sum + usage.total, 0)

      expect(await deleteCategory(pets)).toBe(2)

      expect(await names()).toEqual(['Other', 'Food & dining'])
      expect(await Promise.all(moved.map(categoryOf))).toEqual([other, other, other])
      expect(await categoryOf(kept)).toBe(food)
      const usage = await getCategoryUsage()
      expect(usage.reduce((sum, row) => sum + row.total, 0)).toBe(totalBefore)
      expect(usage).toContainEqual(expect.objectContaining({ categoryId: other, count: 2, total: 2049 }))
    })

    it('makes Other when there is none', async () => {
      const pets = await addCategory('Pets')
      const expense = await spend(pets, 899)

      await deleteCategory(pets)

      const [other] = await local.db.select().from(categories)
      expect(other.name).toBe('Other')
      expect(await categoryOf(expense)).toBe(other.id)
    })

    it('takes the category off the Home strip', async () => {
      const pets = await addCategory('Pets', { isFavorite: true })
      await addCategory('Food & dining', { isFavorite: true })

      await deleteCategory(pets)

      const strip = await local.db.select().from(categories).where(eq(categories.isFavorite, true))
      expect(strip.map((row) => row.name)).toEqual(['Food & dining'])
    })

    it('moves its merchants to Other, once each', async () => {
      const pets = await addCategory('Pets')
      const other = await addCategory('Other')
      const [planet, shop] = await local.db
        .insert(merchants)
        .values([{ name: 'Pet Planet' }, { name: 'Pet Shop' }])
        .returning()
      await local.db.insert(merchantCategoryGroups).values([
        { merchantId: planet.id, categoryId: pets },
        { merchantId: shop.id, categoryId: pets },
        { merchantId: shop.id, categoryId: other },
      ])

      await deleteCategory(pets)

      const links = await local.db.select().from(merchantCategoryGroups)
      expect(links.map(({ merchantId, categoryId }) => ({ merchantId, categoryId }))).toEqual(
        expect.arrayContaining([
          { merchantId: planet.id, categoryId: other },
          { merchantId: shop.id, categoryId: other },
        ])
      )
      expect(links).toHaveLength(2)
    })

    it('frees the categories under it', async () => {
      const pets = await addCategory('Pets')
      const dogs = await addCategory('Dogs', { parentId: pets })

      await deleteCategory(pets)

      const [row] = await local.db.select().from(categories).where(eq(categories.id, dogs))
      expect(row.parentId).toBeNull()
    })

    it('refuses a built-in category and Other', async () => {
      const food = await addCategory('Groceries')
      const other = await addCategory('Other')

      await expect(deleteCategory(food)).rejects.toThrow()
      await expect(deleteCategory(other)).rejects.toThrow()
      expect(await names()).toEqual(['Groceries', 'Other'])
    })
  })
})

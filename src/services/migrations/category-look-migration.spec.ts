import { categories, transactions, UNASSIGNED_COLOR_SLOT } from '@/db/schema'
import { getOrCreateCategoryIdByName } from '@/services/database/category-names-repository'
import {
  applyMigrations,
  openLocalSqliteDb,
  removeDbFile,
  tempDbPath,
  type LocalSqliteDb,
} from '@/test-utils/local-sqlite-db'
import { categoryLook } from '@/utils/category/category-look'
import { COLOR_SLOT_COUNT } from '@/utils/category/next-color-slot'
import { asc } from 'drizzle-orm'
import { assignCategoryLooks } from './category-look-migration'

// The SQL migration that adds categories.icon and categories.color_slot.
const CATEGORY_LOOK_MIGRATION = 7

// Synthetic rows only: the names onboarding suggested, names the app does not know, and Other.
const EXISTING = [
  [1, 'Transportation'],
  [2, 'Pets'],
  [3, 'Food'],
  [4, 'Groceries'],
  [5, 'Vegetables'],
  [6, 'Other'],
  [7, 'Dairy'],
  [8, 'food & dining'],
] as const

describe('category look migration', () => {
  let dbFile: string
  let local: LocalSqliteDb

  beforeEach(async () => {
    dbFile = tempDbPath()
    local = await openLocalSqliteDb(dbFile, { to: CATEGORY_LOOK_MIGRATION - 1 })
    const { client } = local
    for (const [id, name] of EXISTING) {
      await client.execute({
        sql: 'INSERT INTO categories (id, name, is_favorite) VALUES (?, ?, ?)',
        args: [id, name, id % 2],
      })
    }
    await client.execute(`INSERT INTO merchants (id, name) VALUES (1, 'Corner Dairy')`)
    for (const [id] of EXISTING) {
      await client.execute({
        sql: `INSERT INTO transactions (id, amount, currency, type, category_id, merchant_id, created_at, updated_at)
          VALUES (?, ?, 'INR', 'debit', ?, 1, 0, 0)`,
        args: [id, id * 10, id],
      })
    }
    // One expense with no category.
    await client.execute(`INSERT INTO transactions (id, amount, currency, type, merchant_id, created_at, updated_at)
      VALUES (99, 5, 'INR', 'debit', 1, 0, 0)`)
  })

  afterEach(() => {
    local.client.close()
    removeDbFile(dbFile)
  })

  async function migrate() {
    await applyMigrations(local.client, { from: CATEGORY_LOOK_MIGRATION })
    return assignCategoryLooks(local.db)
  }

  async function storedCategories() {
    return local.db.select().from(categories).orderBy(asc(categories.id))
  }

  it('leaves the existing rows with no look until the app migration runs', async () => {
    await applyMigrations(local.client, { from: CATEGORY_LOOK_MIGRATION })

    for (const row of await storedCategories()) {
      expect(row).toMatchObject({ icon: null, colorSlot: UNASSIGNED_COLOR_SLOT })
    }
  })

  it('gives every category a look, keeping every name, id and favourite', async () => {
    expect(await migrate()).toBe(EXISTING.length)

    const rows = await storedCategories()
    expect(rows.map(({ id, name, isFavorite }) => [id, name, isFavorite])).toEqual(
      EXISTING.map(([id, name]) => [id, name, id % 2 === 1])
    )
    expect(rows.map(({ name, icon, colorSlot }) => [name, icon, colorSlot])).toEqual([
      ['Transportation', 'car', 2],
      ['Pets', null, 4],
      ['Food', 'utensils', 0],
      ['Groceries', 'shopping-cart', 1],
      ['Vegetables', 'carrot', 9],
      // Other keeps a slot in the column, but is drawn neutral and does not count as taking it.
      ['Other', null, 5],
      ['Dairy', null, 5],
      // Wants Food's slot, which Food (the lower id) has: the next free one, before Pets gets a slot.
      ['food & dining', 'utensils', 3],
    ])
    for (const row of rows) {
      expect(row.colorSlot).toBeGreaterThanOrEqual(0)
      expect(row.colorSlot).toBeLessThan(COLOR_SLOT_COUNT)
      expect(categoryLook(row).kind).toBe(row.name === 'Other' ? 'neutral' : row.icon ? 'icon' : 'letter')
    }
  })

  it('gives no two categories the same slot while one is free', async () => {
    await migrate()

    const slots = (await storedCategories()).filter((row) => row.name !== 'Other').map((row) => row.colorSlot)
    expect(new Set(slots).size).toBe(slots.length)
  })

  it('keeps every expense on its category', async () => {
    const before = await local.db
      .select({ id: transactions.id, categoryId: transactions.categoryId })
      .from(transactions)

    await migrate()

    expect(
      await local.db.select({ id: transactions.id, categoryId: transactions.categoryId }).from(transactions)
    ).toEqual(before)
    expect(before.find((row) => row.id === 99)?.categoryId).toBeNull()
  })

  it('changes nothing when run again', async () => {
    await migrate()
    const after = await storedCategories()

    expect(await assignCategoryLooks(local.db)).toBe(0)
    expect(await storedCategories()).toEqual(after)
  })

  it('gives a category added after the migration the next free slot', async () => {
    await migrate()

    const id = await getOrCreateCategoryIdByName(local.db, 'Kids')
    const [kids] = (await storedCategories()).filter((row) => row.id === id)

    expect(kids).toMatchObject({ icon: null, colorSlot: 6 })
  })

  it('finishes a row a crash left without a look, without moving the others', async () => {
    await migrate()
    await local.client.execute(`INSERT INTO categories (id, name) VALUES (20, 'Health')`)
    const before = await storedCategories()

    expect(await assignCategoryLooks(local.db)).toBe(1)

    const after = await storedCategories()
    expect(after.filter((row) => row.id !== 20)).toEqual(before.filter((row) => row.id !== 20))
    expect(after.find((row) => row.id === 20)).toMatchObject({ icon: 'heart-pulse', colorSlot: 6 })
  })
})

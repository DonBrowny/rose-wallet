import { categories } from '@/db/schema'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { asc, eq } from 'drizzle-orm'
import { getOrCreateCategory, getOrCreateCategoryIdByName, newCategoryLooks } from './category-names-repository'

describe('category names repository', () => {
  let dbFile: string
  let local: LocalSqliteDb

  beforeEach(async () => {
    dbFile = tempDbPath()
    local = await openLocalSqliteDb(dbFile)
  })

  afterEach(() => {
    local.client.close()
    removeDbFile(dbFile)
  })

  async function look(id: number) {
    const [row] = await local.db
      .select({ name: categories.name, icon: categories.icon, colorSlot: categories.colorSlot })
      .from(categories)
      .where(eq(categories.id, id))
    return row
  }

  it('creates a known name with its icon on its own slot', async () => {
    const id = await getOrCreateCategoryIdByName(local.db, ' Transport ')

    expect(await look(id)).toEqual({ name: 'Transport', icon: 'car', colorSlot: 2 })
  })

  it('creates an unknown name with no icon (its letter) on the next free slot', async () => {
    await getOrCreateCategoryIdByName(local.db, 'Food')
    const id = await getOrCreateCategoryIdByName(local.db, 'Pets')

    expect(await look(id)).toEqual({ name: 'Pets', icon: null, colorSlot: 1 })
  })

  it('gives each new category a slot of its own until all ten are taken, then repeats', async () => {
    const ids = []
    for (let i = 1; i <= 12; i += 1) ids.push(await getOrCreateCategoryIdByName(local.db, `Custom ${i}`))

    const slots = (await local.db.select().from(categories).orderBy(asc(categories.id))).map((row) => row.colorSlot)
    expect(slots).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 1])
  })

  it('returns the existing category without changing its look', async () => {
    const id = await getOrCreateCategoryIdByName(local.db, 'Food')

    expect(await getOrCreateCategoryIdByName(local.db, 'Food')).toBe(id)
    expect(await local.db.select().from(categories)).toHaveLength(1)
  })

  it('returns the existing category for its name in other capitals or spacing, and makes no second', async () => {
    const id = await getOrCreateCategoryIdByName(local.db, 'Food & dining')

    expect(await getOrCreateCategory(local.db, 'food  AND dining ')).toEqual({ id, name: 'Food & dining' })
    expect(await local.db.select().from(categories)).toHaveLength(1)
  })

  it('prefers the category with exactly the name, when two differ only in capitals', async () => {
    await local.db.insert(categories).values([
      { name: 'pets', colorSlot: 0 },
      { name: 'Pets', colorSlot: 1 },
    ])

    expect((await getOrCreateCategory(local.db, 'Pets')).name).toBe('Pets')
    expect((await getOrCreateCategory(local.db, 'PETS')).name).toBe('pets')
  })

  it('refuses an empty name', async () => {
    await expect(getOrCreateCategory(local.db, '  ')).rejects.toThrow('empty')
  })

  it('does not count Other as taking a slot', async () => {
    await getOrCreateCategoryIdByName(local.db, 'Other')

    expect(await newCategoryLooks(local.db, ['Pets'])).toEqual([{ icon: null, colorSlot: 0 }])
  })
})

import { categories, Category, transactions } from '@/db/schema'
import { and, desc, eq, getTableColumns, inArray, sql } from 'drizzle-orm'
import { newCategoryLooks } from './category-names-repository'
import { getDrizzleDb } from './db'
import { countedExpenses } from './transactions-repository'

export async function getAllCategories(): Promise<Category[]> {
  const db = getDrizzleDb()
  return db.select().from(categories).orderBy(categories.id)
}

export async function getFavoriteCategories(): Promise<Category[]> {
  const db = getDrizzleDb()
  return db.select().from(categories).where(eq(categories.isFavorite, true))
}

const ENTRY_CATEGORY_COUNT = 6

/** The categories New expense offers: the Home strip's, in its order, then the others with the most expenses. */
export async function getEntryCategories(): Promise<Category[]> {
  const db = getDrizzleDb()
  return db
    .select(getTableColumns(categories))
    .from(categories)
    .leftJoin(transactions, and(eq(transactions.categoryId, categories.id), countedExpenses()))
    .groupBy(categories.id)
    .orderBy(
      desc(categories.isFavorite),
      desc(sql`case when ${categories.isFavorite} then 0 else count(${transactions.id}) end`),
      categories.id
    )
    .limit(ENTRY_CATEGORY_COUNT)
}

export async function setFavoriteCategories(categoryNames: string[]): Promise<Category[]> {
  const db = getDrizzleDb()
  const trimmedNames = categoryNames.map((name) => name.trim())

  await db.update(categories).set({ isFavorite: false }).where(eq(categories.isFavorite, true))

  const existingCategories = await db.select().from(categories).where(inArray(categories.name, trimmedNames))
  const existingNames = new Set(existingCategories.map((c) => c.name))
  const newNames = trimmedNames.filter((name) => !existingNames.has(name))

  if (newNames.length > 0) {
    const looks = await newCategoryLooks(db, newNames)
    await db.insert(categories).values(newNames.map((name, index) => ({ name, isFavorite: true, ...looks[index] })))
  }

  if (existingCategories.length > 0) {
    const existingIds = existingCategories.map((c) => c.id)
    await db.update(categories).set({ isFavorite: true }).where(inArray(categories.id, existingIds))
  }

  return getFavoriteCategories()
}

/** Puts exactly these categories on the Home strip, and takes every other off it. */
export async function setHomeStripCategories(ids: number[]): Promise<Category[]> {
  const db = getDrizzleDb()
  await db.transaction(async (tx) => {
    await tx.update(categories).set({ isFavorite: false }).where(eq(categories.isFavorite, true))
    await tx.update(categories).set({ isFavorite: true }).where(inArray(categories.id, ids))
  })
  return getFavoriteCategories()
}

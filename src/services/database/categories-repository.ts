import { categories, Category, transactions } from '@/db/schema'
import { and, desc, eq, getTableColumns, inArray, sql } from 'drizzle-orm'
import { sameCategoryName } from '@/utils/category/close-category-match'
import { getOrCreateCategory, newCategoryLooks } from './category-names-repository'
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

/**
 * Saves onboarding's choice: creates the offered categories that do not exist yet (a new user's ten), in their
 * order and each with its look, then puts exactly the chosen ones on the Home strip.
 */
export async function saveOnboardingCategories(offered: string[], chosen: string[]): Promise<Category[]> {
  const db = getDrizzleDb()
  const offeredNames = unique(offered)
  const chosenNames = unique(chosen)
  await db.transaction(async (tx) => {
    const existing = await tx.select({ name: categories.name }).from(categories)
    // A name already stored, or offered before in other capitals, is not made twice.
    const newNames = offeredNames.filter(
      (name, index) =>
        !existing.some((category) => sameCategoryName(category.name, name)) &&
        offeredNames.findIndex((other) => sameCategoryName(other, name)) === index
    )
    if (newNames.length > 0) {
      const looks = await newCategoryLooks(tx, newNames)
      await tx.insert(categories).values(newNames.map((name, index) => ({ name, ...looks[index] })))
    }
    await tx.update(categories).set({ isFavorite: false }).where(eq(categories.isFavorite, true))
    if (chosenNames.length > 0) {
      await tx.update(categories).set({ isFavorite: true }).where(inArray(categories.name, chosenNames))
    }
  })
  return getFavoriteCategories()
}

/**
 * A category made from a picker (#122): the one with this name in other capitals if there is one, or a new one with its
 * letter (or a known name's icon) on the next free colour slot. A new one is not put on the Home strip.
 */
export async function createCategory(name: string): Promise<Category> {
  const db = getDrizzleDb()
  const { id } = await db.transaction((tx) => getOrCreateCategory(tx, name))
  const [category] = await db.select().from(categories).where(eq(categories.id, id))
  return category
}

/** Trimmed, blanks and repeats left out, in the order given. */
function unique(names: string[]): string[] {
  return [...new Set(names.map((name) => name.trim()).filter(Boolean))]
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

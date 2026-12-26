import { categories, merchantCategoryGroups, merchants, transactions } from '@/db/schema'
import { sameCategoryName } from '@/utils/category/close-category-match'
import { looksForNewCategories, usedColorSlots, type NewCategoryLook } from '@/utils/category/next-color-slot'
import { eq } from 'drizzle-orm'
import type { AppDb } from './app-db'

/**
 * The icon and colour slot of new categories with these names, in this order, after the categories
 * already stored: a known name's icon (null for the letter), on the next free slot.
 */
export async function newCategoryLooks(db: AppDb, names: readonly string[]): Promise<NewCategoryLook[]> {
  const stored = await db.select({ name: categories.name, colorSlot: categories.colorSlot }).from(categories)
  return looksForNewCategories(names, usedColorSlots(stored))
}

export interface CategoryRef {
  id: number
  /** As stored: the existing category's own capitals when the name matched one. */
  name: string
}

/** The category with this name, ignoring capitals and spacing: "groceries" is Groceries. */
export async function findCategoryByName(db: AppDb, name: string): Promise<CategoryRef | null> {
  const trimmed = name.trim()
  const stored = await db.select({ id: categories.id, name: categories.name }).from(categories).orderBy(categories.id)
  return (
    stored.find((category) => category.name === trimmed) ??
    stored.find((category) => sameCategoryName(category.name, trimmed)) ??
    null
  )
}

/**
 * The category with this name, as findCategoryByName finds it, or a new one with its look.
 * The table has no rule against two categories with the same name, so this is what keeps them apart.
 */
export async function getOrCreateCategory(db: AppDb, name: string): Promise<CategoryRef> {
  const trimmed = name.trim()
  if (!trimmed) throw new Error('getOrCreateCategory: the category name is empty')
  const existing = await findCategoryByName(db, trimmed)
  if (existing) return existing
  const [look] = await newCategoryLooks(db, [trimmed])
  const [created] = await db
    .insert(categories)
    .values({ name: trimmed, ...look })
    .returning({ id: categories.id, name: categories.name })
  return created
}

/** Deletes a category, unless a transaction or a merchant is filed under it, or the user chose it for a merchant. */
export async function deleteUnusedCategory(db: AppDb, id: number): Promise<void> {
  for (const table of [transactions, merchantCategoryGroups]) {
    const [used] = await db.select({ id: table.id }).from(table).where(eq(table.categoryId, id)).limit(1)
    if (used) return
  }
  const [chosen] = await db
    .select({ id: merchants.id })
    .from(merchants)
    .where(eq(merchants.chosenCategoryId, id))
    .limit(1)
  if (chosen) return
  await db.delete(categories).where(eq(categories.id, id))
}

export async function getOrCreateCategoryIdByName(db: AppDb, name: string): Promise<number> {
  return (await getOrCreateCategory(db, name)).id
}

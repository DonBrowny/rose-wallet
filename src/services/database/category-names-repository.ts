import { categories } from '@/db/schema'
import { sameCategoryName } from '@/utils/category/close-category-match'
import { looksForNewCategories, usedColorSlots, type NewCategoryLook } from '@/utils/category/next-color-slot'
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

/**
 * The category with this name, ignoring capitals and spacing ("groceries" is Groceries), or a new one with its look.
 * The table has no rule against two categories with the same name, so this is what keeps them apart.
 */
export async function getOrCreateCategory(db: AppDb, name: string): Promise<CategoryRef> {
  const trimmed = name.trim()
  if (!trimmed) throw new Error('getOrCreateCategory: the category name is empty')
  const stored = await db.select({ id: categories.id, name: categories.name }).from(categories).orderBy(categories.id)
  const existing =
    stored.find((category) => category.name === trimmed) ??
    stored.find((category) => sameCategoryName(category.name, trimmed))
  if (existing) return existing
  const [look] = await newCategoryLooks(db, [trimmed])
  const [created] = await db
    .insert(categories)
    .values({ name: trimmed, ...look })
    .returning({ id: categories.id, name: categories.name })
  return created
}

export async function getOrCreateCategoryIdByName(db: AppDb, name: string): Promise<number> {
  return (await getOrCreateCategory(db, name)).id
}

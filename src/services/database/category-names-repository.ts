import { categories } from '@/db/schema'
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

export async function getOrCreateCategoryIdByName(db: AppDb, name: string): Promise<number> {
  const trimmed = name.trim()
  const [existing] = await db.select({ id: categories.id }).from(categories).where(eq(categories.name, trimmed))
  if (existing) return existing.id
  const [look] = await newCategoryLooks(db, [trimmed])
  const [created] = await db
    .insert(categories)
    .values({ name: trimmed, ...look })
    .returning({ id: categories.id })
  return created.id
}

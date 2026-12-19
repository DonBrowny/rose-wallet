import { categories, UNASSIGNED_COLOR_SLOT } from '@/db/schema'
import type { AppDb } from '@/services/database/app-db'
import { getDrizzleDb } from '@/services/database/db'
import { planCategoryLooks } from '@/utils/category/next-color-slot'
import { eq } from 'drizzle-orm'
import type { Migration } from './migration-runner'

/**
 * Gives every category with no look yet (color_slot -1, as SQL migration 0007 left the existing rows)
 * its icon and colour slot. Done here and not in the SQL migration so that existing rows and new
 * categories go through the same rule (planCategoryLooks, nextColorSlot). Only the two look columns
 * change: no row is renamed or deleted, and no expense changes category.
 *
 * Safe to run again: a row that has a look is left alone, and a crash part way leaves the rest
 * unassigned for the next start.
 *
 * @returns how many categories got a look.
 */
export async function assignCategoryLooks(db: AppDb): Promise<number> {
  const rows = await db
    .select({ id: categories.id, name: categories.name, icon: categories.icon, colorSlot: categories.colorSlot })
    .from(categories)
  const updates = planCategoryLooks(rows)
  for (const { id, icon, colorSlot } of updates) {
    await db.update(categories).set({ icon, colorSlot }).where(eq(categories.id, id))
  }
  return updates.length
}

async function hasCategoriesWithoutLook(db: AppDb): Promise<boolean> {
  const rows = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.colorSlot, UNASSIGNED_COLOR_SLOT))
    .limit(1)
  return rows.length > 0
}

export const categoryLookMigration: Migration = {
  id: 'category-look',
  name: 'Icon and colour slot for every category',
  shouldRun: () => hasCategoriesWithoutLook(getDrizzleDb()),
  run: async () => {
    await assignCategoryLooks(getDrizzleDb())
  },
}

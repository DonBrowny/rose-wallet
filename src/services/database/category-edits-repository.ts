import { categories, merchantCategoryGroups, transactions, type Category } from '@/db/schema'
import { categoryKind } from '@/utils/category/category-kind'
import type { CategoryIconKey } from '@/utils/category/category-icons'
import { CATEGORY_NAME_MAX_LENGTH, sameCategoryName } from '@/utils/category/close-category-match'
import { and, count, eq, inArray, isNotNull, sum } from 'drizzle-orm'
import type { AppDb } from './app-db'
import { getOrCreateCategory } from './category-names-repository'
import { getDrizzleDb } from './db'
import { countedExpenses } from './transactions-repository'

/** The name every deleted category's expenses move to. */
export const OTHER_CATEGORY = 'Other'

export interface CategoryUsage {
  categoryId: number
  /** Counted expenses, all time. */
  count: number
  total: number
}

/** How many expenses each category has, and what they add up to, all time. Categories with none are left out. */
export async function getCategoryUsage(): Promise<CategoryUsage[]> {
  const db = getDrizzleDb()
  const rows = await db
    .select({ categoryId: transactions.categoryId, count: count(), total: sum(transactions.amount) })
    .from(transactions)
    .where(and(countedExpenses(), isNotNull(transactions.categoryId)))
    .groupBy(transactions.categoryId)
  return rows.map((row) => ({
    categoryId: row.categoryId as number,
    count: row.count,
    total: Math.round(Number(row.total ?? 0) * 100) / 100,
  }))
}

/** What Edit category (73) saves. */
export interface CategoryStyle {
  name: string
  /** A key of CATEGORY_ICONS, or null for the letter. */
  icon: CategoryIconKey | null
  colorSlot: number
}

/** Another category already has this name, in any capitals. */
export class CategoryNameTakenError extends Error {
  constructor(readonly takenBy: string) {
    super(`A category named ${takenBy} already exists`)
  }
}

/** The trimmed name, or an error: empty, too long, or another category's (ignoring capitals and spacing). */
async function checkName(db: AppDb, name: string, exceptId?: number): Promise<string> {
  const trimmed = name.trim()
  if (!trimmed || trimmed.length > CATEGORY_NAME_MAX_LENGTH) throw new Error(`Not a category name: "${name}"`)
  const stored = await db.select({ id: categories.id, name: categories.name }).from(categories)
  const taken = stored.find((category) => category.id !== exceptId && sameCategoryName(category.name, trimmed))
  if (taken) throw new CategoryNameTakenError(taken.name)
  return trimmed
}

/** A category made on Edit category from "+ New" (72): the name, icon and colour chosen there. Off the Home strip. */
export async function createStyledCategory(style: CategoryStyle): Promise<Category> {
  const db = getDrizzleDb()
  const name = await checkName(db, style.name)
  const [created] = await db
    .insert(categories)
    .values({ name, icon: style.icon, colorSlot: style.colorSlot })
    .returning()
  return created
}

async function getCategory(db: AppDb, id: number): Promise<Category> {
  const [category] = await db.select().from(categories).where(eq(categories.id, id))
  if (!category) throw new Error(`No category ${id}`)
  return category
}

/**
 * Saves a category's name, icon and colour. Its expenses point at it by id, so a new name reaches every one of them.
 * A built-in category keeps its name; Other cannot change.
 */
export async function updateCategory(id: number, style: CategoryStyle): Promise<Category> {
  const db = getDrizzleDb()
  const current = await getCategory(db, id)
  const kind = categoryKind(current.name)
  if (kind === 'fixed') throw new Error(`${current.name} cannot change`)
  const name = kind === 'builtIn' ? current.name : await checkName(db, style.name, id)
  const [updated] = await db
    .update(categories)
    .set({ name, icon: style.icon, colorSlot: style.colorSlot })
    .where(eq(categories.id, id))
    .returning()
  return updated
}

/**
 * Deletes a category of the user's own: its expenses (deleted ones too) and its merchants move to Other, made if
 * there is none, and it leaves the Home strip with its row. Totals do not change. Returns how many counted expenses
 * moved.
 *
 * The moves come before the delete: drizzle's expo-sqlite driver commits as soon as the transaction callback first
 * awaits, so on device this is not atomic, and calling it again finishes the job.
 */
export async function deleteCategory(id: number): Promise<number> {
  const db = getDrizzleDb()
  return db.transaction(async (tx) => {
    const current = await getCategory(tx, id)
    if (categoryKind(current.name) !== 'yours') throw new Error(`${current.name} cannot be deleted`)
    const other = await getOrCreateCategory(tx, OTHER_CATEGORY)

    const [{ moved }] = await tx
      .select({ moved: count() })
      .from(transactions)
      .where(and(eq(transactions.categoryId, id), countedExpenses()))
    await tx
      .update(transactions)
      .set({ categoryId: other.id, updatedAt: new Date() })
      .where(eq(transactions.categoryId, id))

    // A merchant linked to Other already keeps that one link.
    const linkedToOther = await tx
      .select({ merchantId: merchantCategoryGroups.merchantId })
      .from(merchantCategoryGroups)
      .where(eq(merchantCategoryGroups.categoryId, other.id))
    const alreadyOther = linkedToOther.map((link) => link.merchantId)
    if (alreadyOther.length > 0) {
      await tx
        .delete(merchantCategoryGroups)
        .where(and(eq(merchantCategoryGroups.categoryId, id), inArray(merchantCategoryGroups.merchantId, alreadyOther)))
    }
    await tx
      .update(merchantCategoryGroups)
      .set({ categoryId: other.id })
      .where(eq(merchantCategoryGroups.categoryId, id))

    await tx.update(categories).set({ parentId: null }).where(eq(categories.parentId, id))
    await tx.delete(categories).where(eq(categories.id, id))
    return moved
  })
}

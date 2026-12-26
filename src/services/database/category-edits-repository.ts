import { categories, merchantCategoryGroups, merchants, transactions, type Category } from '@/db/schema'
import { categoryKind } from '@/utils/category/category-kind'
import type { CategoryIconKey } from '@/utils/category/category-icons'
import { categoryNameProblem } from '@/utils/category/category-name-problem'
import { and, count, eq, inArray, isNotNull, max, sum } from 'drizzle-orm'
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
  /** When one of its expenses was last added or changed, in ms: how recently the category was used (71). */
  lastUsed: number | null
}

/**
 * How many expenses each category has, what they add up to, all time, and when one was last added, moved or edited.
 * Categories with none are left out.
 */
export async function getCategoryUsage(): Promise<CategoryUsage[]> {
  const db = getDrizzleDb()
  const rows = await db
    .select({
      categoryId: transactions.categoryId,
      count: count(),
      total: sum(transactions.amount),
      lastUsed: max(transactions.updatedAt),
    })
    .from(transactions)
    .where(and(countedExpenses(), isNotNull(transactions.categoryId)))
    .groupBy(transactions.categoryId)
  return rows.map((row) => ({
    categoryId: row.categoryId as number,
    count: row.count,
    total: Math.round(Number(row.total ?? 0) * 100) / 100,
    lastUsed: row.lastUsed?.getTime() ?? null,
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

/**
 * The trimmed name, or an error: empty, too long, Other or Uncategorized, or another category's (ignoring capitals and
 * spacing). The name `current` has now always passes (categoryNameProblem).
 */
async function checkName(db: AppDb, name: string, current?: Category): Promise<string> {
  const stored = await db.select({ id: categories.id, name: categories.name }).from(categories)
  const others = stored.filter((category) => category.id !== current?.id).map((category) => category.name)
  const problem = categoryNameProblem(name, others, current?.name)
  if (problem?.kind === 'taken') throw new CategoryNameTakenError(problem.takenBy)
  if (problem) throw new Error(`Not a category name (${problem.kind}): "${name}"`)
  return name.trim()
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
  const name = kind === 'builtIn' ? current.name : await checkName(db, style.name, current)
  const [updated] = await db
    .update(categories)
    .set({ name, icon: style.icon, colorSlot: style.colorSlot })
    .where(eq(categories.id, id))
    .returning()
  return updated
}

/**
 * Deletes a category of the user's own: its expenses (deleted ones too) and its merchants move to Other, made if
 * there is none, and it leaves the Home strip with its row. Totals do not change. A merchant whose new spends the user
 * filed under it is Automatic again: nobody chose Other for them. Returns how many counted expenses moved.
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

    await tx.update(merchants).set({ chosenCategoryId: null }).where(eq(merchants.chosenCategoryId, id))

    await tx.update(categories).set({ parentId: null }).where(eq(categories.parentId, id))
    await tx.delete(categories).where(eq(categories.id, id))
    return moved
  })
}

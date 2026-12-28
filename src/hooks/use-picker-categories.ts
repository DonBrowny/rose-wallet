import type { Category } from '@/db/schema'
import { getAllCategories } from '@/services/database/categories-repository'
import { getCategoryUsage, type CategoryUsage } from '@/services/database/category-edits-repository'
import type { PickerCategory } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import { categoryLook } from '@/utils/category/category-look'
import { useCreateCategory, useGetAllCategories } from './use-categories'
import { useCategoryUsage } from './use-category-usage'

export function toPickerCategory(category: Category): PickerCategory {
  return { id: category.id, name: category.name, look: categoryLook(category) }
}

/** The category with its number of expenses and last use, for the search (71). No usage: none, never. */
export function withUsage(category: PickerCategory, usage: CategoryUsage | undefined): PickerCategory {
  return { ...category, expenseCount: usage?.count ?? 0, lastUsed: usage?.lastUsed ?? null }
}

/**
 * Every category, Other included, as the Recategorise sheet shows them, with the number of expenses and last use the
 * search (71) shows. Until those load, each has none.
 */
export function usePickerCategories(): PickerCategory[] {
  const { data = [] } = useGetAllCategories()
  const { data: usage = [] } = useCategoryUsage()
  return pickerCategoriesOf(data, usage)
}

function pickerCategoriesOf(categories: readonly Category[], usage: readonly CategoryUsage[]): PickerCategory[] {
  const byCategory = new Map(usage.map((row) => [row.categoryId, row]))
  return categories.map((category) => withUsage(toPickerCategory(category), byCategory.get(category.id)))
}

/** The same, read once, for a sheet that opens before the database is ready. */
export async function loadPickerCategories(): Promise<PickerCategory[]> {
  return pickerCategoriesOf(await getAllCategories(), await getCategoryUsage())
}

/**
 * Makes a category from a picker's "+ New" (useCreateCategory), and gives it back as the picker shows it, with no
 * expenses yet.
 */
export function useCreatePickerCategory(): (name: string) => Promise<PickerCategory> {
  const { mutateAsync } = useCreateCategory()
  return async (name) => withUsage(toPickerCategory(await mutateAsync(name)), undefined)
}

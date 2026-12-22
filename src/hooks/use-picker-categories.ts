import type { Category } from '@/db/schema'
import type { PickerCategory } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import { categoryLook } from '@/utils/category/category-look'
import { useCreateCategory, useGetAllCategories } from './use-categories'

export function toPickerCategory(category: Category): PickerCategory {
  return { id: category.id, name: category.name, look: categoryLook(category) }
}

/** Every category, Other included, as the Recategorise sheet shows them. */
export function usePickerCategories(): PickerCategory[] {
  const { data = [] } = useGetAllCategories()
  return data.map(toPickerCategory)
}

/** Makes a category from a picker's "+ New" (useCreateCategory), and gives it back as the picker shows it. */
export function useCreatePickerCategory(): (name: string) => Promise<PickerCategory> {
  const { mutateAsync } = useCreateCategory()
  return async (name) => toPickerCategory(await mutateAsync(name))
}

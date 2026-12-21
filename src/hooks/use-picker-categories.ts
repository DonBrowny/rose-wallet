import type { PickerCategory } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import { categoryLook } from '@/utils/category/category-look'
import { useGetAllCategories } from './use-categories'

/** Every category, Other included, as the Recategorise sheet shows them. */
export function usePickerCategories(): PickerCategory[] {
  const { data = [] } = useGetAllCategories()
  return data.map((category) => ({ id: category.id, name: category.name, look: categoryLook(category) }))
}

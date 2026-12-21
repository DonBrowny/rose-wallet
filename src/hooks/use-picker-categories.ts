import type { PickerCategory } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import { categoryLook } from '@/utils/category/category-look'
import { useGetFavoriteCategories } from './use-categories'

/** The user's categories, as the Recategorise sheet shows them. */
export function usePickerCategories(): PickerCategory[] {
  const { data = [] } = useGetFavoriteCategories()
  return data.map((category) => ({ id: category.id, name: category.name, look: categoryLook(category) }))
}
